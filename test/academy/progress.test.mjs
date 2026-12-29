import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMissions } from "../../academy/validate.mjs";
import { bestOf, lazyOf, run } from "../../academy/engine/engine.mjs";
import { typeOfRun } from "../../academy/engine/persona.mjs";
import { resolve } from "../../academy/engine/seed.mjs";
import { waysToPlay } from "./ways.mjs";
import { award, BADGE_RULES, daily, dare, empty, record, restore, summary, xpOf } from "../../academy/engine/progress.mjs";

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
  assert.deepEqual(three.gained.map((b) => b.id), ["first-shift", "second-look", "not-a-scratch"], "no medal for a run without a star");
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
  for (let n = 1; n <= 14; n++) p = (await play(p, monday, bestOf(monday), { day: `2027-01-${String(n).padStart(2, "0")}`, daily: true, dare: true })).progress;
  // Kevin and the train need their own wrong turn
  for (const b of course.badges.filter((b) => b.when.happened && !p.badges[b.id])) { const [id] = b.when.happened.split("/"), m = missions.find((x) => x.id === id); for (const [r, d] of waysToPlay(m)) { const x = await run(r, structuredClone(d)); if (x.flags.includes(b.when.happened)) { p = record(p, course, missions, x, day).progress; break; } } }
  for (let n = 0; n < 3; n++) p = (await play(p, monday, lazyOf(monday)[0][1])).progress;
  // The first one ever, done right the first time
  p.missions[monday.id].first = 100;
  // Not a job: the night shift, the workshop and what Pim thinks of you
  p = award({ ...p, night: 25, workshop: Array.from({ length: 8 }, (_, n) => `end-${"abcdefgh"[n]}`), minds: [{ day, code: "0000000000", jobs: 3 }, { day, code: "1000000000", jobs: 4 }] }, course, missions, day).progress;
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

test("medals say which shelf they're on, and a hidden one doesn't say what it's for", async () => {
  const { PICTURE_NAMES } = await import("../../academy/web/art.mjs");
  for (const b of course.badges) { assert.ok(course.shelves.some((s) => s.id === b.group), b.id); assert.ok(PICTURE_NAMES.includes(b.picture), b.id); assert.ok(b.name && b.says); }
  assert.equal(new Set(course.badges.map((b) => b.id)).size, course.badges.length);
  assert.ok(course.badges.filter((b) => b.hidden).length >= 5);
});
test("a medal is given once, never taken away, and never for sharing", async () => {
  const one = award({ ...empty(), night: 12 }, course, missions, day);
  assert.deepEqual(one.gained.map((b) => b.id), ["night-ten"]);
  const two = award(one.progress, course, missions, "2027-01-01");
  assert.deepEqual([two.gained, two.progress.badges], [[], { "night-ten": day }]);
  assert.deepEqual(award({ ...empty(), counts: { ...empty().counts, shares: 50, copies: 50, cards: 50 }, sent: [{ r: "abcdefghij", what: "x", day }] }, course, missions, day).gained, []);
  assert.deepEqual(award(empty(), course, missions, day).gained, []);
});
test("the whole old set is still there, so nobody loses one", () => {
  for (const id of ["first-shift", "read-the-question", "not-that-bank", "open-house", "second-look", "every-ending", "work-done", "nothing-spilled", "gazebo-owner", "sorry-kevin", "it-came-back", "street-smart", "forty-people", "lab-coat", "ten-clean", "dared", "regular"]) assert.ok(course.badges.some((b) => b.id === id), id);
});
test("two saves of one person become one, and nothing earned is lost", async () => {
  const { merge } = await import("../../academy/engine/progress.mjs");
  const run = (best, more) => ({ best, first: best, plays: 1, seen: [], parts: { job: 40, harm: 40, fit: 0 }, ...more });
  const a = { ...empty(), sound: true, night: 4, missions: { x: run(80, { code: "aa", seen: ["1"] }) }, badges: { b1: "2027-01-05" }, certs: { home: { id: "omdb-aaaaaaaaaaaaaaaa", day: "2027-01-02" } } };
  const b = { ...empty(), night: 9, name: "Ana", missions: { x: run(100, { code: "bb", plays: 3, seen: ["2"] }), y: run(60) }, badges: { b1: "2027-01-01", b2: "2027-01-03" }, certs: { home: { id: "omdb-bbbbbbbbbbbbbbbb", day: "2027-01-04", checked: true } }, days: { "2027-01-01": 70 } };
  const m = merge(a, b);
  assert.deepEqual([m.missions.x.best, m.missions.x.code, m.missions.x.plays, m.missions.x.seen], [100, "bb", 3, ["1", "2"]]);
  assert.equal(m.missions.y.best, 60);
  assert.deepEqual(m.badges, { b1: "2027-01-01", b2: "2027-01-03" });
  assert.deepEqual([m.night, m.name, m.sound, m.certs.home.checked, m.days["2027-01-01"]], [9, "Ana", true, true, 70]);
  assert.deepEqual(merge(m, b), m), assert.deepEqual(merge(a, a), a), assert.deepEqual(merge(m, a), m);
  assert.equal(merge(b, a).missions.x.best, 100);
});
