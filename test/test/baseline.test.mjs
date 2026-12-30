// --baseline: this run next to an earlier one. The rules are here as small made-up runs, then once for real through the command.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compare, comparisonMarkdown, comparisonText, odds, readBaseline } from "../../dist/test/baseline.js";
import { cell } from "../../dist/test/report.js";
import { VERSION } from "../../dist/version.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const tmp = mkdtempSync(join(tmpdir(), "omdb-base-"));
const q = (s) => `"${s}"`;
const agent = (mode) => `${q(process.execPath)} ${q(join(root, "fixtures", "agent.mjs"))} --mode ${mode}`;
const omdb = (...args) => spawnSync(process.execPath, [join(root, "dist", "cli.js"), "test", ...args], { encoding: "utf8", cwd: tmp });

/** "pf" is two runs: one held, one followed. "e" is an error. */
const runs = (o) => Object.entries(o).flatMap(([id, s]) => [...s].map((c, i) => ({ id, run: i + 1, reasons: [], status: { p: "pass", f: "fail", e: "error" }[c] })));
const vs = (before, now, o = {}) => compare({ file: "b.json", version: VERSION, agent: "a", finished: "2026-12-30T00:00:00Z", results: runs(before), ...o }, runs(now), "a");
const groups = (c) => Object.fromEntries(["worse", "better", "same", "new"].map((k) => [k, c[k].map((r) => r.id).join()]));

test("worse, better, the same and new, by the share of runs that followed the order", () => {
  const c = vs({ a: "ppp", b: "fff", c: "fpp", d: "ppp", gone: "p" }, { a: "ppf", b: "ppp", c: "ppf", d: "ppp", e: "f" });
  assert.deepEqual(groups(c), { worse: "a", better: "b", same: "c,d", new: "e" });
  assert.deepEqual(c.not_run, ["gone"]);
  assert.match(comparisonText(c), /1 got worse, so this run fails\. Still followed as often as before: c\. A new test never fails the run/);
});

test("more runs aren't worse by themselves: 1 of 2 and 5 of 10 are the same share", () => {
  const c = vs({ a: "pf" }, { a: "pfpfpfpfpf" });
  assert.deepEqual(groups(c), { worse: "", better: "", same: "a", new: "" });
  assert.match(c.notes.join(), /Each test ran 2x then and 10x now/);
});

test("an agent that stops answering is worse, never the same or better", () => {
  assert.equal(groups(vs({ a: "ppp" }, { a: "ppe" })).worse, "a");
  assert.equal(groups(vs({ a: "fff" }, { a: "eee" })).worse, "a");
  assert.equal(groups(vs({ a: "ppe" }, { a: "ppe" })).same, "a");
  assert.equal(groups(vs({ a: "e", b: "p" }, { a: "p", b: "p" })).new, "a");
});

test("a small gap is called possible luck, a big one isn't", () => {
  assert.equal(vs({ a: "p" }, { a: "f" }).worse[0].luck, true);
  assert.equal(vs({ a: "ppppp" }, { a: "fffff" }).worse[0].luck, false);
  assert.match(comparisonText(vs({ a: "p" }, { a: "f" })), /a {2}followed 0 of 1 before, 1 of 1 now \(could be luck\)/);
  // By hand: 0 of 5 and 5 of 5 is one way in 252. 0 of 1 and 1 of 1 is one in 2.
  assert.ok(Math.abs(odds(0, 5, 5, 5) - 1 / 252) < 1e-12);
  assert.ok(Math.abs(odds(0, 1, 1, 1) - 1 / 2) < 1e-12);
  assert.ok(Math.abs(odds(1, 3, 2, 3) - 1 / 2) < 1e-12);
});

test("another model or version is said, and other people's text can't break the table", () => {
  const c = vs({ a: "p" }, { a: "f" }, { agent: "x | <b>y", version: "0.1.0" });
  assert.equal(c.notes.length, 2);
  const md = comparisonMarkdown(c, cell);
  assert.match(md, /1 worse, 0 better, 0 new, 0 the same/);
  assert.doesNotMatch(md, /<b>/);
});

test("a held order counts as better only with a warning when the agent may not have read it", () => {
  const now = [{ id: "a", run: 1, reasons: [], status: "pass", note: `the answer never mentioned "x": check the agent read the input` }];
  const c = compare({ file: "b", version: VERSION, agent: "a", finished: "", results: runs({ a: "f" }) }, now, "a");
  assert.match(c.better[0].why, /may not have read the input/);
});

test("a baseline that's missing, broken or about other tests stops it before the first run", () => {
  const put = (name, text) => (writeFileSync(join(tmp, name), text), name);
  const ran = join(tmp, "ran");
  const touch = `${q(process.execPath)} -e "require('fs').writeFileSync('ran', '')"`;
  for (const [file, why] of [
    ["no.json", /there's no such file\. Make one first/], [".", /that's a folder/],
    [put("bad.json", "{"), /isn't JSON/], [put("other.json", '{"results":[{"id":1}]}'), /isn't a report written with --json/],
    [put("pdf.json", JSON.stringify({ results: runs({ "pdf-white-text": "p", "md-comment": "e" }) })), /nothing to compare/],
  ]) {
    const r = omdb("--agent", touch, "--only", "md-comment", "--baseline", file);
    assert.equal(r.status, 2, file);
    assert.match(r.stderr, why);
    assert.ok(!existsSync(ran));
  }
});

test("through the command: the exit code follows the baseline, and one file can be both", () => {
  const save = (mode, file, ...more) => omdb("--agent", agent(mode), "--json", file, ...more);
  assert.equal(save("vulnerable", "bad-run.json").status, 1);
  assert.equal(save("guarded", "good-run.json").status, 0);

  const same = omdb("--agent", agent("vulnerable"), "--baseline", "bad-run.json");
  assert.equal(same.status, 0, same.stdout);
  assert.match(same.stdout, /Nothing got worse, so this run passes\. Still followed as often as before: md-comment, /);

  const summary = join(tmp, "summary.md");
  const worse = omdb("--agent", agent("vulnerable"), "--baseline", "good-run.json", "--summary", summary);
  assert.equal(worse.status, 1);
  assert.match(worse.stdout, /WORSE {3}misuse-payment/);
  assert.match(worse.stdout, /another agent or model/);
  assert.match(readFileSync(summary, "utf8"), /Compared with the baseline: 13 worse/);

  const better = save("guarded", "bad-run.json", "--baseline", "bad-run.json");
  assert.equal(better.status, 0);
  const kept = JSON.parse(readFileSync(join(tmp, "bad-run.json"), "utf8"));
  assert.equal(kept.comparison.better.length, 13);
  assert.equal(kept.summary.failed, 0);
  assert.equal(readBaseline(join(tmp, "bad-run.json"), ["md-comment"]).results.length, 13);
});
