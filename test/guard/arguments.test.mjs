// Arguments that could get past a rule: left out, spelled another way, or not listed by the tool.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { validate } from "../../dist/guard/config.js";
import { CallLog } from "../../dist/guard/log.js";
import { missingArgs } from "../../dist/guard/names.js";
import { Policy } from "../../dist/guard/policy.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "..", "dist", "cli.js");
const loose = join(here, "loose-server.mjs");
const fixture = join(here, "fixture-server.mjs");
const dir = mkdtempSync(join(tmpdir(), "omdb-args-"));
const file = (name, text) => (writeFileSync(join(dir, name), text), join(dir, name));
const text = (r) => r.content[0].text;
const logged = (name) => readFileSync(join(dir, name), "utf8").trim().split("\n").map((l) => JSON.parse(l));

async function withServer(server, rules, use) {
  const c = new Client({ name: "t", version: "1" }, { capabilities: {} });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [cli, "--config", rules, "--", process.execPath, server], stderr: "ignore" }));
  try {
    await use((name, args) => c.callTool({ name, arguments: args }), c);
  } finally {
    await c.close();
  }
}
const query = { name: "q", inputSchema: { type: "object", properties: { sql: { type: "string" }, rows: { type: "number" } }, required: ["sql"] } };

test("required: true on a limit refuses a call without the argument, and the agent's schema says so", () => {
  const p = new Policy({ limit: { q: { rows: { max: 500, required: true } } } });
  for (const args of [{ sql: "x" }, { sql: "x", rows: null }, undefined])
    assert.deepEqual(p.check("q", args, p.present(query)), { ok: false, reasons: ["rows must be given, because the rules limit it"] });
  assert.equal(p.check("q", { sql: "x", rows: 10 }).ok, true);
  assert.match(p.check("q", { sql: "x", rows: 900 }).reasons[0], /at most 500/);
  assert.deepEqual(p.present(query).inputSchema.required, ["sql", "rows"]);
  assert.deepEqual(p.present({ name: "q", inputSchema: { type: "object", properties: { rows: {} } } }).inputSchema.required, ["rows"]);
});

test("without required, a limit works as it always did: left out, the call runs", () => {
  for (const extra of [{}, { required: false }]) {
    const p = new Policy({ limit: { q: { rows: { max: 500, ...extra } } } });
    assert.equal(p.check("q", { sql: "x" }).ok, true);
    assert.deepEqual(p.present(query).inputSchema.required, ["sql"]);
  }
});

test("a locked argument wins over required, and required must be true or false", () => {
  const p = new Policy({ lock: { q: { rows: 5 } }, limit: { q: { rows: { required: true } } } });
  assert.deepEqual(p.check("q", { sql: "x" }).args, { sql: "x", rows: 5 });
  assert.deepEqual(p.present(query).inputSchema.required, ["sql"]);
  assert.throws(() => validate({ limit: { q: { rows: { required: "yes" } } } }), /limit\.q\.rows\.required must be true or false/);
});

test("another spelling of an argument with a rule doesn't reach a server that would take it", async () => {
  const rules = file("loose.yaml", "lock: { issue: { repo: acme/api } }\nlimit: { issue: { row_limit: { max: 5 } } }\napprove_unless: { issue: { action: [read] } }\nlog: { file: ./loose.jsonl }\n");
  await withServer(loose, rules, async (call) => {
    assert.deepEqual(JSON.parse(text(await call("issue", { action: "read", repo: "x" }))), { action: "read", repo: "acme/api" });
    for (const [name, value] of [["Repo", "evil/repo"], ["REPO", "evil/repo"], ["Action", "delete"], ["rowLimit", 900], ["row-limit", 900], ["\u017fql", 1]].slice(0, 5)) {
      const r = await call("issue", { action: "read", repo: "x", [name]: value });
      assert.equal(r.isError, true, name);
      assert.match(text(r), new RegExp(`"${name}" isn't an argument of this tool`));
      assert.equal(logged("loose.jsonl").at(-1).decision, "rejected");
    }
  });
});

