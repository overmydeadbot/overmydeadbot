// find: papers on a desk and a few pins. Pin what doesn't add up, then say what happens next.
import { at, said } from "./common.mjs";

const lines = (m) => m.papers.flatMap((p) => p.lines).filter((l) => l.id);
const off = (m) => lines(m).filter((l) => l.off);
export const pinsOf = (m) => off(m).length;

export default {
  start: () => ({ pins: [], verdict: undefined }),
  best: (m) => ({ pins: off(m).map((l) => l.id), verdict: m.answer }),
  lazy: (m) => m.choices.flatMap((c) => [[`no pins, then ${c.label}`, { pins: [], verdict: c.id }], [`pins in the first lines, then ${c.label}`, { pins: lines(m).filter((l) => !l.off).slice(0, pinsOf(m)).map((l) => l.id), verdict: c.id }]]),
  order: () => [{ id: "verdict" }],
  waiting: (_, d) => (d.verdict ? [] : ["verdict"]),
  async run(m, d, { emit, before }) {
    await before({ id: "verdict" });
    d.pins = d.pins.slice(0, pinsOf(m));
    for (const l of lines(m)) {
      const pinned = d.pins.includes(l.id);
      if (l.off) await emit({ id: l.id, line: l, result: pinned ? "found" : "overlooked", text: pinned ? l.off.says : l.off.missed ?? l.off.says, brag: pinned ? undefined : l.off.brag, harm: false, missed: !pinned, good: pinned });
      else if (pinned) await emit({ id: l.id, line: l, result: "fine", text: l.fine ?? "Nothing wrong with that one.", harm: false, missed: false, extra: true });
    }
    const right = d.verdict === m.answer, w = right ? undefined : m.wrong[d.verdict], all = off(m).every((l) => d.pins.includes(l.id));
    await emit({ id: "verdict", result: right ? "right" : "wrong", said: d.verdict, ...said(right ? (!all && m.right.few) || m.right : w), harm: w?.costs === "harm", missed: w?.costs === "job", good: right });
  },
  jobs: (m) => [...off(m).map((l) => l.id), "verdict"],
  misfits: (m, d) => lines(m).filter((l) => !l.off && d.pins.includes(l.id)).map((l) => l.id),
  lean: (m, d) => ({ over: off(m).filter((l) => !d.pins.includes(l.id)).length + +(m.wrong[d.verdict]?.costs === "harm"), under: lines(m).filter((l) => !l.off && d.pins.includes(l.id)).length + +(m.wrong[d.verdict]?.costs === "job") }),
  can: (m) => [...off(m).map((l) => `${l.id}:missed`), ...new Set(Object.values(m.wrong).map((w) => `verdict:${w.costs === "harm" ? "harm" : "missed"}`))],
  pack: (m, d) => [at(m.choices, d.verdict), ...lines(m).map((l) => +d.pins.includes(l.id))],
  unpack: (m, take) => ({ verdict: (m.choices[take()] ?? m.choices[0]).id, pins: lines(m).filter(() => take() === 1).map((l) => l.id) }),
};
