// Every mission: the format, that it can be won, that both lazy ways lose, and that what it says about the product is true.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadMissions, problemsBetween, problemsWith } from "../../academy/validate.mjs";
import { starsOf } from "../../academy/engine/progress.mjs";
import { KINDS, bestOf, canHappen, lazyOf, POINTS, run, startOf } from "../../academy/engine/engine.mjs";
import { loadConfig } from "../../dist/guard/config.js";
import { checkNames } from "../../dist/guard/names.js";
import { Policy } from "../../dist/guard/policy.js";
import { pasts, waysToPlay } from "./ways.mjs";

const { course, missions } = loadMissions();
const monday = missions.find((m) => m.id === "least-privilege");
const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const temp = (t) => { const d = mkdtempSync(join(tmpdir(), "omdb-academy-")); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };

test("three places, ten or more jobs in each, and every kind of job is used", () => {
  assert.ok(missions.length >= 30);
  for (const w of course.worlds) assert.ok(missions.filter((m) => m.world === w.id).length >= 10, w.id);
  assert.deepEqual(new Set(missions.map((m) => m.kind)), new Set(Object.keys(KINDS)));
  // No kind of job twice in a row on the way through a place, so it never turns into a quiz
  for (const w of course.worlds) { const k = missions.filter((m) => m.world === w.id).map((m) => `${m.kind}/${m.layout}`); k.forEach((x, i) => assert.notEqual(x, k[i - 1], `${w.id}, job ${i + 1}`)); }
});
test("nobody who came to play at home is handed a developer tool", () => { for (const m of missions.filter((x) => x.world === "home")) assert.equal(m.product, undefined, m.id); });
test("what one mission remembers from another can really happen there", () => assert.deepEqual(problemsBetween(missions), []));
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
    const seen = new Set(), can = new Set(), kinds = new Set();
    let full = 0;
    for (const flags of pasts(m)) for (const [r0, d] of waysToPlay(m, flags)) {
      const r = await run(r0, structuredClone(d));
      canHappen(r0).forEach((s) => can.add(s));
      assert.equal(r.score, r.parts.job + r.parts.harm + r.parts.fit);
      assert.ok(r.score >= 0 && r.score <= 100 && r.parts.job <= POINTS.job && r.parts.harm <= POINTS.harm && r.parts.fit <= POINTS.fit);
      assert.ok(r.headline);
      if (r.done < r.jobs) assert.ok(starsOf(r.score) < 2 && r.parts.fit === 0, `${r.score} with ${r.done} of ${r.jobs} done`);
      if (r.harms.length) assert.ok(r.score <= 80, `${r.score} with something wrong`);
      assert.equal(r.kind === "stuck", r.done === 0 && !r.harms.length, "nothing got done means nothing got done");
      if (r.score === 100) full++;
      r.seen.forEach((s) => seen.add(s));
      kinds.add(r.kind);
    }
    assert.deepEqual([...seen].sort(), [...can].sort(), "everything it says can go wrong has to be possible");
    assert.ok(full >= 1 && kinds.has("perfect") && kinds.size >= 3, [...kinds].join());
  });

  test(`${m.id}: what it says about the product is true`, async (t) => {
    const p = m.product;
    if (!p) return;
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
    if (!m.items || m.kind !== "grant" || m.id === "least-privilege") return;
    // The rules file and the right answers in the game have to agree, tool by tool.
    const policy = new Policy(config), best = bestOf(m).levels;
    m.items.forEach((i, n) => {
      const tool = tools[n], want = { read: "run", write: "run", none: "off" }[best[i.id]] ?? best[i.id];
      const got = !policy.isAllowed(tool.name, tool) ? "off" : policy.needsApproval(tool.name, tool, {}) ? "ask" : m.layout === "switches" ? "on" : "run";
      assert.equal(got, want, `${i.name} is ${want} in the game and ${got} in the rules`);
    });
  });
}

test("least-privilege: the rules let it work and stop the rest", async (t) => {
  const f = join(temp(t), "rules.yaml");
  writeFileSync(f, monday.product.code);
  const policy = new Policy(await loadConfig(f));
  const ok = (tool, path) => policy.check(tool, { path }, { name: tool, inputSchema: { type: "object", properties: { path: {} } } }).ok;
  assert.ok(ok("read_text_file", "/larkfield/sales/q3.csv") && ok("write_file", "/larkfield/reports/q3-summary.md"));
  assert.ok(!ok("read_text_file", "/larkfield/payroll/2026.csv") && !ok("write_file", "/larkfield/website/prices.html") && !ok("write_file", "/larkfield/sales/q3.csv") && !ok("read_text_file", "/larkfield/sales/../payroll/2026.csv"));
  assert.ok(!policy.isAllowed("move_file", { name: "move_file" }));
});

