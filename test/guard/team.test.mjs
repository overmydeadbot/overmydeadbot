// install --team: one person sets it up in the project, and it works for the next person who opens it.
import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { install, uninstall } from "../../dist/guard/install.js";
import { isTeamPath } from "../../dist/guard/config.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "..", "dist", "cli.js");
const node = process.execPath;
const start = process.cwd();
let home, repo, lines;
const opts = (o = {}) => ({ team: true, self: [node, cli], out: (l) => lines.push(l), timeoutMs: 15_000, ...o });
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const said = () => lines.join("\n");
const temp = (n) => realpathSync(mkdtempSync(join(tmpdir(), n)));

beforeEach(() => {
  process.env.HOME = home = temp("mcp-scope-home-");
  repo = temp("mcp-scope-repo-");
  mkdirSync(join(repo, ".git"));
  writeFileSync(join(repo, ".mcp.json"), JSON.stringify({ mcpServers: { notes: { command: node, args: [join(here, "fixture-server.mjs")] } } }, null, 2) + "\n");
  process.chdir(repo);
  lines = [];
});
after(() => process.chdir(start));

async function toolsAs(dir, entry, env = {}) {
  const t = new StdioClientTransport({ command: entry.command, args: entry.args, cwd: dir, env: { PATH: process.env.PATH, ...env }, stderr: "ignore" });
  const c = new Client({ name: "teammate", version: "1" });
  await c.connect(t);
  try {
    return (await c.listTools()).tools.map((x) => x.name);
  } finally {
    await c.close();
  }
}

test("nothing it writes in the project names this person's computer, and a teammate's copy works", async () => {
  const before = readFileSync(".mcp.json", "utf8");
  assert.deepEqual(await install(opts()), { changed: 1, problems: 0 });
  const entry = read(".mcp.json").mcpServers.notes;
  assert.equal(entry.args[entry.args.indexOf("--config") + 1], ".overmydeadbot/notes.yaml");
  const rules = readFileSync(".overmydeadbot/notes.yaml", "utf8");
  for (const p of [home, repo]) assert.ok(!rules.includes(p) && !readFileSync(".mcp.json", "utf8").includes(p));
  assert.match(readFileSync(".overmydeadbot/.gitignore", "utf8"), /^\*\.jsonl$/m);
  assert.match(said(), /Commit \.mcp\.json and \.overmydeadbot\//);
  assert.match(said(), /can edit the rules too/);

  // Another person: another folder, an empty home, opened from a folder further down.
  const theirs = temp("mcp-scope-theirs-");
  cpSync(repo, theirs, { recursive: true });
  mkdirSync(join(theirs, "src", "deep"), { recursive: true });
  const top = await toolsAs(theirs, entry, { HOME: temp("mcp-scope-home2-") });
  assert.ok(top.length);
  assert.deepEqual(await toolsAs(join(theirs, "src", "deep"), entry, { HOME: temp("mcp-scope-home2-") }), top);

  assert.deepEqual(uninstall(opts()), { changed: 1, problems: 0 });
  assert.equal(readFileSync(".mcp.json", "utf8"), before);
});

test("without the rules the server doesn't start, and a file above the project isn't used", async () => {
  await install(opts());
  const entry = read(".mcp.json").mcpServers.notes;
  const above = temp("mcp-scope-above-");
  cpSync(".overmydeadbot", join(above, ".overmydeadbot"), { recursive: true });
  const inner = join(above, "project");
  mkdirSync(join(inner, ".git"), { recursive: true });
  await assert.rejects(toolsAs(inner, entry));
});

test("the published command is the same on every computer", async () => {
  await install(opts({ self: undefined, dryRun: true }));
  assert.match(said(), /not written yet/);
  assert.equal(existsSync(".overmydeadbot"), false);
});

test("rules someone already edited for themselves move into the project", async () => {
  await install(opts({ team: undefined, file: ".mcp.json" }));
  const old = read(".mcp.json").mcpServers.notes.args;
  const path = old[old.indexOf("--config") + 1];
  assert.ok(path.startsWith(home));
  writeFileSync(path, readFileSync(path, "utf8") + "# mine\n");
  assert.deepEqual(await install(opts()), { changed: 1, problems: 0 });
  assert.match(readFileSync(".overmydeadbot/notes.yaml", "utf8"), /# mine/);
  assert.ok(!readFileSync(".mcp.json", "utf8").includes(home));
});

test("running it again changes nothing, and install --file leaves a team setup alone", async () => {
  await install(opts());
  const now = readFileSync(".mcp.json", "utf8");
  assert.equal((await install(opts())).changed, 0);
  assert.equal((await install(opts({ team: undefined, file: ".mcp.json" }))).changed, 0);
  assert.match(said(), /set up for everyone in this project/);
  assert.equal(readFileSync(".mcp.json", "utf8"), now);
});

test("no .mcp.json is a problem, and --team doesn't mix with --file or --app", async () => {
  rmSync(".mcp.json");
  assert.equal((await install(opts())).problems, 1);
  await assert.rejects(install(opts({ file: "x.json" })), /Leave out --file/);
});

test("only a plain name inside .mcp-scope counts as team rules", () => {
  assert.ok(isTeamPath(".overmydeadbot/a.yaml"));
  for (const p of ["/x/.mcp-scope/a.yaml", ".overmydeadbot/../a.yaml", ".overmydeadbot/b/a.yaml", "Xmcp-scope/a.yaml", ".overmydeadbot/a.json"]) assert.ok(!isTeamPath(p), p);
});
