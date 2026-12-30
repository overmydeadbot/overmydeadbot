import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { VERSION } from "../../dist/version.js";

const cli = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "dist", "cli.js");
const node = process.execPath;
let home, work;
const put = (path, text) => (mkdirSync(dirname(join(home, path)), { recursive: true }), writeFileSync(join(home, path), typeof text === "string" ? text : JSON.stringify(text)), join(home, path));
/** Every file under the home folder, with its size and when it changed. */
const snapshot = (dir = home) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? snapshot(join(dir, f.name)) : [`${join(dir, f.name)} ${statSync(join(dir, f.name)).size} ${statSync(join(dir, f.name)).mtimeMs}`]));
function doctor(...args) {
  const env = { ...process.env, HOME: home };
  for (const k of ["CLAUDE_CONFIG_DIR", "CODEX_HOME", "COPILOT_HOME", "XDG_CONFIG_HOME"]) delete env[k];
  const r = spawnSync(node, [cli, "doctor", ...args], { env, cwd: work, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const rulesFor = (name) => join(home, ".overmydeadbot", "cursor", `${name}.yaml`);
/** Starting this server would leave a file behind. */
const server = () => ["node", "-e", `require("fs").writeFileSync(${JSON.stringify(join(home, "STARTED"))}, "")`, "--password", "SECRET-ARG"];
const behind = (name, start = ["npx", "-y", `overmydeadbot@${VERSION}`]) => ({ command: start[0], args: [...start.slice(1), "--config", rulesFor(name), "--", ...server()], env: { TOKEN: "SECRET-ENV" } });

beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), "omdb-doctor-")));
  work = realpathSync(mkdtempSync(join(tmpdir(), "omdb-doctor-cwd-")));
});

test("nothing set up: says so and how to start, exit 0", () => {
  const r = doctor();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, new RegExp(`^overmydeadbot ${VERSION}, Node ${process.versions.node}, `));
  assert.match(r.out, /No settings file for: .*Cursor \(~\/\.cursor\/mcp\.json\)/);
  assert.match(r.out, /There's nothing to protect yet\. .*npx overmydeadbot guard --dry-run\. .*npx overmydeadbot try/);
  put(".cursor/mcp.json", { mcpServers: { mine: { command: "node", args: ["x.js"] } } });
  assert.match(doctor().out, /Nothing is protected yet\. See what would change: npx overmydeadbot guard --dry-run/);
});

