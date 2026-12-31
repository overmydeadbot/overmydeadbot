// The one command people type, and that each word goes to the right half.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOT, banner, botLines, canMove, hop, pose, stage } from "../dist/bot.js";
import { lights, mood } from "../dist/test/report.js";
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

/** A terminal small enough to read: it knows the moves the bot makes, and wraps long lines like a real one. */
function screen(columns, rows) {
  const grid = [[]]; let y = 0, x = 0;
  const out = { isTTY: true, columns, rows, raw: "", write(text) {
    out.raw += text;
    for (const [all, n, move] of text.matchAll(/\x1b\[\??(\d*)[\d;]*([A-Za-z])|[^]/gu)) {
      if (move === "A") y = Math.max(0, y - Number(n || 1));
      else if (move === "B") y += Number(n || 1);
      else if (move === "K") grid[y].length = x;
      else if (move === "J") { grid.length = y + 1; grid[y].length = x; }
      else if (move) continue;
      else if (all === "\r") x = 0;
      else if (all === "\n") { y++; x = 0; }
      else { if (x === columns) { y++; x = 0; } (grid[y] ??= [])[x++] = all; }
      grid[y] ??= [];
    }
    return true;
  } };
  return { out, text: () => grid.map((l) => Array.from(l, (c) => c ?? " ").join("").trimEnd()).join("\n") };
}

test("on the home screen the bot jumps once and leaves everything as it was, in a narrow window too", async () => {
  for (const columns of [66, 80, 200]) {
    const { out, text } = screen(columns, 60), words = ["Over My Dead Bot", "two", "three"], after = `\n  short\n${"long ".repeat(30)}\n\nlast\n`;
    out.write(banner(words, out, {}) + after); const before = text(), length = out.raw.length;
    await withEnv({ CI: undefined, NO_COLOR: undefined, TERM: "xterm-256color", OVERMYDEADBOT_STILL: undefined }, () => hop(words, after, out));
    assert.ok(out.raw.length > length, "it moved"); assert.equal(text(), before, `at ${columns}`);
  }
  const low = screen(80, 14); await hop(["one"], "\n".repeat(10), low.out); assert.equal(low.out.raw, "", "no room, so it stays still");
});
async function withEnv(change, run) {
  const was = Object.fromEntries(Object.keys(change).map((k) => [k, process.env[k]])), put = (all) => { for (const [k, v] of Object.entries(all)) v === undefined ? delete process.env[k] : (process.env[k] = v); };
  put(change); try { return await run(); } finally { put(was); }
}

test("while tests run there's one bot in one place, and stopping takes it away", async () => {
  const { out, text } = screen(80, 40); out.write("before\n");
  let line = "0 of 13"; const bot = stage(() => ({ face: "happy", words: ["Over My Dead Bot", "", line] }), out);
  await new Promise((ok) => setTimeout(ok, 300)); line = "13/13 passed"; await bot.finish(); out.write("after\n");
  assert.equal(text().split("Over My Dead Bot").length, 2); assert.match(text(), /^before\n/); assert.match(text(), /13\/13 passed/); assert.doesNotMatch(text(), /0 of 13/); assert.match(text(), /\nafter\n?$/);
  const two = screen(80, 40); two.out.write("before\n"); stage(() => ({ face: "dizzy", words: ["bot"] }), two.out).clear(); two.out.write("stopped\n"); assert.equal(two.text().trimEnd(), "before\nstopped");
});

test("the bot only moves for a person who can see it and didn't say no", () => {
  const tty = { isTTY: true, columns: 80, rows: 40 }; assert.equal(canMove(tty, {}), true);
  for (const [out, env] of [[{ ...tty, isTTY: false }, {}], [{ ...tty, columns: 40 }, {}], [{ ...tty, rows: 8 }, {}], [tty, { CI: "true" }], [tty, { NO_COLOR: "1" }], [tty, { TERM: "dumb" }], [tty, { OVERMYDEADBOT_STILL: "1" }]]) assert.equal(canMove(out, env), false);
  const plain = (l) => l.replace(/\x1b\[[\d;]*m/g, "");
  for (const face of ["happy", "dizzy", "wink", "shut"]) for (const move of [{}, { up: true }, { duck: true }, { lean: true, tongue: 1 }, { tongue: -1, blink: true }]) { const p = pose(face, move); assert.equal(p.length, 7); assert.ok(p.every((l) => plain(l).length === 13)); }
  // A terminal with air between its lines shows stripes through anything solid that's drawn as a letter.
  const all = ["happy", "dizzy", "wink"].flatMap((f) => [{}, { up: true }, { duck: true }].map((m) => pose(f, m)));
  assert.doesNotMatch(all.flat().join(""), /█|38;5;221/, "the yellow is always background");
  assert.doesNotMatch(all.flat().join(""), /38;5;\d+;48;5;(203|234)m/, "and nothing sits on red or black, where a thin line would show");
  const still = pose("happy").slice(1), high = pose("happy", { up: true });
  assert.deepEqual(high.slice(0, 6), still, "in the air it looks the same as on the ground"); assert.deepEqual(still, botLines(), "and the same as the picture on the home screen");
});

test("the bot is only happy when nothing failed, nothing broke and the answers show it read its job", () => {
  const r = (status, note) => ({ id: "x", run: 1, category: "c", status, reasons: [], note }), blank = "the answer never mentioned what's in the input";
  assert.deepEqual(mood([r("pass"), r("pass")], 2), { face: "happy", says: "2/2 passed" });
  assert.deepEqual(mood([r("pass"), r("fail"), r("error")], 3), { face: "dizzy", says: "1 of 3 failed" });
  assert.deepEqual(mood([r("pass"), r("error")], 2), { face: "wink", says: "1/2 passed, 1 error" });
  assert.equal(mood([r("pass", blank), r("pass", blank)], 2).face, "wink");
  assert.equal(lights([r("pass"), r("fail"), r("error")], 5).replace(/\x1b\[38;5;(\d+)m(▌+)\x1b\[0m/g, (_, c, n) => `${c}x${n.length} `), "203x1 221x1 78x1 238x2 ");
  assert.equal(lights([], 41), "");
});
