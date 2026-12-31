// The one command people type, and that each word goes to the right half.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { banner, BOT, botLines } from "../dist/bot.js";
import { VERSION } from "../dist/version.js";
import { BOT as LOGO } from "../media/logo/bot.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "dist", "cli.js");
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", input: "", env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), "omdb-cli-")) } });

test("no command and --help show the commands; a wrong one says so", () => {
  for (const args of [[], ["--help"], ["-h"], ["help"]]) {
    const r = run(...args);
    assert.equal(r.status, 0);
    for (const c of ["try", "test", "guard", "unguard", "doctor", "play", "mcp"]) assert.match(r.stdout, new RegExp(`overmydeadbot ${c} `));
  }
  const r = run("gaurd");
  assert.equal(r.status, 2);
  assert.match(r.stderr, /There's no "gaurd" command\. Did you mean this\?\n  npx overmydeadbot guard\n/);
  for (const [typed, meant] of [["demo", "test demo"], ["tset", "test"], ["docter", "doctor"], ["install", "guard"], ["uninstall", "unguard"], ["version", "--version"]])
    assert.match(run(typed).stderr, new RegExp(`Did you mean this\\?\\n  npx overmydeadbot ${meant}\\n`), typed);
  // Nothing close: all of them, and no guess
  for (const typed of ["banana", "constructor"]) {
    const { stderr } = run(typed);
    assert.doesNotMatch(stderr, /Did you mean/);
    assert.match(stderr, /npx overmydeadbot unguard/);
  }
});

test("what it tells you to type works without installing anything", () => {
  for (const args of [["--help"], ["test", "--help"], ["guard", "--help"], ["gaurd"], ["test", "--nope"], ["guard", "--nope"]]) {
    const r = run(...args);
    for (const l of (r.stdout + r.stderr).split("\n").filter((l) => /^ {2}(npx )?overmydeadbot |Run "|See (npx|overmy)|Did you mean [^t]/.test(l))) assert.match(l, /npx overmydeadbot|Did you mean --/, l);
  }
  assert.match(run("guard", "--dryrun").stderr, /Did you mean --dry-run\?/);
});

test("an older Node gets told which one it needs", () => {
  const old = `data:text/javascript,Object.defineProperty(process,"versions",{value:{...process.versions,node:"16.20.2"}})`;
  const r = spawnSync(process.execPath, ["--import", old, cli, "test", "demo"], { encoding: "utf8" });
  if (/bad option/.test(r.stderr)) return; // --import came in Node 18.18
  assert.equal(r.status, 1);
  assert.match(r.stderr, /needs Node 18 or later, and this is Node 16\.20\.2/);
  assert.equal(r.stdout, "");
});

test("each word goes to its own half, and both know the same version", () => {
  assert.match(run("test", "--help").stdout, new RegExp(`^overmydeadbot test ${VERSION}`));
  assert.match(run("guard", "--help").stdout, new RegExp(`^overmydeadbot guard ${VERSION}`));
  assert.equal(run("--version").stdout.trim(), VERSION);
  assert.match(run("test", "list").stdout, /misuse-payment/);
  assert.match(run("unguard").stdout, /Nothing to undo/);
  assert.match(run("try").stderr, /run it in a terminal\n.*npx overmydeadbot test demo/);
  assert.match(run("doctor").stdout, new RegExp(`^overmydeadbot ${VERSION}, Node `));
  const shown = run("inspect", "--", process.execPath, join(here, "guard", "fixture-server.mjs"));
  assert.equal(shown.status, 0, shown.stderr);
});

test("the version in package.json is the one the registry file and the tests know", () => {
  const read = (f) => JSON.parse(readFileSync(join(here, "..", f), "utf8"));
  assert.equal(read("server.json").version, VERSION);
  assert.equal(read("server.json").packages[0].version, VERSION);
  assert.equal(read("server.json").name, read("package.json").mcpName);
});

test("the bot is for a person at a terminal: not in a file, a narrow window or without color", () => {
  const tty = { isTTY: true, columns: 80 }, words = ["one", "two", "three"], plain = (s) => s.replace(/\x1b\[[\d;]*m/g, "");
  assert.deepEqual(BOT, LOGO, "the terminal and the logo have the same drawing");
  assert.ok(botLines().every((l) => plain(l).length === BOT[0].length));
  const shown = banner(words, tty, {});
  for (const w of words) assert.ok(shown.includes(w));
  assert.ok(shown.split("\n").every((l) => plain(l).length <= 80));
  assert.equal(banner(words, { isTTY: false }, {}), undefined);
  assert.equal(banner(words, { isTTY: true, columns: 20 }, {}), undefined);
  assert.equal(banner(words, tty, { NO_COLOR: "1" }), undefined);
  assert.equal(banner(words, tty, { TERM: "dumb" }), undefined);
  assert.doesNotMatch(run("--help").stdout, /[▀▄█\x1b]/);
});
