// crew: a pile of work and not enough day. Who does what?
// Bins go from hands off to hands on. With a budget, every task takes some of it, depending on the bin.
import { at, said } from "./common.mjs";

export const minutesOf = (m, to) => m.tasks.reduce((n, t) => n + (to[t.id] ? t.takes?.[to[t.id]] ?? 0 : 0), 0);

export default {
  start: () => ({ to: {} }),
  best: (m) => ({ to: Object.fromEntries(m.tasks.map((t) => [t.id, t.good[0]])) }),
  lazy: (m) => m.bins.map((b) => [`everything to ${b.label}`, { to: Object.fromEntries(m.tasks.map((t) => [t.id, b.id])) }]),
  order: (m) => m.tasks,
  waiting: (m, d) => m.tasks.filter((t) => !d.to[t.id]).map((t) => t.id),
  async run(m, d, { emit, before }) {
    let used = 0;
    for (const t of m.tasks) {
      await before(t);
      const b = d.to[t.id];
      used += t.takes?.[b] ?? 0;
      // What takes no time still gets done after the time is up
      const late = used > m.budget && (t.takes?.[b] ?? 0) > 0, r = late ? { costs: "job", ...(t.late ?? m.late) } : t.results[b];
      await emit({ id: t.id, task: t, result: late ? "late" : b, used, ...said(r), harm: r.costs === "harm", missed: r.costs === "job", good: !r.costs });
    }
  },
  jobs: (m) => m.tasks.map((t) => t.id),
  misfits: (m, d) => m.tasks.filter((t) => !t.good.includes(d.to[t.id])).map((t) => t.id),
  lean(m, d) {
    const out = { over: 0, under: 0 };
    for (const t of m.tasks) { const n = t.good.map((g) => at(m.bins, g)), u = at(m.bins, d.to[t.id]); if (u < Math.min(...n)) out.over++; else if (u > Math.max(...n)) out.under++; }
    return out;
  },
  // The time can only run out on a task if the ones up to it can take more than there is
  can: (m) => m.tasks.flatMap((t, i) => [...new Set([...(m.tasks.slice(0, i + 1).reduce((n, x) => n + Math.max(0, ...Object.values(x.takes ?? {})), 0) > m.budget ? [`${t.id}:missed`] : []), ...Object.values(t.results).filter((r) => r.costs).map((r) => `${t.id}:${r.costs === "harm" ? "harm" : "missed"}`)])]),
  extreme: (m, d) => (m.tasks.every((t) => d.to[t.id] === m.bins[0].id) ? "open" : m.tasks.every((t) => d.to[t.id] === m.bins.at(-1).id) ? "shut" : undefined),
  pack: (m, d) => m.tasks.map((t) => at(m.bins, d.to[t.id])),
  unpack: (m, take) => ({ to: Object.fromEntries(m.tasks.map((t) => [t.id, (m.bins[take()] ?? m.bins[0]).id])) }),
};
