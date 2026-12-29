import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMissions } from "../../academy/validate.mjs";
import { bestOf, lazyOf, run } from "../../academy/engine/engine.mjs";
import { ENOUGH, mindOf, openMind, packMind, runsOf, TRAITS } from "../../academy/engine/mind.mjs";
import { empty, record, restore } from "../../academy/engine/progress.mjs";
import { waysToPlay } from "./ways.mjs";

const { course, missions } = loadMissions(), day = "2026-12-29";
const all = async (pick, ms = missions, p = empty()) => { for (const m of ms) { const [r, d] = pick(m); p = record(p, course, missions, await run(r, structuredClone(d)), day).progress; } return p; };
const mind = (p) => mindOf(course, runsOf(p, missions));
/** The way of playing each job that comes closest to a kind of player. */
const runs = new Map();
for (const m of missions) { const ways = waysToPlay(m), step = Math.ceil(ways.length / 200); runs.set(m.id, await Promise.all(ways.filter((_, i) => i % step === 0).map(async ([r, d]) => [r, d, await run(r, structuredClone(d))]))); }
const like = (score) => all((m) => [...runs.get(m.id)].sort((a, b) => score(b[2]) - score(a[2]))[0]);

test("how you play decides what you are, and all eight can happen", async () => {
  const best = await all((m) => [m, bestOf(m)]), lazy = (i) => all((m) => [m, (lazyOf(m)[i] ?? lazyOf(m).at(-1))[1]]);
  const asks = missions.filter((m) => ["grant", "spend"].includes(m.kind));
  const hover = await all((m) => { const b = structuredClone(bestOf(m)); if (m.kind === "spend") b.ask = m.limits.ask.options[0].id; else if (m.levels.some((l) => l.id === "ask")) b.levels = Object.fromEntries(m.items.map((i) => [i.id, "ask"])); return [m, b]; }, asks);
  const people = {
    "ai-whisperer": best, "naive-optimist": await lazy(0), "paranoid-boss": await lazy(1), micromanager: hover,
    "reckless-delegator": await like((r) => r.parts.job * 2 + r.lean.over * 10),
    "risk-taker": await like((r) => r.parts.job - r.parts.harm - r.lean.blind * 30 + r.lean.waved * 15),
    strategist: await like((r) => -Math.abs(r.score - 88)),
    guardian: await all((m) => (missions.indexOf(m) % 2 ? [m, bestOf(m)] : [m, (lazyOf(m).find(([n]) => /block|shut|no|nothing/i.test(String(n))) ?? lazyOf(m)[1])[1]])),
  };
  for (const [id, p] of Object.entries(people)) assert.equal(mind(p).kind.id, id);
  assert.deepEqual(Object.keys(people).sort(), course.minds.map((k) => k.id).sort());
});

test("nothing is said before there's enough to go on", async () => {
  for (let n = 0; n < ENOUGH; n++) { const x = mind(await all((m) => [m, bestOf(m)], missions.slice(0, n))); assert.equal(x.kind, undefined); assert.equal(x.more, ENOUGH - n); }
  assert.ok(mind(await all((m) => [m, bestOf(m)], missions.slice(0, ENOUGH))).kind);
});

test("nine numbers from 0 to 100, or nothing when no job says anything about it", async () => {
  for (let i = 0; i < 4; i++) for (const n of [1, 3, 9, 31]) {
    const { traits } = mind(await all((m) => [m, (lazyOf(m)[i] ?? bestOf(m))[1] ?? bestOf(m)], missions.slice(0, n)));
    assert.deepEqual(Object.keys(traits), TRAITS);
    for (const [k, t] of Object.entries(traits)) assert.ok(t.value === null ? t.from === 0 : Number.isInteger(t.value) && t.value >= 0 && t.value <= 100 && t.from > 0, `${k} ${t.value}`);
  }
  // One job done once can't say how you do the second time
  assert.equal(mind(await all((m) => [m, bestOf(m)], missions.slice(0, 5))).traits.adaptability.value, null);
});

test("every clue names a job you played, and agrees with its number", async () => {
  for (const pick of [bestOf, (m) => lazyOf(m)[0][1], (m) => lazyOf(m)[1]?.[1] ?? bestOf(m)]) {
    const p = await all((m) => [m, pick(m)], missions.slice(0, 12)), x = mind(p);
    assert.ok(x.why.length > 0);
    for (const w of x.why) {
      assert.ok(p.missions[w.mission]);
      const t = course.traits.find((t) => t.id === w.trait);
      assert.equal(w.says, w.value >= 62 ? t.high : w.value <= 38 ? t.low : t.middle);
    }
  }
});

test("it changes when you do, and a new file forgets", async () => {
  const wild = await all((m) => [m, lazyOf(m)[0][1]], missions.slice(0, 8));
  const later = await all((m) => [m, bestOf(m)], missions.slice(0, 8), wild);
  assert.notEqual(mind(wild).kind.id, mind(later).kind.id);
  assert.ok(mind(later).traits.adaptability.value > 62);
  const fresh = { ...later, fresh: later.n };
  assert.equal(mind(fresh).jobs, 0);
  assert.equal(mind(restore(JSON.stringify(fresh), missions)).jobs, 0);
  assert.equal(mind(await all((m) => [m, bestOf(m)], missions.slice(0, 3), fresh)).jobs, 3);
  assert.equal(Object.keys(fresh.missions).length, 8, "the scores stay");
});

test("a profile in a link is a kind and nine numbers, and anything else is nothing", async () => {
  const x = mind(await all((m) => [m, bestOf(m)], missions.slice(0, 7))), code = packMind(course, x), back = openMind(course, code);
  assert.match(code, /^[0-9a-z]{10}$/);
  assert.equal(back.kind.id, x.kind.id);
  for (const k of TRAITS) assert.ok(x.traits[k].value === null ? back.traits[k].value === null : Math.abs(back.traits[k].value - x.traits[k].value) <= 3);
  for (const bad of [undefined, null, "", "z000000000", "0zzzzzzzzz", "00000", "<script>00", "0".repeat(11)]) assert.equal(openMind(course, bad), undefined, String(bad));
});

test("the page says it's a game", async () => {
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync(new URL("../../academy/web/you.mjs", import.meta.url), "utf8"), /isn't a psychological test/);
  for (const k of course.minds) { assert.ok(k.good.length && k.watch.length && k.advice); for (const id of k.next) assert.ok(missions.some((m) => m.id === id), id); for (const t of Object.keys(k.wants)) assert.ok(TRAITS.includes(t)); }
});

test("saved links keep only a random code, what it was for and the day", () => {
  const p = restore(JSON.stringify({ ...empty(), from: "abcdefghij", sent: [{ r: "abcdefghij", what: "bill-day", day, who: "someone@example.com" }, { r: "BAD", what: "x", day }, null] }), missions);
  assert.deepEqual(p.sent, [{ r: "abcdefghij", what: "bill-day", day }]);
  assert.equal(p.from, "abcdefghij");
  assert.equal(restore(JSON.stringify({ ...empty(), from: "someone@example.com" }), missions).from, undefined);
});
