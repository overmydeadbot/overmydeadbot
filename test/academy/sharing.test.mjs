import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadMissions } from "../../academy/validate.mjs";
import { admire, captions, TONES, trim } from "../../academy/engine/captions.mjs";
import { allowed, dress, earned, look, nextUp, STEPS } from "../../academy/engine/club.mjs";
import { OUTLETS, PLAIN, room } from "../../academy/engine/outlets.mjs";
import { empty, merge, restore } from "../../academy/engine/progress.mjs";
import { decode, encode, setupOf } from "../../academy/engine/share.mjs";

const { course, missions } = loadMissions(), LINK = "https://overmydeadbot.com/c/7X92ABCD";
const done = [["perfect", 100], ["almost", 88], ["part", 64], ["stuck", 40], ["harm", 43], ["both", 20]];
const paper = (p, more) => ({ kind: "certificate", title: p.title, place: course.worlds.find((w) => w.id === p.world)?.name, cert: { right: 11, of: 12, jobs: 10, average: 96, graduate: p.id === "graduate", master: p.id === "master", ...more } });
const all = [
  ...missions.flatMap((m) => done.flatMap(([result, score]) => [undefined, 3].map((daily) => ({ kind: "mission", title: m.title, line: m.brag, lesson: m.takeaway, score, result, daily })))),
  ...missions.flatMap((m) => [[90, 70], [70, 90], [80, 80]].map(([score, theirs]) => ({ kind: "match", title: m.title, line: m.brag, lesson: m.takeaway, score, theirs }))),
  ...missions.flatMap((m) => ["friends", "coworkers", "family"].map((group) => ({ kind: "board", title: m.title, line: m.brag, lesson: m.takeaway, score: 75, group }))),
  ...course.worlds.flatMap((w) => [true, false].map((complete) => ({ kind: "town", place: w.name, jobs: complete ? 10 : 1, score: 81, complete, type: "Open house", line: "The AI is fine." }))),
  ...course.badges.map((medal) => ({ kind: "medal", medal })), ...course.minds.map((boss) => ({ kind: "boss", boss, jobs: 12 })),
  ...course.papers.flatMap((p) => (p.world ? [paper(p), paper(p, { done: true })] : [paper(p)])),
  ...[1, 14].map((n) => ({ kind: "night", n })), { kind: "workshop", title: "The leak.", n: 1, jobs: 8 }, ...STEPS.filter((s) => s.badge).map((s) => ({ kind: "community", title: s.name, say: s.me, n: s.n })),
];
const name = (a) => `${a.kind} ${a.title ?? a.medal?.id ?? a.boss?.id ?? a.place ?? a.n} ${a.result ?? ""}`;