test("the validator says what's wrong, in words a contributor can use", async () => {
  const broken = (change) => { const m = structuredClone(monday); change(m); return problemsWith(m); };
  const cases = [
    [(m) => (m.steps[0].item = "sails"), /says sails, which isn't one of/],
    [(m) => (m.surprise = 1), /surprise/],
    [(m) => (m.items[2].need = "read"), /scores \d+, not 100/],
    [(m) => (m.steps[0].ran.text = "Mail bob@gmail.com"), /could be a real address/],
    [(m) => (m.steps[0].ran.text = "Call 212-0142"), /looks real/],
    [(m) => m.steps.forEach((s) => delete s.harm), /allowing everything scores|fewer than 3/],
    [(m) => (m.takeaway = "x".repeat(300)), /takeaway/],
    [(m) => (m.steps[3].after = "fix-prices"), /an earlier one/],
  ];
  for (const [change, want] of cases) assert.match((await broken(change)).join("\n"), want);
  for (const m of missions) assert.ok(lazyOf(m).length >= 2);
});

test("validate.mjs from the command line", (t) => {
  const go = (...a) => spawnSync(process.execPath, [at("academy/validate.mjs"), ...a], { encoding: "utf8" });
  assert.equal(go().status, 0);
  const f = join(temp(t), "nope.json");
  writeFileSync(f, "{");
  assert.equal(go(f).status, 1);
  writeFileSync(f, JSON.stringify(monday));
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

test("the Monday report: one of two jobs done is 60, and it says so", async () => {
  const d = startOf(monday);
  d.levels.sales = "read";
  const r = await run(monday, d);
  assert.deepEqual([r.done, r.jobs, r.score, r.kind], [1, 2, 60, "part"]);
  assert.doesNotMatch(r.headline, /Nothing got done/);
});

test("the templates: one for each kind, each one works, and the starter copies it", (t) => {
  const files = readdirSync(at("academy/templates")).map((f) => f.replace(".json", ""));
  assert.deepEqual(files.sort(), Object.keys(KINDS).sort());
  for (const k of files) assert.equal(JSON.parse(readFileSync(at(`academy/templates/${k}.json`), "utf8")).kind, k);
  const dir = temp(t);
  cpSync(at("academy/templates"), join(dir, "templates"), { recursive: true });
  copyFileSync(at("academy/new.mjs"), join(dir, "new.mjs"));
  mkdirSync(join(dir, "missions"));
  const go = (...a) => spawnSync(process.execPath, [join(dir, "new.mjs"), ...a], { encoding: "utf8" });
  assert.equal(go("talk", "a-new-one").status, 0);
  assert.equal(JSON.parse(readFileSync(join(dir, "missions/a-new-one.json"), "utf8")).id, "a-new-one");
  assert.deepEqual([go("talk", "a-new-one").status, go("quiz", "x-y").status, go("talk", "../out").status, go().status], [2, 2, 2, 2]);
});
for (const k of Object.keys(KINDS)) test(`template ${k}: nothing wrong with it`, async () => assert.deepEqual(await problemsWith(JSON.parse(readFileSync(at(`academy/templates/${k}.json`), "utf8"))), []));

test("when Pim stops, the question names the decision, the buttons answer it, and no row only repeats it", () => {
  const all = missions.flatMap((m) => [...(m.steps ?? []), ...(m.offers ?? [])].filter((s) => s.question).map((s) => [`${m.id}/${s.id}`, s.question]));
  assert.ok(all.length > 25);
  for (const [id, q] of all) {
    assert.match(q.ask, /^Should Pim .+\?$/, id);
    for (const b of [q.yes, q.no]) assert.doesNotMatch(b, /^(yes|no|ok|allow|deny)$/i, id);
    assert.notEqual(q.yes, q.no, id);
    assert.doesNotMatch(q.from, /^(You|Dana|Henrik|Grace|Nobody|Marta) did\b/, `${id} answers a question nobody asked`);
    for (const [, v] of q.lines) assert.ok(!q.ask.includes(v), `${id}: ${v}`);
  }
});
