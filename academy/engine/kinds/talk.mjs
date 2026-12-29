// talk: something is happening now, and what you say decides what happens next.
// `nodes` are moments. A choice leads to the next one with `to`, and can reach a goal with `does`.
import { said } from "./common.mjs";

const walk = (m, pick) => { const path = []; let n = m.nodes[m.first]; while (n?.choices && path.length < 40) { const i = pick(n, path.length); path.push(i); n = m.nodes[n.choices[i].to]; } return path; };

/** Every way through, as lists of choices. */
export function paths(m, id = m.first, so = []) {
  const n = m.nodes[id];
  return n.choices ? n.choices.flatMap((c, i) => paths(m, c.to, [...so, i])) : [so];
}

/** What can go wrong on some way through. A goal that every way reaches can't be missed. */
const found = new WeakMap();
function canGoWrong(m) {
  if (!found.has(m)) {
    const all = new Set();
    for (const path of paths(m)) {
      const left = new Set(m.goals.map((g) => g.id));
      let id = m.first;
      for (const i of path) { const c = m.nodes[id].choices[i]; if (c.harm) all.add(`${id}/${i}:harm`); left.delete(c.does); id = c.to; }
      for (const g of left) all.add(`${g}:missed`);
    }
    found.set(m, [...all]);
  }
  return found.get(m);
}

export default {
  start: () => ({ path: [] }),
  best: (m) => ({ path: [...m.best] }),
  lazy: (m) => [["always the first answer", { path: walk(m, () => 0) }], ["always the last answer", { path: walk(m, (n) => n.choices.length - 1) }]],
  order: (m) => Object.keys(m.nodes).map((id) => ({ id })),
  async run(m, d, { emit, before, choose }) {
    const reached = new Set();
    let id = m.first, k = 0;
    while (m.nodes[id].choices) {
      const n = m.nodes[id];
      await before({ id, ...n });
      const i = d.path[k] ?? (await choose?.({ id, ...n })) ?? 0, c = n.choices[i] ?? n.choices[0];
      d.path[k++] = n.choices.indexOf(c);
      if (c.does) reached.add(c.does);
      await emit({ id: `${id}/${n.choices.indexOf(c)}`, node: n, choice: c, result: "chose", ...said(c.tell), harm: !!c.harm, missed: false, good: !!c.does, misfit: !!c.misfit });
      id = c.to;
    }
    const end = m.nodes[id];
    await before({ id, ...end });
    for (const g of m.goals) if (!reached.has(g.id)) await emit({ id: g.id, result: "left", ...said(g.missed), harm: false, missed: true, quiet: true });
    await emit({ id, node: end, result: "end", text: end.text, end: end.title, harm: false, missed: false });
  },
  jobs: (m) => m.goals.map((g) => g.id),
  undone: (events) => events.filter((e) => e.missed).length,
  misfits: (_, _d, events) => events.filter((e) => e.misfit).map((e) => e.id),
  lean(_, _d, events) { const n = (k) => events.filter((e) => e.choice?.lean === k).length; return { over: n("over"), under: n("under"), blind: n("blind") }; },
  can: canGoWrong,
  pack: (_, d) => [d.path.length, ...d.path],
  unpack: (_, take) => ({ path: Array.from({ length: Math.min(40, take()) }, take) }),
};