test("every achievement has words for every tone, with no gaps, and they fit on X", () => {
  const short = OUTLETS.find((o) => o.id === "X");
  for (const a of all) {
    const say = captions(a);
    assert.deepEqual(Object.keys(say).sort(), TONES.map((t) => t.id ?? t[0]).sort(), name(a));
    for (const [tone, words] of Object.entries(say)) {
      assert.doesNotMatch(words, /undefined|NaN|null|\[object|  /, `${name(a)} ${tone}: ${words}`);
      assert.ok(words.length <= room(short, LINK), `${name(a)} ${tone} is ${words.length}: ${words}`);
      assert.doesNotMatch(words, /[“”"]|—|#\w/, `${name(a)} ${tone}: ${words}`);
    }
  }
});

test("the words never make a bad day sound like a good one", () => {
  for (const a of all.filter((x) => x.kind === "mission")) for (const [tone, words] of Object.entries(captions(a))) {
    if (a.score < 100) assert.doesNotMatch(words, /100 out of 100/, `${name(a)} ${tone}: ${words}`);
    if (a.result === "part") assert.doesNotMatch(words, /nothing went wrong|out of trouble|kept it safe|nobody was hurt/i, `${name(a)} ${tone}: ${words}`);
    if (["harm", "both"].includes(a.result)) assert.doesNotMatch(words, /nothing went wrong|out of trouble|nothing I didn't/, `${name(a)} ${tone}: ${words}`);
  }
  for (const a of all.filter((x) => x.kind === "match" && x.score < x.theirs)) for (const words of Object.values(captions(a))) assert.doesNotMatch(words, /\bI (won|beat)\b/, words);
});

test("the game says something kind before it asks for anything, and it isn't about a post", () => {
  for (const a of all) { const { head, says } = admire(a); for (const t of [head, says]) { assert.ok(t?.length > 3, name(a)); assert.doesNotMatch(t, /undefined|NaN|share|post it/i, `${name(a)}: ${t}`); } }
});

test("words too long for a place are cut at a sentence, and never in the middle of a word", () => {
  const long = "One thing happened. Then another thing happened. Then it was over. Your turn:";
  for (const max of [70, 50, 30]) { const t = trim(long, max); assert.ok(t.length <= max, `${max}: ${t}`); assert.ok(t.split(" ").every((w) => long.includes(w.replace(/[.…]$/, ""))), t); }
});

test("no place is told that something was posted, and every place says what's left to do", () => {
  for (const o of OUTLETS) {
    assert.ok(o.words || o.open || o.md, o.id); assert.ok(["wide", "square", "post", "tall"].includes(o.size), o.id);
    assert.match(o.last, /add|choose|paste|drop|pick/i, o.id); assert.doesNotMatch(o.last, /\b(posted|shared|published|attached)\b/i, o.id);
  }
  for (const o of [...OUTLETS, ...PLAIN].filter((x) => x.words)) { const u = o.words("It's 5 & 6. Your turn?", LINK); assert.ok(u.includes(encodeURIComponent(LINK)) && u.includes("5%20%26%206"), `${o.id}: ${u}`); }
});

test("rewards only follow people who finished a job, and the last one waits for a person", () => {
  assert.deepEqual(earned(undefined), []); assert.deepEqual(earned({ n: 0, opened: false }), []);
  assert.deepEqual(earned({ n: 0, opened: true }).map((s) => s.id), ["scarf"]);
  const at = (n, ok) => earned({ n, opened: true, ok }).at(-1).id;
  assert.deepEqual([1, 3, 5, 10, 25, 50].map((n) => at(n)), ["connector", "raincoat", "advocate", "ambassador", "paint", "champion"]);
  assert.equal(at(100), "champion"); assert.equal(at(100, true), "founder"); assert.equal(nextUp({ n: 2, opened: true }).id, "raincoat");
  for (const s of STEPS) assert.doesNotMatch(JSON.stringify(s), /\$|cash|credit|discount|points|XP/, s.id);
});

test("Pim only wears what somebody really got", () => {
  const all3 = dress({ hat: 2, wear: 2, paint: 1 });
  assert.deepEqual(look(all3), { hat: 2, wear: 2, paint: 1 });
  assert.equal(allowed(all3, undefined), 2); assert.equal(allowed(all3, { n: 3, opened: true }), 22); assert.equal(allowed(all3, { n: 25, opened: true }), all3); assert.equal(allowed(909, { n: 100, opened: true, ok: true }), 0);
});

test("a board gets the job the way it started, and nothing anybody did in it", () => {
  const code = encode([7, 1, 2, 2, 0, 1]);
  assert.deepEqual(decode(setupOf(code)), [7, 1]); assert.ok(!setupOf("not one of ours!"));
});

test("saved boards, sent dares and rewards survive a reload, a merge and somebody editing them", () => {
  const key = "k".repeat(32), good = { ...empty(), hat: 12, club: { key, n: 3, opened: true, ok: false }, boards: [{ g: "7X92ABCD", m: missions[0].id, key, nick: "Sam" }], gave: ["abc-1"] };
  const back = restore(JSON.stringify(good), missions);
  if (back.club) { assert.equal(back.club.n, 3); assert.equal(back.hat, 12); }
  assert.deepEqual(back.gave, ["abc-1"]);
  const odd = restore(JSON.stringify({ ...good, club: { key: "<b>", n: 1e9 }, boards: [{ g: "../x", m: "nope" }, null], gave: [{}, "<script>"] }), missions);
  assert.equal(odd.club, undefined); assert.deepEqual([odd.boards, odd.gave], [[], []]); assert.equal(odd.hat, 2);
  const both = merge({ ...empty(), gave: ["one"] }, { ...empty(), gave: ["two"] }); assert.deepEqual(both.gave.sort(), ["one", "two"]);
});

test("a friend's link opens the front page, not the middle of a job", () => {
  const app = readFileSync(new URL("../../academy/web/app.mjs", import.meta.url), "utf8");
  const card = app.indexOf("return dared("), job = app.indexOf("return mission(m, rest");
  assert.ok(card > 0 && card < job && app.includes("if (landed)"));
});
