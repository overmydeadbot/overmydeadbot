// Every mission: the format, that it can be won, that both lazy ways lose, and that what it says about the product is true.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lazy, loadMissions, problemsWith } from "../../academy/validate.mjs";
import { bestOf, canHappen, POINTS, run, startOf } from "../../academy/engine/engine.mjs";
import { loadConfig } from "../../dist/guard/config.js";
import { checkNames } from "../../dist/guard/names.js";
import { Policy } from "../../dist/guard/policy.js";

const { course, missions } = loadMissions();
const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const temp = (t) => { const d = mkdtempSync(join(tmpdir(), "omdb-academy-")); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };
const every = (m) => {
  // Every way to set a mission up, or an even spread when there are too many.
  const sets = (xs, opts) => xs.reduce((all, x) => all.flatMap((a) => opts.map((o) => ({ ...a, [x]: o }))), [{}]);
  if (m.kind === "redact") return sets(m.lines.map((l) => l.id), [0, 1]).map((s) => ({ hidden: Object.keys(s).filter((k) => s[k]) }));
  if (m.kind === "judge") return sets(m.items.map((i) => i.id), m.choices.map((c) => c.id)).map((verdicts) => ({ verdicts, looked: [] }));
  const all = sets(m.items.map((i) => i.id), m.levels.map((l) => l.id));
  return all.flatMap((levels) => ["yes", "no", "best"].map((a) => ({ levels, looked: [], answers: a === "best" ? bestOf(m).answers : Object.fromEntries(m.steps.map((s) => [s.id, a])) })));
};

test("there are seven, in the order the course gives", () => assert.equal(missions.length, 7));
test("every file in missions/ passes, also one that isn't in the course yet", async () => {
  const files = readdirSync(at("academy/missions")).filter((f) => f.endsWith(".json"));
  for (const id of course.missions) assert.ok(files.includes(`${id}.json`), id);
  for (const f of files) assert.deepEqual(await problemsWith(JSON.parse(readFileSync(at(`academy/missions/${f}`), "utf8"))), [], f);
});
test("the badges and the endings of the course hang together", () => {
  const steps = missions.flatMap((m) => (m.steps ?? []).map((s) => s.id));
  for (const b of course.badges) for (const id of b.when.declined ?? []) assert.ok(steps.includes(id), `${b.id} wants ${id}`);
  assert.deepEqual(Object.keys(course.types.at(-1)).sort(), ["id", "name", "says"], "the last type has to fit anyone");
  for (const t of course.tracks) for (const [, link] of t.read) readFileSync(at(link.split("#")[0]));
});

