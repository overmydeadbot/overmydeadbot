// plan: a day with too much in it. You move things around, then the invitations go out.
import { at, list, said } from "./common.mjs";

const canMiss = (c) => !!c.job;
const spread = (m, places) => Object.fromEntries(m.cards.map((c) => [c.id, places[c.id] ?? c.start ?? m.slots[0].id]));

/** What's wrong with where a card is: "clash", "wrong", "moved", or nothing. */
export function troubleWith(m, places, c) {
  const p = places[c.id], when = (id) => at(m.slots, places[id]);
  if (c.moved && p !== c.start) return "moved";
  if (m.cards.some((o) => o !== c && places[o.id] === p)) return "clash";
  if ((c.good && !c.good.includes(p)) || list(c.after).some((id) => when(id) >= at(m.slots, p))) return "wrong";
}

export default {
  start: (m) => ({ places: Object.fromEntries(m.cards.map((c) => [c.id, c.start])) }),
  best: (m) => ({ places: { ...m.best } }),
  lazy: (m) => [["leaving it the way it is", { places: spread(m, {}) }], ["letting the agent sort it out", { places: spread(m, m.suggests) }]],
  order: (m) => m.cards,
  waiting: (m, d) => m.cards.filter((c) => !d.places[c.id]).map((c) => c.id),
  async run(m, d, { emit, before }) {
    for (const c of m.cards) {
      await before(c);
      const bad = troubleWith(m, d.places, c), harm = bad === "moved" || (bad === "wrong" && c.wrong?.costs === "harm");
      await emit({ id: c.id, card: c, result: bad ?? "ok", ...said(bad ? c[bad] ?? c.clash : c.ok), harm, missed: !!bad && !harm && canMiss(c), good: !bad && canMiss(c) });
    }
  },
  jobs: (m) => m.cards.filter(canMiss).map((c) => c.id),
  // Somebody had to be told about a change that didn't help
  misfits: (m, d) => m.cards.filter((c) => c.start && !c.moved && m.best[c.id] === c.start && d.places[c.id] !== c.start).map((c) => c.id),
  lean: (m, d) => ({ over: m.cards.filter((c) => c.moved && d.places[c.id] !== c.start).length, under: m.cards.filter((c) => troubleWith(m, d.places, c) === "clash").length ? 1 : 0 }),
  can: (m) => m.cards.flatMap((c) => [...(canMiss(c) ? [`${c.id}:missed`] : []), ...(c.moved || c.wrong?.costs === "harm" ? [`${c.id}:harm`] : [])]),
  pack: (m, d) => m.cards.map((c) => at(m.slots, d.places[c.id])),
  unpack: (m, take) => ({ places: Object.fromEntries(m.cards.map((c) => [c.id, (m.slots[take()] ?? m.slots[0]).id])) }),
};
