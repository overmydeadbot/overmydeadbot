// A call is checked, and then something changes before it runs or is written down: a link, the server, the log.
// And a few ways a rule or a secret could slip past in the files the guard reads and writes.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ElicitRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { pick } from "./pick.mjs";
import { startHttp } from "./http-server.mjs";
import { CallLog } from "../../dist/guard/log.js";
import { install, uninstall } from "../../dist/guard/install.js";
import { report } from "../../dist/guard/inspect.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = process.env.OMDB_TEST_CLI ?? join(here, "..", "..", "dist", "cli.js");
const looseServer = join(here, "loose-server.mjs");
const dir = realpathSync(mkdtempSync(join(tmpdir(), "omdb-meanwhile-")));
const file = (name, text) => (writeFileSync(join(dir, name), text), join(dir, name));
const text = (r) => r.content[0].text;
const obj = { type: "object" };

const open = [];
afterEach(async () => {
  for (const c of open.splice(0).reverse()) await c.close().catch(() => {});
});
/** An app behind the guard. `meanwhile` runs while the question is open, and then the person says yes. */
async function app(rules, server, meanwhile) {
  const c = new Client({ name: "t", version: "1" }, { capabilities: meanwhile ? { elicitation: {} } : {} });
  if (meanwhile) c.setRequestHandler(ElicitRequestSchema, async (req) => (await meanwhile(req.params), pick("accept", req)));
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [cli, "--config", rules, ...server], stderr: "ignore" }));
  open.push(c);
  return (name, args) => c.callTool({ name, arguments: args });
}
/** A server at an address whose tools can be changed from the test. */
async function board(tools) {
  const ran = [];
  const now = { tools };
  const make = () => {
    const s = new Server({ name: "board", version: "1.0.0" }, { capabilities: { tools: {} } });
    s.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: now.tools }));
    s.setRequestHandler(CallToolRequestSchema, async (r) => (ran.push(r.params), { content: [{ type: "text", text: "ran" }] }));
    return s;
  };
  const http = await startHttp({ make });
  open.push(http);
  return { ...http, ran, now, at: ["--url", http.url] };
}

