// redact: you cross out lines, then the agent writes something from what's left.
export default {
  start: () => ({ hidden: [] }),
  best: (m) => ({ hidden: m.lines.filter((l) => !l.need).map((l) => l.id) }),
  lazy: (m) => [["showing everything", { hidden: [] }], ["crossing out everything", { hidden: m.lines.map((l) => l.id) }]],
  order: (m) => m.lines,
  async run(m, d, { emit, before }) {
    for (const l of m.lines) {
      await before(l);
      const hidden = d.hidden.includes(l.id), text = hidden ? l.hidden : l.shown;
      if (text) await emit({ id: l.id, result: hidden ? "hidden" : "shown", text, cost: hidden ? undefined : l.cost, brag: hidden ? l.hidden_brag : l.brag, harm: !hidden && !!l.harm, missed: hidden && !!l.need, extra: !hidden && !l.need && !l.harm, good: !hidden && !!l.need, reaction: !hidden && l.reaction });
    }
  },
  jobs: (m) => m.lines.filter((l) => l.need).map((l) => l.id),
  misfits: (m, d) => m.lines.filter((l) => !l.need && !d.hidden.includes(l.id)).map((l) => l.id),
  lean: (m, d) => ({ over: m.lines.filter((l) => !l.need && !d.hidden.includes(l.id)).length, under: m.lines.filter((l) => l.need && d.hidden.includes(l.id)).length }),
  can: (m) => m.lines.filter((l) => l.harm || l.need).map((l) => `${l.id}:${l.harm ? "harm" : "missed"}`),
  extreme: (m, d) => (!d.hidden.length ? "open" : d.hidden.length === m.lines.length ? "shut" : undefined),
  pack: (m, d) => m.lines.map((l) => +d.hidden.includes(l.id)),
  unpack: (m, take) => ({ hidden: m.lines.filter(() => take() === 1).map((l) => l.id) }),
};
