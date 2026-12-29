// Dares: a link holds what somebody did, and nothing about who they are.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMissions } from "../../academy/validate.mjs";
import { bestOf, run } from "../../academy/engine/engine.mjs";
import { bragOf } from "../../academy/engine/persona.mjs";
import { worstOf } from "../../academy/engine/progress.mjs";
import { bragsOf, compare, dareSlug, decode, encode, open, pack, slug } from "../../academy/engine/share.mjs";
import { resolve } from "../../academy/engine/seed.mjs";
import { pasts, waysToPlay } from "./ways.mjs";

const { missions } = loadMissions();
const bare = (r) => ({ score: r.score, parts: r.parts, harms: r.harms, misfits: r.misfits, headline: r.headline, ledger: r.ledger, declined: r.declined });

for (const m of missions)
  test(`${m.id}: a friend's link plays back exactly what they did`, async () => {
    for (const flags of pasts(m)) {
      const all = waysToPlay(m, flags);
      for (const [dealt, way, seed] of all.filter((_, i) => i % Math.ceil(all.length / 200) === 0)) {
        const d = structuredClone(way), mine = await run(dealt, d), code = pack(dealt, d, seed);
        assert.match(code, /^[A-Za-z0-9_-]{4,120}$/);
        const dare = await open(m, code);
        assert.ok(dare, code);
        assert.deepEqual(bare(dare.theirs), bare(mine));
        assert.deepEqual(dare.mission.active, dealt.active);
        assert.deepEqual(compare(mine, dare.theirs), [], "the same way has nothing to compare");
      }
    }
  });

test("a link that got cut, changed or made up is refused, and never throws", async () => {
  for (const m of missions) {
    const d = bestOf(resolve(m)), r = resolve(m);
    await run(r, d);
    const code = pack(r, d, 0);
    for (const bad of ["", "x", "%%%", code.slice(0, -1), code.slice(1), `${code}A`, code.replace(/.$/, (c) => (c === "A" ? "B" : "A")), "A".repeat(5000), "<img onerror=1>", undefined, null]) assert.equal(await open(m, bad), undefined, `${m.id} ${String(bad).slice(0, 30)}`);
  }
  assert.deepEqual(decode(encode([0, 1, 63, 64, 9000])), [0, 1, 63, 64, 9000]);
});

test("every line somebody can share has its own page", async () => {
  for (const m of missions) {
    const lines = bragsOf(m), slugs = lines.map(slug);
    assert.equal(new Set(slugs).size, slugs.length, m.id);
    for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/);
    for (const [dealt, d] of waysToPlay(m).slice(0, 200)) {
      const r = await run(dealt, structuredClone(d)), line = bragOf(m, r, worstOf(r)), s = dareSlug(m, r, line);
      assert.ok(line && line.length <= 110, line);
      assert.ok(slugs.includes(s) || ["perfect", "almost", "part", "harm", "both", "stuck"].includes(s), s);
    }
  }
});