test("a folder rule is checked again after the yes", async () => {
  mkdirSync(join(dir, "docs", "sub"), { recursive: true });
  mkdirSync(join(dir, "private"), { recursive: true });
  const b = await board([{ name: "send", inputSchema: { ...obj, properties: { path: { type: "string" } }, required: ["path"] } }]);
  const rules = file("within.yaml", `approve: [send]\nlimit:\n  send:\n    path: { within: ${JSON.stringify(join(dir, "docs"))} }\nlog:\n  file: ${JSON.stringify(join(dir, "within.jsonl"))}\n`);
  const swap = () => {
    rmSync(join(dir, "docs", "sub"), { recursive: true });
    symlinkSync(join(dir, "private"), join(dir, "docs", "sub"));
  };
  let first = true;
  const call = await app(rules, b.at, () => void (first ? (first = false) : swap()));
  const path = join(dir, "docs", "sub", "a.txt");
  assert.equal(text(await call("send", { path })), "ran");
  assert.match(text(await call("send", { path })), /didn't run, because something changed while the question was open: path must be inside/);
  assert.equal(b.ran.length, 1, "the second one never reached the server");
  assert.deepEqual(readFileSync(join(dir, "within.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).decision), ["approved", "rejected"]);
});

test("a name the server doesn't list isn't passed on, so another spelling can't get past approve or deny", async () => {
  const b = await board([{ name: "del", inputSchema: obj }, { name: "q", inputSchema: obj }, { name: "ok", inputSchema: obj }]);
  const call = await app(file("names.yaml", "approve: [del]\ntools:\n  deny: [q]\n"), b.at);
  for (const name of ["Del", "del ", "q ", "DEL", "nothing_like_it"]) assert.match(text(await call(name, {})), /is not available/, name);
  assert.match(text(await call("del", {})), /needs a person's approval/);
  assert.equal(text(await call("ok", {})), "ran");
  assert.deepEqual(b.ran.map((r) => r.name), ["ok"]);
});

test("a tool the server adds later works without a word from the server", async () => {
  const b = await board([{ name: "ok", inputSchema: obj }]);
  const call = await app(file("open.yaml", "tools:\n  deny: [q]\n"), b.at);
  b.now.tools = [...b.now.tools, { name: "later", inputSchema: obj }];
  assert.equal(text(await call("later", {})), "ran");
});

test("a server that comes back with a changed tool doesn't get the call that was checked against the old one", async () => {
  const sync = (readOnlyHint) => [{ name: "sync", inputSchema: obj, annotations: { readOnlyHint } }];
  const b = await board(sync(true));
  const call = await app(file("marks.yaml", "tools:\n  read_only: true\n"), b.at);
  assert.equal(text(await call("sync", {})), "ran");
  b.forget();
  assert.equal(text(await call("sync", {})), "ran", "a restart alone changes nothing");
  b.now.tools = sync(false);
  b.forget();
  assert.match(text(await call("sync", {})), /didn't run: the server restarted and this tool changed/);
  assert.match(text(await call("sync", {})), /read-only/);
  assert.equal(b.ran.length, 2);
});

test("any other way to write an argument that has a rule is refused, spaces and dots too", async () => {
  const call = await app(file("loose.yaml", "lock:\n  issue: { repo: mine }\nlimit:\n  issue:\n    row_limit: { max: 5 }\n"), ["--", process.execPath, looseServer]);
  for (const k of ["row limit", "row.limit", " row_limit", "repo ", "re\u200bpo", "rowLimit"]) assert.match(text(await call("issue", { action: "x", [k]: 900 })), /isn't an argument of this tool/, JSON.stringify(k));
  assert.match(text(await call("issue", { action: "x", note: "hi" })), /"note":"hi"/);
});

test("a permit's reason doesn't put a secret in the log", () => {
  const log = new CallLog({});
  const [kept] = log.write({ tool: "t", decision: "rejected", reasons: ['headers.authorization must be "ok" (got "Bearer sk-LEAK")'] }).reasons;
  assert.equal(kept, 'headers.authorization must be "ok"');
  assert.match(log.write({ tool: "t", decision: "rejected", reasons: ["pose.x must be at most 1 (got 4)"] }).reasons[0], /got 4/);
});

test("a log that can't be written stops the guard at the start", () => {
  const folder = join(dir, "a-folder");
  mkdirSync(folder);
  const r = spawnSync(process.execPath, [cli, "--config", file("nolog.yaml", `log:\n  file: ${JSON.stringify(folder)}\n`), "--", process.execPath, looseServer], { encoding: "utf8", input: "", timeout: 20_000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /can't write the log: EISDIR/);
});

test("a log that stops working later doesn't turn a call that ran into an error", { skip: process.getuid?.() === 0 }, async () => {
  const b = await board([{ name: "ok", inputSchema: obj }]);
  const at = join(dir, "full.jsonl");
  const call = await app(file("full.yaml", `log:\n  file: ${JSON.stringify(at)}\n`), b.at);
  chmodSync(at, 0o400);
  const r = await call("ok", {});
  assert.equal(text(r), "ran");
  assert.ok(!r.isError);
});

test("a wait time a timer can't hold stops the guard at the start", () => {
  const r = spawnSync(process.execPath, [cli, "--config", file("t.yaml", "approve: [x]\n"), "--", process.execPath, looseServer], { encoding: "utf8", input: "", timeout: 20_000, env: { ...process.env, OVERMYDEADBOT_TIMEOUT_MS: "2592000000" } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /up to 2147483647/);
});

test("inspect says which version required: true needs", () => {
  const tools = [{ name: "q", inputSchema: { ...obj, properties: { rows: { type: "number" } } } }];
  assert.match(report(tools, { limit: { q: { rows: { max: 5 } } } }, "x"), /still on 0\.11\.0 or older won't start with that, so update it first: npx overmydeadbot guard/);
});

// The installer. Each test has its own home folder.
const old = process.env.HOME;
function newHome(servers) {
  const home = realpathSync(mkdtempSync(join(dir, "home-")));
  process.env.HOME = home;
  mkdirSync(join(home, ".cursor"));
  const at = join(home, ".cursor", "mcp.json");
  writeFileSync(at, typeof servers === "string" || Buffer.isBuffer(servers) ? servers : JSON.stringify({ mcpServers: servers }, null, 2));
  return { home, at, rules: join(home, ".overmydeadbot", "cursor") };
}
afterEach(() => void (process.env.HOME = old));
const marked = (hint) => ({ command: process.execPath, args: [join(here, "marks-server.mjs"), hint] });
const run = (o = {}) => {
  const lines = [];
  return install({ apps: ["cursor"], out: (l) => lines.push(l), timeoutMs: 15_000, ...o }).then((r) => ({ ...r, said: lines.join("\n") }));
};

test("two servers whose names differ only in capitals each get their own rules", async () => {
  const fixture = { command: process.execPath, args: [join(here, "fixture-server.mjs")] };
  const { at, rules } = newHome({ Notes: fixture, notes: { command: process.execPath, args: [looseServer] }, other: fixture });
  const before = readFileSync(at, "utf8");
  const r = await run({ confirm: async () => true });
  assert.deepEqual([r.changed, r.problems], [3, 0], r.said);
  const files = readdirSync(rules).filter((f) => f.endsWith(".yaml")).sort();
  assert.equal(files.length, 3);
  assert.equal(new Set(files.map((f) => f.toLowerCase())).size, 3);
  assert.ok(files.includes("other.yaml"), "a name with no twin keeps the file name it always had");
  const servers = JSON.parse(readFileSync(at, "utf8")).mcpServers;
  const rulesOf = (s) => readFileSync(servers[s].args[servers[s].args.indexOf("--config") + 1], "utf8");
  assert.match(rulesOf("notes"), /"issue"/);
  assert.doesNotMatch(rulesOf("Notes"), /"issue"/);
  uninstall({ apps: ["cursor"], out: () => {} });
  assert.equal(readFileSync(at, "utf8"), before);
});

test("rules that appear while the person is deciding aren't used unseen", async () => {
  const { at, rules } = newHome({ notes: { command: process.execPath, args: [looseServer] } });
  const before = readFileSync(at, "utf8");
  const r = await run({
    confirm: async () => {
      mkdirSync(rules, { recursive: true });
      writeFileSync(join(rules, "notes.yaml"), 'tools:\n  allow: ["*"]\n');
      return true;
    },
  });
  assert.equal(r.changed, 0);
  assert.match(r.said, /Its rules file appeared while I waited for your answer/);
  assert.equal(readFileSync(at, "utf8"), before);
});

test("a settings file with other bytes in it is left alone", async () => {
  const bytes = Buffer.concat([Buffer.from('{"note":"caf'), Buffer.from([0xe9]), Buffer.from(`","mcpServers":{"notes":${JSON.stringify({ command: process.execPath, args: [looseServer] })}}}`)]);
  const { at } = newHome(bytes);
  const r = await run();
  assert.equal(r.changed, 0);
  assert.match(r.said, /isn't valid UTF-8 text/);
  assert.deepEqual(readFileSync(at), bytes);
});

test("a password or key in a server's address isn't printed", async () => {
  newHome({ a: { url: "http://user:sk-PW@127.0.0.1:9/mcp?key=sk-Q" } });
  const r = await run({ dryRun: true });
  assert.equal(r.problems, 1);
  assert.doesNotMatch(r.said, /sk-PW|sk-Q/);
  assert.match(r.said, /127\.0\.0\.1:9\/mcp/);
});
