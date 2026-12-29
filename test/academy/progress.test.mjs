import { test } from "node:test";
import assert from "node:assert/strict";
import { lazy, loadMissions } from "../../academy/validate.mjs";
import { bestOf, run } from "../../academy/engine/engine.mjs";
import { BADGE_RULES, dare, empty, record, restore, summary, xpOf } from "../../academy/engine/progress.mjs";

const { course, missions } = loadMissions();
const day = "2026-12-29";
const play = async (p, m, d) => record(p, course, missions, await run(m, d), day);

test("playing the same thing again adds only what got better", async () => {
  const m = missions[0], open = lazy(m)[0][1];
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
  const shut = await all((m) => (m.kind === "judge" ? { looked: [], verdicts: Object.fromEntries(m.items.map((i) => [i.id, m.choices[1].id])) } : lazy(m)[1][1]));
  assert.equal(shut.type.id, "locksmith");
  assert.ok(shut.score < 50);
  const open = await all((m) => lazy(m)[0][1]);
  assert.equal(open.type.id, "open-house");
});

test("every badge can be earned, and uses a rule that exists", async () => {
  for (const b of course.badges) for (const k of Object.keys(b.when)) assert.ok(BADGE_RULES.includes(k), `${b.id}: ${k}`);
  let p = empty();
  for (const m of missions) {
    for (const [, d] of lazy(m)) p = (await play(p, m, d)).progress;
    if (m.kind === "grant" && m.levels.some((l) => l.asks)) p = (await play(p, m, { levels: Object.fromEntries(m.items.map((i) => [i.id, "ask"])), answers: bestOf(m).answers, looked: [] })).progress;
    p = (await play(p, m, bestOf(m))).progress;
  }
  assert.deepEqual(Object.keys(p.badges).sort(), course.badges.map((b) => b.id).sort());
  assert.equal(xpOf(p, course), 700 + 25 * course.badges.length);
});

test("saved progress that's broken, old or made up never breaks the game", async () => {
  const good = (await play(empty(), missions[0], bestOf(missions[0]))).progress;
  assert.deepEqual(restore(JSON.stringify(good), missions), good);
  for (const s of [null, undefined, "", "{", "[]", "null", "7", '{"v":99}', '{"v":1,"missions":{"least-privilege":{"parts":{"job":9000,"harm":1,"fit":1}}}}', '{"v":1,"missions":{"nope":{}},"badges":{"<img>":"x"},"sound":"loud"}'])
    assert.deepEqual(restore(s, missions), empty(), String(s));
  const odd = restore('{"v":1,"missions":{"least-privilege":{"parts":{"job":40,"harm":0,"fit":5},"plays":"many","seen":["made-up:harm","fix-prices:harm"]}}}', missions);
  assert.deepEqual(odd.missions["least-privilege"], { best: 45, parts: { job: 40, harm: 0, fit: 5 }, first: 45, plays: 1, seen: ["fix-prices:harm"] });
});

test("a score in a link is a whole number up to 100, or nothing", () => {
  assert.deepEqual(["#beat=86", "#beat=0", "#beat=100"].map(dare), [86, 0, 100]);
  for (const h of ["", "#beat=101", "#beat=-1", "#beat=8.6", "#beat=<b>", "#beat=86&x=1", undefined]) assert.equal(dare(h), undefined);
});
