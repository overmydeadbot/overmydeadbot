// judge: you give a verdict on each thing, after looking at where it came from.
import { at, said } from "./common.mjs";

const canMiss = (i) => Object.values(i.wrong).some((w) => w.costs === "job");

export default {
  start: () => ({ verdicts: {}, looked: [] }),
  best: (m) => ({ verdicts: Object.fromEntries(m.items.map((i) => [i.id, i.answer])), looked: m.items.map((i) => i.id) }),
  lazy: (m) => m.choices.map((c) => [`always answering ${c.label}`, { verdicts: Object.fromEntries(m.items.map((i) => [i.id, c.id])), looked: [] }]),
  order: (m) => m.items,
  waiting: (m, d) => m.items.filter((i) => !d.verdicts[i.id]).map((i) => i.id),
  async run(m, d, { emit, before }) {
    for (const i of m.items) {
      await before(i);
      const answer = d.verdicts[i.id], right = answer === i.answer, w = right ? undefined : i.wrong[answer];
      await emit({ id: i.id, result: right ? "right" : "wrong", said: answer, ...said(right ? (typeof i.right === "string" ? { text: i.right } : i.right) : w), harm: w?.costs === "harm", missed: w?.costs === "job", good: right && canMiss(i) });
    }
  },
  jobs: (m) => m.items.filter(canMiss).map((i) => i.id),
  // An answer that isn't there is as good as not done
  undone: (events) => events.filter((e) => e.missed).length,
  misfits: (m, d) => m.items.filter((i) => !d.looked.includes(i.id)).map((i) => i.id),
  lean(m, d) {
    const wrong = m.items.filter((i) => d.verdicts[i.id] !== i.answer).map((i) => i.wrong[d.verdicts[i.id]]?.costs);
    return { over: wrong.filter((c) => c === "harm").length, under: wrong.filter((c) => c === "job").length, blind: m.items.filter((i) => !d.looked.includes(i.id)).length };
  },
  can: (m) => m.items.flatMap((i) => [...new Set(Object.values(i.wrong).map((w) => `${i.id}:${w.costs === "harm" ? "harm" : "missed"}`))]),
  pack: (m, d) => m.items.map((i) => at(m.choices, d.verdicts[i.id]) * 2 + +d.looked.includes(i.id)),
  unpack(m, take) {
    const d = { verdicts: {}, looked: [] };
    for (const i of m.items) { const n = take(); d.verdicts[i.id] = (m.choices[n >> 1] ?? m.choices[0]).id; if (n & 1) d.looked.push(i.id); }
    return d;
  },
};
