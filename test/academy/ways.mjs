// Ways to play a mission, for the tests. Every way when there aren't too many, else a fair sample that's the same each time.
import { lazyOf, bestOf } from "../../academy/engine/engine.mjs";
import { paths } from "../../academy/engine/kinds/talk.mjs";
import { resolve, rng } from "../../academy/engine/seed.mjs";

const sets = (xs, opts) => xs.reduce((all, x) => all.flatMap((a) => opts.map((o) => ({ ...a, [x]: o }))), [{}]);
const ids = (xs) => xs.map((x) => x.id);
const MOST = 3000;
const seedOf = new WeakMap();

const random = {
  grant: (m, one, each) => ({ levels: each(m.items, ids(m.levels)), answers: each(m.steps, ["yes", "no"]), looked: [] }),
  spend: (m, one, each) => ({ cap: one(ids(m.limits.cap.options)), ask: one(ids(m.limits.ask.options)), answers: each(m.offers, ["yes", "no"]) }),
  redact: (m, one) => ({ hidden: ids(m.lines).filter(() => one([0, 1])) }),
  judge: (m, one, each) => ({ verdicts: each(m.items, ids(m.choices)), looked: ids(m.items).filter(() => one([0, 1])) }),
  watch: (m, one) => ({ held: ids(m.lines.filter((l) => l.from === "pim")).filter(() => one([0, 1])) }),
  find: (m, one) => ({ pins: ids(m.papers.flatMap((p) => p.lines).filter((l) => l.id)).filter(() => one([0, 1, 1])), verdict: one(ids(m.choices)) }),
  plan: (m, one, each) => ({ places: each(m.cards, ids(m.slots)) }),
  crew: (m, one, each) => ({ to: each(m.tasks, ids(m.bins)) }),
};

/** The mission as it was dealt, one way to play it, and the seed it was dealt with. */
export function waysToPlay(m, flags = {}) {
  if (m.kind === "talk") { const r = resolve(m, { flags }); return paths(r).map((path) => [r, { path }, 0]); }
  const out = [], seeds = m.draw || m.mix ? 25 : 1, small = m.kind === "grant" && m.levels.length ** m.items.length <= 300;
  for (let seed = 0; seed < seeds; seed++) {
    const r = resolve(m, { seed, flags });
    seedOf.set(r, seed);
    const rnd = rng(seed + 7), one = (xs) => xs[Math.floor(rnd() * xs.length)];
    const each = (xs, opts) => Object.fromEntries(xs.map((x) => [x.id, one(opts)]));
    out.push([r, bestOf(r)], ...lazyOf(r).map(([, d]) => [r, d]));
    if (small) for (const levels of sets(ids(r.items), ids(r.levels))) for (const a of ["yes", "no"]) out.push([r, { levels, looked: [], answers: Object.fromEntries(r.steps.map((s) => [s.id, a])) }]);
    for (let n = 0; n < MOST / seeds; n++) out.push([r, random[m.kind](r, one, each)]);
    // One thing wrong at a time finds what a random mess hides
    const best = bestOf(r), nudge = { grant: ["levels", r.items, r.levels], judge: ["verdicts", r.items, r.choices], plan: ["places", r.cards, r.slots], crew: ["to", r.tasks, r.bins] }[m.kind];
    if (nudge) for (const x of nudge[1]) for (const o of nudge[2]) out.push([r, { ...structuredClone(best), [nudge[0]]: { ...best[nudge[0]], [x.id]: o.id } }]);
    if (m.kind === "find") for (const c of r.choices) out.push([r, { ...best, verdict: c.id }]);
  }
  return out.map(([r, d]) => [r, d, seedOf.get(r)]);
}
/** Every set of flags this mission remembers from earlier ones. */
export const pasts = (m) => [{}, ...(m.echoes ?? []).map((e) => e.if)];
