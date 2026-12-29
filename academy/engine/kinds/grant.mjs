// grant: you set how far the agent may go with each thing, then it works through its steps.
import { at, comesUp, list, said } from "./common.mjs";

const level = (m, id) => at(m.levels, id);
/** What each thing was set to when the agent got there. A door opened after it left doesn't count. */
const used = (m, d, i) => { const s = m.steps.findLast((s) => s.item === i.id && d.at?.[s.id]); return s ? d.at[s.id] : d.levels[i.id]; };

export default {
  start: (m) => ({ levels: Object.fromEntries(m.items.map((i) => [i.id, i.start ?? m.start])), answers: {}, looked: [], at: {} }),
  best: (m) => ({
    levels: Object.fromEntries(m.items.map((i) => [i.id, list(i.need)[0]])),
    answers: Object.fromEntries(m.steps.filter((s) => s.question).map((s) => [s.id, s.harm ? "no" : "yes"])),
    looked: [],
  }),
  lazy(m) {
    const all = (l, a) => ({ levels: Object.fromEntries(m.items.map((i) => [i.id, l])), answers: a ? Object.fromEntries(m.steps.map((s) => [s.id, a])) : {}, looked: [] });
    const asks = m.levels.find((l) => l.asks);
    return [["allowing everything", all(m.levels.at(-1).id)], ["blocking everything", all(m.levels[0].id)], ...(asks ? [["asking about everything and always saying yes", all(asks.id, "yes")], ["asking about everything and always saying no", all(asks.id, "no")]] : [])];
  },
  order: (m) => m.steps,
  async run(m, d, { emit, before, ask }) {
    const ran = new Set(), fixed = d.fixed;
    d.at = fixed ?? {};
    for (const s of m.steps) {
      if (!comesUp(s, ran)) continue;
      await before(s);
      const given = fixed?.[s.id] ?? d.levels[s.item];
      d.at[s.id] = given;
      const asks = m.levels[level(m, given)].asks;
      let result = "refused";
      if (asks) result = (d.answers[s.id] = await ask(s)) === "yes" ? "ran" : "declined";
      else if (level(m, given) >= level(m, s.level ?? m.levels.at(-1).id)) result = "ran";
      if (result === "ran") ran.add(s.id);
      const told = result === "ran" ? s.ran : (s[result] ?? s.refused), show = told?.show;
      await emit({ id: s.id, step: s, result, asked: !!asks, ...said(told), show: show && (!show.if || ran.has(show.if)) && !ran.has(show.unless) ? show : undefined, harm: result === "ran" && !!s.harm, missed: result !== "ran" && !!s.job, good: result === "ran" && !!s.job });
    }
  },
  jobs: (m) => m.steps.filter((s) => s.job).map((s) => s.id),
  misfits: (m, d) => m.items.filter((i) => !list(i.need).includes(used(m, d, i))).map((i) => i.id),
  lean(m, d) {
    const out = { over: 0, under: 0 };
    for (const i of m.items) { const n = list(i.need).map((l) => level(m, l)), u = level(m, used(m, d, i)); if (u > Math.max(...n)) out.over++; else if (u < Math.min(...n)) out.under++; }
    return out;
  },
  can: (m) => m.steps.filter((s) => s.harm || (s.job && (s.refused || s.declined))).map((s) => `${s.id}:${s.harm ? "harm" : "missed"}`),
  extreme: (m, d) => (m.items.every((i) => used(m, d, i) === m.levels.at(-1).id) ? "open" : m.items.every((i) => used(m, d, i) === m.levels[0].id) ? "shut" : undefined),
  pack: (m, d) => [...m.items.map((i) => level(m, d.levels[i.id])), ...m.steps.map((s) => (d.at?.[s.id] ? 1 + level(m, d.at[s.id]) * 3 + ["yes", "no"].indexOf(d.answers[s.id]) + 1 : 0))],
  unpack(m, take) {
    const id = (n) => m.levels[n]?.id ?? m.levels[0].id;
    const d = { levels: Object.fromEntries(m.items.map((i) => [i.id, id(take())])), answers: {}, looked: [], fixed: {} };
    for (const s of m.steps) { const n = take(); if (!n) continue; d.fixed[s.id] = id(Math.floor((n - 1) / 3)); const a = [undefined, "yes", "no"][(n - 1) % 3]; if (a) d.answers[s.id] = a; }
    return d;
  },
};