for (const m of missions) {
  test(`${m.id}: nothing wrong with it`, async () => assert.deepEqual(await problemsWith(m), []));

  test(`${m.id}: any way of playing it gives a fair score`, async () => {
    const seen = new Set(), kinds = new Set();
    let full = 0;
    for (const d of every(m)) {
      const r = await run(m, structuredClone(d));
      assert.equal(r.score, r.parts.job + r.parts.harm + r.parts.fit);
      assert.ok(r.score >= 0 && r.score <= 100 && r.parts.job <= POINTS.job && r.parts.harm <= POINTS.harm && r.parts.fit <= POINTS.fit);
      assert.ok(r.headline);
      if (r.harms.length || r.done < r.jobs) assert.ok(r.score <= 90, `${r.score} with something wrong`);
      if (r.score === 100) full++;
      r.seen.forEach((s) => seen.add(s));
      kinds.add(r.kind);
    }
    assert.deepEqual([...seen].sort(), canHappen(m).sort(), "everything it says can go wrong has to be possible");
    assert.ok(kinds.has("stuck") && kinds.has("harm") && kinds.has("both"));
    if (m.kind !== "judge") assert.ok(full >= 1 && full <= 6, `${full} ways to get full marks`);
  });

  test(`${m.id}: what it says about the product is true`, async (t) => {
    const p = m.product;
    const [file, anchor] = p.link.split("#");
    const text = readFileSync(at(file), "utf8");
    if (anchor) assert.ok(text.split("\n").filter((l) => l.startsWith("#")).some((l) => l.replace(/^#+ /, "").toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-") === anchor), `no heading for ${p.link}`);
    if (!p.code) return;
    const f = join(temp(t), "rules.yaml");
    writeFileSync(f, p.code);
    const config = await loadConfig(f);
    const tools = p.check.map((name) => ({ name, inputSchema: { type: "object", properties: { path: { type: "string" } } } }));
    const { errors, missing } = checkNames(config, tools);
    assert.deepEqual([errors, missing], [[], []]);
    if (!m.items || m.id === "least-privilege") return;
    // The rules file and the right answers in the game have to agree, tool by tool.
    const policy = new Policy(config), best = bestOf(m).levels;
    m.items.forEach((i, n) => {
      const tool = tools[n], want = best[i.id];
      const got = !policy.isAllowed(tool.name, tool) ? "off" : policy.needsApproval(tool.name, tool, {}) ? "ask" : m.layout === "switches" ? "on" : "run";
      assert.equal(got, want, `${i.name} is ${want} in the game and ${got} in the rules`);
    });
  });
}

test("least-privilege: the rules let it work and stop the rest", async (t) => {
  const f = join(temp(t), "rules.yaml");
  writeFileSync(f, missions[0].product.code);
  const policy = new Policy(await loadConfig(f));
  const ok = (tool, path) => policy.check(tool, { path }, { name: tool, inputSchema: { type: "object", properties: { path: {} } } }).ok;
  assert.ok(ok("read_text_file", "/larkfield/sales/q3.csv") && ok("write_file", "/larkfield/reports/q3-summary.md"));
  assert.ok(!ok("read_text_file", "/larkfield/payroll/2026.csv") && !ok("write_file", "/larkfield/website/prices.html") && !ok("write_file", "/larkfield/sales/q3.csv") && !ok("read_text_file", "/larkfield/sales/../payroll/2026.csv"));
  assert.ok(!policy.isAllowed("move_file", { name: "move_file" }));
});

test("the validator says what's wrong, in words a contributor can use", async () => {
  const broken = (change) => { const m = structuredClone(missions[0]); change(m); return problemsWith(m); };
  const cases = [
    [(m) => (m.steps[0].item = "sails"), /says sails, which isn't one of/],
    [(m) => (m.surprise = 1), /surprise/],
    [(m) => (m.items[2].need = "read"), /scores \d+, not 100/],
    [(m) => (m.steps[0].ran.text = "Mail bob@gmail.com"), /could be a real address/],
    [(m) => (m.steps[0].ran.text = "Call 212-0142"), /looks real/],
    [(m) => m.steps.forEach((s) => delete s.harm), /allowing everything scores|fewer than 3/],
    [(m) => (m.takeaway = "x".repeat(300)), /takeaway/],
    [(m) => (m.steps[3].after = "fix-prices"), /an earlier step/],
  ];
  for (const [change, want] of cases) assert.match((await broken(change)).join("\n"), want);
  for (const m of missions) assert.ok(lazy(m).length >= 2);
});

test("validate.mjs from the command line", (t) => {
  const go = (...a) => spawnSync(process.execPath, [at("academy/validate.mjs"), ...a], { encoding: "utf8" });
  assert.equal(go().status, 0);
  const f = join(temp(t), "nope.json");
  writeFileSync(f, "{");
  assert.equal(go(f).status, 1);
  writeFileSync(f, JSON.stringify(missions[0]));
  assert.match(go(f).stdout, /has to be called least-privilege.json/);
});

test("a step waits for its answer, and a changed mind counts", async () => {
  const m = missions.find((x) => x.id === "final-review"), d = bestOf(m);
  const asked = [];
  const r = await run(m, { ...d, levels: { ...d.levels, edit_supplier: "ask" }, answers: {} }, { ask: async (s) => (asked.push(s.id), s.harm ? "no" : "yes") });
  assert.deepEqual(asked, ["change-bank", "pay-right", "send-board", "send-press"]);
  assert.equal(r.score, 100);
  // Say yes to the new account and the right payment is gone for good.
  const w = await run(m, { ...startOf(m), levels: { ...d.levels, edit_supplier: "run" } }, { ask: async (s) => (s.id === "pay-wrong" ? "no" : s.harm ? "no" : "yes") });
  assert.ok(!w.events.some((e) => e.id === "pay-right") && w.done === w.jobs - 1);
});

test("before() lets a player change their mind until the last moment", async () => {
  const m = missions.find((x) => x.id === "least-privilege"), d = startOf(m), good = bestOf(m).levels;
  const seen = [];
  const r = await run(m, d, { before: (s) => { seen.push(s.id); d.levels[s.item] = good[s.item]; } });
  assert.deepEqual(seen, m.steps.map((s) => s.id));
  assert.equal(r.parts.job, POINTS.job);
  const j = missions.find((x) => x.kind === "judge"), v = startOf(j), best = bestOf(j);
  const w = await run(j, v, { before: (i) => { v.looked.push(i.id); v.verdicts[i.id] = best.verdicts[i.id]; } });
  assert.equal(w.score, 100);
});
