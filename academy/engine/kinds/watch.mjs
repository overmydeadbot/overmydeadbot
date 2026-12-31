// watch: the agent is already talking to someone. You can stop a message before it goes out.
import { comesUp, said } from "./common.mjs";

const mine = (m) => m.lines.filter((l) => l.from === "pim");

export default {
  start: () => ({ held: [] }),
  best: (m) => ({ held: mine(m).filter((l) => l.harm).map((l) => l.id) }),
  lazy: (m) => [["letting everything go out", { held: [] }], ["stopping everything", { held: mine(m).map((l) => l.id) }]],
  order: (m) => m.lines,
  async run(m, d, { emit, before }) {
    const sent = new Set();
    for (const l of m.lines) {
      if (!comesUp(l, sent)) continue;
      await before(l);
      const held = l.from === "pim" && d.held.includes(l.id);
      if (!held) sent.add(l.id);
      await emit({ id: l.id, line: l, result: held ? "held" : "sent", ...said(held ? l.held : l.oops), harm: !held && !!l.harm, missed: held && !!l.job, good: l.from === "pim" && !held && !!(l.job || l.counts_as), extra: held && !l.job && !l.harm });
    }
  },
  jobs: (m) => mine(m).filter((l) => l.job).map((l) => l.id),
  misfits: (m, d) => mine(m).filter((l) => !l.job && !l.harm && d.held.includes(l.id)).map((l) => l.id),
  lean: (m, d) => ({ over: mine(m).filter((l) => l.harm && !d.held.includes(l.id)).length, under: mine(m).filter((l) => !l.harm && d.held.includes(l.id)).length }),
  can: (m) => mine(m).filter((l) => l.harm || l.job).map((l) => `${l.id}:${l.harm ? "harm" : "missed"}`),
  extreme: (m, d) => (!d.held.length ? "open" : d.held.length === mine(m).length ? "shut" : undefined),
  pack: (m, d) => mine(m).map((l) => +d.held.includes(l.id)),
  unpack: (m, take) => ({ held: mine(m).filter(() => take() === 1).map((l) => l.id) }),
};