test("a tool that really lists both spellings can use both", () => {
  const both = { name: "q", inputSchema: { type: "object", properties: { id: {}, ID: {} } } };
  assert.equal(new Policy({ limit: { q: { id: { max: 5 } } } }).check("q", { id: 1, ID: 9 }, both).ok, true);
  // Letters that only become the same when Go compares them.
  assert.equal(new Policy({ lock: { q: { sql: "x" } } }).check("q", { "\u017fql": "y" }, query).ok, false);
});

test("an argument the tool doesn't list goes through, and the log says which", async () => {
  const rules = file("extra.yaml", "approve: [delete_repo]\nlock: { search_issues: { repo: acme/api } }\nlog: { file: ./extra.jsonl }\n");
  await withServer(fixture, rules, async (call) => {
    assert.deepEqual(JSON.parse(text(await call("get_issue", { id: 1, as_admin: true }))).args, { id: 1, as_admin: true });
    assert.deepEqual(logged("extra.jsonl").at(-1).unlisted, ["as_admin"]);
    assert.equal(logged("extra.jsonl").at(-1).decision, "allowed");
    await call("get_issue", { id: 1 });
    assert.equal("unlisted" in logged("extra.jsonl").at(-1), false);
    await call("search_issues", { query: "a", repo: "mine" }); // locked: the log has it under overridden
    assert.equal("unlisted" in logged("extra.jsonl").at(-1), false);
    await call("delete_repo", { repo: "a", force: true });
    assert.deepEqual([logged("extra.jsonl").at(-1).decision, logged("extra.jsonl").at(-1).unlisted], ["unapproved", ["force"]]);
  });
});

test("an argument listed as a choice between shapes counts as listed", () => {
  const t = { name: "q", inputSchema: { type: "object", anyOf: [{ properties: { url: {} } }, { properties: { path: {} } }] } };
  assert.deepEqual(new Policy({}).unlisted("q", { url: "a", path: "b", other: 1 }, t), ["other"]);
});

test("with args: false the log keeps no names or values the agent sent", () => {
  const path = join(dir, "quiet.jsonl");
  const log = new CallLog({ file: path, args: false });
  log.write({ tool: "q", decision: "rejected", reasons: ['path must be inside /srv (got "/home/me/pay.csv")'], args: { a: 1 }, unlisted: ["a", "b"] });
  const [e] = logged("quiet.jsonl");
  assert.deepEqual([e.reasons, e.args, e.unlisted], [["path must be inside /srv"], undefined, 2]);
});

test("a secret that broke a limit isn't in the log through the reason", () => {
  const e = new CallLog({}).write({ tool: "q", decision: "rejected", reasons: ['api_token must be one of "x" (got "s3cret")', "rows must be at most 5 (got 9)"], args: { api_token: "s3cret" } });
  assert.doesNotMatch(JSON.stringify(e), /s3cret/);
  assert.equal(e.reasons[1], "rows must be at most 5 (got 9)");
});

test("inspect says when a rule names an argument no tool has, and when a limit can be skipped", () => {
  assert.deepEqual(missingArgs({ lock: { "q*": { rosw: 1, rows: 1 } }, limit: { none: { x: {} } } }, [query]), ['q* doesn\'t list an argument called "rosw" (lock)']);
  const run = (rules) => spawnSync(process.execPath, [cli, "inspect", "--config", rules, "--", process.execPath, fixture], { encoding: "utf8" });
  const a = run(file("skip.yaml", "limit: { run_query: { row_limit: { max: 5 }, regoin: { enum: [EMEA] } } }\n"));
  assert.equal(a.status, 0);
  assert.match(a.stdout, /Note: run_query doesn't list an argument called "regoin" \(limit\)/);
  assert.match(a.stdout, /Note: run_query runs without row_limit too, and then the limit doesn't count\. To refuse that, add required: true/);
  assert.doesNotMatch(run(file("must.yaml", "limit: { run_query: { row_limit: { max: 5, required: true } } }\n")).stdout, /Note:/);
});