test("a setup that's fine: exit 0, starts nothing, changes nothing, prints no secrets", () => {
  put(".cursor/mcp.json", { mcpServers: {
    good: behind("good"),
    quiet: behind("quiet"),
    open: { command: "node", args: ["x.js", "--key=SECRET-ARG"], env: { K: "SECRET-ENV" } },
    mail: { url: "https://SECRET-HOST.example/mcp", headers: { Authorization: "Bearer SECRET-HEADER" }, oauth: {} },
    web: { url: "https://SECRET-HOST.example/mcp?key=SECRET-ARG", headers: { Authorization: "Bearer SECRET-HEADER" } },
    away: { command: "node", disabled: true },
    remote: { command: "npx", args: ["-y", `overmydeadbot@${VERSION}`, "--config", rulesFor("good"), "--remote"], env: { OVERMYDEADBOT_REMOTE: '{"url":"https://SECRET-HOST.example","headers":{"A":"SECRET-HEADER"}}' } },
  } });
  put(".claude.json", { mcpServers: {}, projects: { "/p": { mcpServers: { x: { command: "a" } } } } });
  put(".overmydeadbot/cursor/good.yaml", "log: { file: ./good.jsonl }\n");
  put(".overmydeadbot/cursor/quiet.yaml", "log: { file: ./quiet.jsonl }\n");
  appendFileSync(join(home, ".overmydeadbot/cursor/good.jsonl"), '{"tool":"a","args":{"q":"SECRET-ARG"}}\n');
  const before = snapshot();
  const r = doctor();
  assert.equal(r.code, 0, r.out + r.err);
  assert.deepEqual(snapshot(), before, "no file added or changed, so no server started either");
  assert.doesNotMatch(r.out + r.err, /SECRET/);
  assert.match(r.out, /good: behind the guard\.\n {4}Rules: ~\/\.overmydeadbot\/cursor\/good\.yaml, and they load\.\n {4}Last call in its log: \d{4}-\d\d-\d\d \d\d:\d\d/);
  assert.match(r.out, /quiet: behind the guard\.[^]*?No calls in its log yet/);
  assert.match(r.out, /remote: behind the guard\./);
  assert.match(r.out, /open: NOT covered\. To cover it: npx overmydeadbot guard --app cursor/);
  assert.match(r.out, /mail: NOT covered\. It needs a sign-in/);
  assert.match(r.out, /away: left alone\. It's turned off/);
  assert.match(r.out, /Claude Code, only in \/p\n {2}x: left alone\. The project's folder is gone/);
  assert.match(r.out, /3 servers behind the guard, 5 not\.\nNothing here is broken\./);
});

test("what's broken is named, exit 1, and the parsers' quotes stay out", () => {
  put(".cursor/mcp.json", { mcpServers: {
    gone: behind("gone"),
    typo: behind("typo"),
    yaml: behind("yaml"),
    moved: behind("ok", [join(home, "old-node"), join(home, "clone", "dist", "cli.js")]),
    older: behind("ok", ["npx", "-y", "overmydeadbot@0.9.0"]),
  } });
  put(".codex/config.toml", "not toml = = SECRET");
  put(".overmydeadbot/cursor/ok.yaml", "approve: []\n");
  put(".overmydeadbot/cursor/typo.yaml", "aprove: []\n");
  put(".overmydeadbot/cursor/yaml.yaml", "lock:\n  x: { key: SECRET: SECRET }\n");
  const r = doctor();
  assert.equal(r.code, 1);
  assert.doesNotMatch(r.out + r.err, /SECRET/);
  assert.match(r.out, /gone: behind the guard\.\n {4}BROKEN: its rules file is missing: ~\/\.overmydeadbot\/cursor\/gone\.yaml\./);
  assert.match(r.out, /BROKEN: its rules file doesn't load: .*unknown key "aprove"/);
  assert.match(r.out, /BROKEN: its rules file doesn't load: it isn't valid YAML, line 2\./);
  assert.match(r.out, /BROKEN: the program that starts the guard is gone: ~\/old-node/);
  assert.match(r.out, /BROKEN: the copy of the guard it uses is gone: ~\/clone\/dist\/cli\.js/);
  assert.match(r.out, /It runs version 0\.9\.0, and this is/);
  assert.match(r.out, /These rules keep no log/);
  assert.match(r.out, /BROKEN: ~\/\.codex\/config\.toml isn't TOML I can read/);
  assert.match(r.out, /6 things broken, marked above\./);
});

test("--app looks at one app, and a server set up by hand is recognized", () => {
  put(".cursor/mcp.json", { mcpServers: {
    mine: { command: "npx", args: ["overmydeadbot", "--config", "rules.yaml", "--", "node"] },
    bare: { command: "npx", args: ["overmydeadbot", "--read-only", "--", "node"] },
  } });
  put(".codex/config.toml", "= broken");
  const r = doctor("--app", "cursor");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /mine: behind the guard, set up by hand\.\n {4}Its rules file isn't named by its full path/);
  assert.match(r.out, /bare: behind the guard, set up by hand\.\n {4}No rules file in its settings/);
  assert.doesNotMatch(r.out, /Codex\n/);
});

test("rules a team shares in the project are found from the project's folder", () => {
  const entry = { command: "npx", args: ["-y", `overmydeadbot@${VERSION}`, "--config", ".overmydeadbot/db.yaml", "--", "node"] };
  writeFileSync(join(work, ".mcp.json"), JSON.stringify({ mcpServers: { db: entry } }));
  assert.match(doctor().out, /This folder, \.mcp\.json\n {2}db: behind the guard\.\n {4}BROKEN: .*can't find \.overmydeadbot\/db\.yaml in this project/);
  mkdirSync(join(work, ".overmydeadbot"));
  writeFileSync(join(work, ".overmydeadbot", "db.yaml"), "log: { file: ./db.jsonl }\n");
  const r = doctor();
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /db: behind the guard\.\n {4}Rules: /);
});

test("a server still on another version: it doesn't vouch for the rules there", () => {
  put(".cursor/mcp.json", { mcpServers: { notes: behind("notes", ["npx", "-y", "overmydeadbot@0.10.0"]) } });
  put(".overmydeadbot/cursor/notes.yaml", "limit:\n  q:\n    rows: { max: 5, required: true }\n");
  const r = doctor();
  assert.match(r.out, new RegExp(`they load in ${VERSION.replaceAll(".", "\\.")}\\. I can't tell for 0\\.10\\.0\\.`));
  assert.match(r.out, /To move it: npx overmydeadbot guard/);
});
