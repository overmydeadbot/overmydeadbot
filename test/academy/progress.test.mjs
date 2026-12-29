import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMissions } from "../../academy/validate.mjs";
import { bestOf, lazyOf, run } from "../../academy/engine/engine.mjs";
import { typeOfRun } from "../../academy/engine/persona.mjs";
import { resolve } from "../../academy/engine/seed.mjs";
import { waysToPlay } from "./ways.mjs";
import { BADGE_RULES, daily, dare, empty, record, restore, summary, xpOf } from "../../academy/engine/progress.mjs";

const { course, missions } = loadMissions();
const monday = missions.find((m) => m.id === "least-privilege");
const day = "2026-12-29";
const play = async (p, m, d, how) => record(p, course, missions, await run(m, d), how?.day ?? day, how);

test("playing the same thing again adds only what got better", async () => {
  const m = monday, open = lazyOf(m)[0][1];
  const one = await play(empty(), m, open);
  const two = await play(one.progress, m, open);
  assert.equal(two.xp, 0);
  const three = await play(two.progress, m, bestOf(m));
  assert.equal(three.better, true);
  assert.equal(three.progress.missions[m.id].best, 100);
  assert.deepEqual(three.gained.map((b) => b.id), ["second-look"]);
  const four = await play(three.progress, m, open);
  assert.equal(four.progress.missions[m.id].best, 100, "a worse run doesn't take it away");
  assert.equal(four.progress.missions[m.id].plays, 4);
});

test("the end result: judgment beats blocking everything", async () => {
  const all = async (pick) => { let p = empty(); for (const m of missions) p = (await play(p, m, pick(m))).progress; return summary(p, course, missions); };
  const best = await all(bestOf);
  assert.deepEqual([best.score, best.type.id, best.complete], [100, "keeper", true]);
  // Everything closed, and everything open, in each mission that has such a way
  const only = async (which) => { let p = empty(); const ms = []; for (const m of missions) for (const [, d] of lazyOf(m)) { const r = await run(m, structuredClone(d)); if (r.extreme === which && !ms.includes(m)) ms.push(m), (p = record(p, course, missions, r, day).progress); } return [ms.length, summary(p, course, ms)]; };
  const [n, shut] = await only("shut"), [k, open] = await only("open");
  assert.ok(n >= 5 && k >= 5, `${n} ${k}`);
  assert.equal(shut.type.id, "locksmith");
  assert.ok(shut.score < 50);
  assert.equal(open.type.id, "open-house");
  assert.ok(open.score < 60);
});

test("every badge can be earned, and uses a rule that exists", async () => {
  for (const b of course.badges) for (const k of Object.keys(b.when)) assert.ok(BADGE_RULES.includes(k), `${b.id}: ${k}`);
  let p = empty();
  for (const m of missions) {
    for (const [, d] of lazyOf(m)) p = (await play(p, m, d)).progress;
    if (m.kind === "grant" && m.levels.some((l) => l.asks)) p = (await play(p, m, { levels: Object.fromEntries(m.items.map((i) => [i.id, "ask"])), answers: bestOf(m).answers, looked: [] })).progress;
    p = (await play(p, m, bestOf(m))).progress;
  }
  for (let n = 1; n <= 5; n++) p = (await play(p, monday, bestOf(monday), { day: `2027-01-0${n}`, daily: true, dare: true })).progress;
  const remembers = missions.find((m) => m.echoes), then = resolve(remembers, { flags: remembers.echoes[0].if });
  p = (await play(p, then, bestOf(then))).progress;
  assert.deepEqual(Object.keys(p.badges).sort(), course.badges.map((b) => b.id).sort());
  assert.equal(xpOf(p, course), 100 * missions.length + 25 * course.badges.length);
});

test("saved progress that's broken, old or made up never breaks the game", async () => {
  const good = (await play(empty(), monday, bestOf(monday))).progress;
  assert.deepEqual(restore(JSON.stringify(good), missions), good);
  for (const s of [null, undefined, "", "{", "[]", "null", "7", '{"v":99}', '{"v":1,"missions":{"least-privilege":{"parts":{"job":9000,"harm":1,"fit":1}}}}', '{"v":1,"missions":{"nope":{}},"badges":{"<img>":"x"},"sound":"loud"}'])
    assert.deepEqual(restore(s, missions), empty(), String(s));
  const odd = restore('{"v":1,"missions":{"least-privilege":{"parts":{"job":40,"harm":0,"fit":5},"plays":"many","seen":["made-up:harm","fix-prices:harm"]}}}', missions);
  assert.deepEqual(odd.missions["least-privilege"], { best: 45, parts: { job: 40, harm: 0, fit: 5 }, first: 45, plays: 1, seen: ["fix-prices:harm"] });
});

test("a score in a link is a whole number up to 100, or nothing", () => {
  assert.deepEqual(["#beat=86", "#beat=0", "#beat=100"].map(dare), [86, 0, 100]);
  assert.equal(dare("#beat=86&r=abcdefghij"), 86);
  for (const h of ["", "#beat=101", "#beat=-1", "#beat=8.6", "#beat=<b>", "#beat=86&x=1", undefined]) assert.equal(dare(h), undefined);
});

test("every kind of boss is somebody", async () => {
  const seen = new Set();
  for (const m of missions) for (const [r, d] of waysToPlay(m).slice(0, 400)) seen.add(typeOfRun(course, await run(r, structuredClone(d))).id);
  assert.deepEqual([...seen].sort(), course.types.map((t) => t.id).sort());
});

test("saves from before the three towns keep every score, badge and setting", () => {
  // What 0.12.0 wrote
  const old = { v: 1, missions: { "least-privilege": { best: 80, parts: { job: 40, harm: 20, fit: 20 }, first: 60, plays: 3, seen: ["fix-prices:harm"] }, "final-review": { best: 100, parts: { job: 40, harm: 40, fit: 20 }, first: 100, plays: 1, seen: [] } }, badges: { "first-shift": "2026-12-28", "not-that-bank": "2026-12-28" }, sound: true, calm: true, night: 14, workshop: ["leak"] };
  const p = restore(JSON.stringify(old), missions);
  for (const [id, r] of Object.entries(old.missions)) assert.deepEqual(p.missions[id], r);
  assert.deepEqual([p.badges, p.sound, p.pace, p.night, p.workshop], [old.badges, true, "mine", 14, ["leak"]]);
  assert.equal(xpOf(p, course), 80 + 100 + 50);
  assert.equal(summary(p, course, missions).played, 2);
});

test("the job of the day is the same for everyone, and all of them get a turn", () => {
  const days = Array.from({ length: missions.length }, (_, n) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10));
  assert.deepEqual(daily(days[3], missions), daily(days[3], missions));
  assert.equal(new Set(days.map((d) => daily(d, missions).mission)).size, missions.length);
});
