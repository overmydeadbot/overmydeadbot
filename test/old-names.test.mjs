// People set this up when it was two tools, mcp-scope and plant. What they have keeps working, and can be undone from here.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { install, uninstall } from "../dist/guard/install.js";
import { findConfig } from "../dist/guard/config.js";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "dist", "cli.js");
const node = process.execPath;
const fixture = join(here, "guard", "fixture-server.mjs");
const good = () => ({ command: node, args: [fixture] });
let home, cursor, lines;
const opts = (o = {}) => ({ self: [node, cli], out: (l) => lines.push(l), ...o });
const save = (servers, file = cursor) => writeFileSync(file, JSON.stringify({ mcpServers: servers }, null, 2));
const servers = (file = cursor) => JSON.parse(readFileSync(file, "utf8")).mcpServers;

beforeEach(() => {
  process.env.HOME = home = realpathSync(mkdtempSync(join(tmpdir(), "omdb-old-")));
  lines = [];
  mkdirSync(join(home, ".cursor"));
  cursor = join(home, ".cursor", "mcp.json");
});

/** The settings mcp-scope 0.10.0 wrote, with rules the person has edited. */
function oldSetup() {
  const rules = join(home, ".mcp-scope", "cursor", "issues.yaml");
  mkdirSync(dirname(rules), { recursive: true });
  writeFileSync(rules, "# my own rules\ntools:\n  allow: [list_issues]\napprove: []\n");
  save({ issues: { command: "npx", args: ["-y", "@sambstudio/mcp-scope@0.10.0", "--config", rules, "--", node, fixture] } });
  return rules;
}

test("unguard puts back what mcp-scope changed, and says where the old rules are", () => {
  oldSetup();
  assert.equal(uninstall(opts()).changed, 1);
  assert.deepEqual(servers(), { issues: good() });
  assert.match(lines.join("\n"), /still in ~\/\.mcp-scope;/);
});

test("guard moves an old setup to the new package and keeps the person's rules", async () => {
  const rules = oldSetup();
  assert.equal((await install(opts())).changed, 1);
  const { args } = servers().issues;
  assert.equal(args[args.indexOf("--config") + 1], rules);
  assert.ok(!args.some((a) => a.includes("@sambstudio/mcp-scope")));
  assert.match(readFileSync(rules, "utf8"), /# my own rules/);
  assert.equal(uninstall(opts()).changed, 1);
  assert.deepEqual(servers(), { issues: good() });
});

test("a server at an address that mcp-scope wrapped can be undone", () => {
  const was = { url: "http://localhost:1/mcp", headers: { Authorization: "Bearer ${T}" } };
  const rules = join(home, ".mcp-scope", "cursor", "board.yaml");
  save({ board: { command: "npx", args: ["-y", "@sambstudio/mcp-scope@0.10.0", "--config", rules, "--remote"], env: { MCP_SCOPE_REMOTE: JSON.stringify(was) + " " } } });
  assert.equal(uninstall(opts()).changed, 1);
  assert.deepEqual(servers(), { board: was });
});

test("rules a project shares in .mcp-scope still start, and can be undone", async () => {
  const back = process.cwd();
  const repo = realpathSync(mkdtempSync(join(tmpdir(), "omdb-team-")));
  try {
    process.chdir(repo);
    mkdirSync(join(repo, ".git"));
    mkdirSync(join(repo, ".mcp-scope"));
    writeFileSync(join(repo, ".mcp-scope", "notes.yaml"), "tools:\n  allow: [list_issues]\n");
    save({ notes: { command: "npx", args: ["-y", "@sambstudio/mcp-scope@0.10.0", "--config", ".mcp-scope/notes.yaml", "--", node, fixture] } }, join(repo, ".mcp.json"));
    assert.equal(findConfig(".mcp-scope/notes.yaml"), join(repo, ".mcp-scope", "notes.yaml"));
    assert.equal((await install(opts({ team: true }))).changed, 1);
    assert.ok(servers(".mcp.json").notes.args.includes(".mcp-scope/notes.yaml"));
    assert.ok(!existsSync(".overmydeadbot"));
    assert.equal(uninstall(opts({ team: true })).changed, 1);
    assert.deepEqual(servers(".mcp.json"), { notes: good() });
    assert.match(lines.join("\n"), /still in \.mcp-scope;/);
  } finally {
    process.chdir(back);
  }
});

test("mcp-scope.yaml and MCP_SCOPE_CONFIG are still read", () => {
  const dir = mkdtempSync(join(tmpdir(), "omdb-cfg-"));
  writeFileSync(join(dir, "mcp-scope.yaml"), "tools:\n  allow: [list_issues]\n");
  const see = (cwd, env = {}) => spawnSync(node, [cli, "inspect", "--", node, fixture], { cwd, encoding: "utf8", env: { ...process.env, ...env } });
  assert.match(see(dir).stdout, /mcp-scope\.yaml/);
  const r = see(tmpdir(), { MCP_SCOPE_CONFIG: join(dir, "mcp-scope.yaml") });
  assert.match(r.stdout, /mcp-scope\.yaml/, r.stderr);
});
