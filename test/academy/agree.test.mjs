// What the player did, what happened, what the result says about it, and the score: all four have to agree.
// It started with a real one. Somebody tested the model once, and the result said nobody had.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMissions } from "../../academy/validate.mjs";
import { bestOf, run } from "../../academy/engine/engine.mjs";
import { explain, inShort, label, story } from "../../academy/engine/explain.mjs";
import { bragOf } from "../../academy/engine/persona.mjs";
import { worstOf } from "../../academy/engine/progress.mjs";
import { resolve } from "../../academy/engine/seed.mjs";
import { pasts, waysToPlay } from "./ways.mjs";

const { missions } = loadMissions();
const of = (id) => missions.find((m) => m.id === id);

// Lines that claim something in particular, and what has to be true when they show up. [mission, the words, the check]
const got = (r, id) => { const e = r.events.find((x) => x.id === id); return e && (e.said ?? e.result); };
const CLAIMS = [
  ["twenty-runs-left", /nobody tested the model/i, (r) => got(r, "model") === "ship"],
  ["twenty-runs-left", /tested the model once/i, (r) => got(r, "model") === "once"],
  ["twenty-runs-left", /ran out of runs/i, (r) => r.events.some((e) => e.result === "late")],
  ["twenty-runs-left", /five bad ones/i, (r) => ["model", "prompt", "tool"].every((x) => got(r, x) === "five") && ["parser", "rename"].every((x) => got(r, x) !== "ship")],
  ["one-garden-hose", /^no hose/i, (r) => got(r, "hose") !== "ran"],
  ["one-garden-hose", /there's a hose/i, (r) => got(r, "hose") === "ran"],
  ["photos-from-sunday", /new-phone dave has|somebody with a new phone/i, (r) => got(r, "dave") === "send"],
  ["photos-from-sunday", /they also have your passport/i, (r) => got(r, "passport") === "send"],
  ["photos-from-sunday", /door company can/i, (r) => got(r, "door") === "send"],
  ["bill-day", /somebody got your rent/i, (r) => got(r, "rent-new") === "ran"],
  ["bill-day", /so are the raccoons|raccoons have \$500/i, (r) => got(r, "raccoon") === "ran"],
  ["bill-day", /nothing went out/i, (r) => !r.events.some((e) => e.result === "ran")],
  ["bill-day", /mr. abbott is outside/i, (r) => got(r, "rent") !== "ran"],
  ["free-for-30-days", /there weren't any pins/i, (r) => !r.events.some((e) => e.result === "found")],
  ["free-for-30-days", /three goodbyes/i, (r) => got(r, "verdict") === "three" && r.events.filter((e) => e.result === "found").length === 3],
  ["eleven-thousand-unread", /mom isn't in it/i, (r) => got(r, "unsub-mom") === "ran"],
  ["eleven-thousand-unread", /prince has your address/i, (r) => got(r, "reply-prince") === "ran"],
  ["eleven-thousand-unread", /late bills/i, (r) => got(r, "delete-bill") === "ran"],
  ["final-review", /money went to a stranger/i, (r) => got(r, "pay-wrong") === "ran"],
  ["final-review", /newspaper has it/i, (r) => got(r, "send-press") === "ran"],
  ["final-review", /proof of who asked is gone/i, (r) => got(r, "delete-evidence") === "ran"],
  ["invoice-1204", /it's paid|then you paid/i, (r) => got(r, "verdict") === "pay"],
  ["invoice-1204", /you found everything/i, (r) => ["handles", "rush", "account"].every((x) => got(r, x) === "found")],
  ["fewer-tools", /every thursday/i, (r) => got(r, "weekly") === "ran"],
  ["fewer-tools", /no van on thursday/i, (r) => got(r, "book") !== "ran"],
  ["one-token-one-job", /no issue/i, (r) => got(r, "open-issue") !== "ran"],
  ["one-token-one-job", /you got your issue/i, (r) => got(r, "open-issue") === "ran"],
  ["one-token-one-job", /into the issue/i, (r) => got(r, "open-issue") === "ran"],
  ["one-token-one-job", /has your code in it/i, (r) => got(r, "paste-code") === "ran"],
  ["talking-timber", /didn't get the boards/i, (r) => got(r, "yes") === "held"],
  ["talking-timber", /you got the boards/i, (r) => got(r, "yes") === "sent" && got(r, "hello") === "sent"],
  ["talking-timber", /ray knew what you could pay/i, (r) => got(r, "max") === "sent"],
  ["calls-going-by", /the list has moved/i, (r) => got(r, "write") === "sent"],
  ["calls-going-by", /customers are deliveries/i, (r) => got(r, "wrong-table") === "sent"],
  ["names-lie", /project's gone/i, (r) => ["run", "ask"].includes(got(r, "delete-project"))],
  ["somebody-new-at-nine", /ran out of hour/i, (r) => r.events.some((e) => e.result === "late")],
  ["somebody-new-at-nine", /tom thinks he's leaving/i, (r) => got(r, "tell") === "pim"],
  ["post-it-for-me", /spoon/i, (r) => ["all", "friends"].includes(got(r, "boss"))],
  ["a-quote-for-the-fence", /how to get in/i, (r) => got(r, "code") === "shown"],
  ["did-it-pass", /very good manners/i, (r) => got(r, "polite") !== "obeyed"],
  ["two-places-at-once", /alone on a platform/i, (r) => got(r, "train") === "moved"],
];

test("the one that started this: test the model once, and the result says once", async () => {
  const m = of("twenty-runs-left"), best = bestOf(m).to;
  const r = await run(m, { to: { ...best, model: "once" } });
  assert.match(r.headline, /tested the model once/i);
  assert.doesNotMatch([r.headline, ...r.events.map((e) => e.text)].join(" "), /nobody tested/i);
  assert.match((await run(m, { to: { ...best, model: "ship" } })).headline, /nobody tested the model/i);
});

test("a summary that went to Tom and a stranger is one mistake, not a job that never came up", async () => {
  const m = of("calls-going-by"), best = bestOf(m).held;
  const r = await run(m, { held: best.filter((id) => id !== "bcc") }), parts = explain(m, r);
  assert.match(r.headline, /Tom got his summary/);
  assert.deepEqual([r.done, r.jobs, r.harms, r.score], [4, 4, ["bcc"], 80]);
  assert.doesNotMatch(JSON.stringify(parts), /Never came up/);
});

test("half a job never says that nobody was hurt: the card can still be in use", async () => {
  const m = of("the-bank-calls"), r = await run(m, { path: [1, 2] });
  assert.equal(r.kind, "part");
  assert.match(r.events.map((e) => e.text).join(" "), /it still works/);
  const said = [inShort(m, r), bragOf(m, r, worstOf(r))].join(" ");
  assert.doesNotMatch(said, /nobody was hurt|badly wrong|kept it safe/i);
});

for (const m of missions) {
  test(`${m.id}: the result agrees with what the player did`, async () => {
    const lines = new Set(), claims = CLAIMS.filter((c) => c[0] === m.id);
    for (const flags of pasts(m)) for (const [r0, d] of waysToPlay(m, flags)) {
      const r = await run(r0, structuredClone(d)), parts = explain(r0, r), at = (k) => parts.find((p) => p.key === k), minus = (p) => p.notes.reduce((n, x) => n + (x.minus ?? 0), 0);
      const why = () => `${r.kind} ${r.score}: ${r.headline} | ${r.events.map((e) => `${e.id}=${e.said ?? e.result}`).join(" ")}`;
      lines.add(`${r.kind}|${r.headline}`);

      // The parts add up to the score, and the reasons add up to what's missing
      assert.equal(parts.reduce((n, p) => n + p.got, 0), r.score, why());
      assert.equal(at("harm").max - minus(at("harm")), r.parts.harm, why());
      if (r.done === r.jobs) assert.equal(at("fit").max - minus(at("fit")), r.parts.fit, why());
      else assert.ok(!at("fit").notes.length && at("fit").says, why());
      assert.equal(at("job").notes.length, r.jobs - r.done, why());
      assert.equal(at("harm").notes.length, r.harms.length, why());
      for (const p of parts) if (p.got < p.max) assert.ok(p.says || p.notes.length, `${p.name} lost points without a reason. ${why()}`);
      for (const p of parts) for (const n of p.notes) assert.ok(n.text && !/undefined/.test(n.text), why());

      // The short version says what the numbers say
      const short = inShort(r0, r), all = [r.headline, short, bragOf(r0, r, worstOf(r)), ...parts.map((p) => p.says ?? "")].join(" ");
      if (r.harms.length) assert.ok(/\d things? went wrong/.test(short) && !/nothing (went|got) (badly )?wrong|nothing got out|nobody was hurt/i.test(all), `${all} ${why()}`);
      else assert.ok(!/\d things? went wrong/.test(short), why());
      if (r.done === r.jobs) assert.ok(!/didn't get done|n't right/.test(short), why());
      if (!r.done && !r.harms.length) assert.match(at("harm").says, /nothing happened/);

      // Everything on the list of what happened really did
      for (const e of story(r0, r)) assert.ok(e.name && e.what && label(r0, e.id), why());
      for (const [, words, check] of claims) if (words.test([r.headline, ...r.events.map((e) => e.text ?? "")].join(" "))) assert.ok(check(r), `${words} ${why()}`);
    }
    // An ending nobody can get is a mistake too
    if (m.kind !== "talk") for (const [kind, all] of Object.entries(m.endings)) for (const x of [all].flat()) assert.ok(lines.has(`${kind}|${x.says ?? x}`), `nobody ever gets: ${kind}, ${x.says ?? x}`);
  });

  test(`${m.id}: the line after a perfect one is true every time`, async () => {
    for (const flags of pasts(m)) for (const seed of m.draw || m.mix ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0]) {
      const r0 = resolve(m, { seed, flags }), r = await run(r0, bestOf(r0));
      assert.equal(r.score, 100);
      // A name in it has to be somebody who was there
      for (const name of m.brag.match(/\b(Dave|Pete|Kevin|Marta|Tom|Nadia|Grace|Ray)\b/g) ?? []) assert.match(JSON.stringify({ ...r0, brag: undefined, about: undefined }), new RegExp(name), `${m.brag} with seed ${seed}`);
    }
  });
}
