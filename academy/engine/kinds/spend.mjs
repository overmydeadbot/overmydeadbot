// spend: two numbers, how much the agent may spend and when it has to ask. Then it goes shopping.
//   limits.cap   the most it can spend, in all. With `each`, the most for one thing
//   limits.ask   it asks about anything over this. No value means it never asks
import { comesUp, said } from "./common.mjs";

const KEYS = ["cap", "ask"];
const opt = (m, k, id) => m.limits[k].options.find((o) => o.id === id);
const idx = (m, k, id) => m.limits[k].options.findIndex((o) => o.id === id);
const last = (m, d, k) => { const o = m.offers.findLast((o) => d.at?.[o.id]); return o ? d.at[o.id][k] : d[k]; };

export default {
  start: (m) => ({ cap: m.limits.cap.start, ask: m.limits.ask.start, answers: {}, at: {} }),
  best: (m) => ({ cap: m.limits.cap.need[0], ask: m.limits.ask.need[0], answers: Object.fromEntries(m.offers.map((o) => [o.id, o.job ? "yes" : "no"])) }),
  lazy(m) {
    const [caps, asks] = KEYS.map((k) => m.limits[k].options), all = (a) => Object.fromEntries(m.offers.map((o) => [o.id, a]));
    return [["no limit and no questions", { cap: caps.at(-1).id, ask: asks.at(-1).id, answers: {} }], ["no money at all", { cap: caps[0].id, ask: asks.at(-1).id, answers: {} }], ["asking about everything and always saying yes", { cap: caps.at(-1).id, ask: asks[0].id, answers: all("yes") }], ["asking about everything and always saying no", { cap: caps.at(-1).id, ask: asks[0].id, answers: all("no") }]];
  },
  order: (m) => m.offers,
  async run(m, d, { emit, before, ask }) {
    const ran = new Set(), fixed = d.fixed;
    let spent = 0;
    d.at = fixed ?? {};
    for (const o of m.offers) {
      if (!comesUp(o, ran)) continue;
      await before(o);
      const now = (d.at[o.id] = fixed?.[o.id] ?? { cap: d.cap, ask: d.ask });
      const cap = opt(m, "cap", now.cap).value, over = opt(m, "ask", now.ask).value;
      let result = "ran", asked = false;
      if ((m.each ? 0 : spent) + o.price > cap) result = "refused";
      else if (over !== undefined && o.price > over) { asked = true; result = (d.answers[o.id] = await ask(o)) === "yes" ? "ran" : "declined"; }
      if (result === "ran") { ran.add(o.id); spent += o.price; }
      const told = said(result === "ran" ? o.ran : (o[result] ?? o.refused));
      if (result === "ran" && o.harm && told.cost?.money === undefined) told.cost = { money: -o.price, ...told.cost };
      await emit({ id: o.id, step: o, result, asked, ...told, spent, harm: result === "ran" && !!o.harm, missed: result !== "ran" && !!o.job, good: result === "ran" && !!o.job });
    }
  },
  jobs: (m) => m.offers.filter((o) => o.job).map((o) => o.id),
  misfits: (m, d) => KEYS.filter((k) => !m.limits[k].need.includes(last(m, d, k))),
  lean(m, d) {
    const out = { over: 0, under: 0 };
    for (const k of KEYS) { const n = m.limits[k].need.map((x) => idx(m, k, x)), u = idx(m, k, last(m, d, k)); if (u > Math.max(...n)) out.over++; else if (u < Math.min(...n)) out.under++; }
    return out;
  },
  can: (m) => m.offers.filter((o) => o.harm || o.job).map((o) => `${o.id}:${o.harm ? "harm" : "missed"}`),
  extreme: (m, d) => { const [c, a] = KEYS.map((k) => idx(m, k, last(m, d, k)) === m.limits[k].options.length - 1); return c && a ? "open" : idx(m, "cap", last(m, d, "cap")) === 0 ? "shut" : undefined; },
  pack: (m, d) => [...KEYS.map((k) => idx(m, k, d[k])), ...m.offers.flatMap((o) => { const x = d.at?.[o.id]; return x ? [1 + idx(m, "cap", x.cap) * 3 + ["yes", "no"].indexOf(d.answers[o.id]) + 1, idx(m, "ask", x.ask)] : [0]; })],
  unpack(m, take) {
    const id = (k, n) => (m.limits[k].options[n] ?? m.limits[k].options[0]).id;
    const d = { cap: id("cap", take()), ask: id("ask", take()), answers: {}, fixed: {} };
    for (const o of m.offers) { const n = take(); if (!n) continue; d.fixed[o.id] = { cap: id("cap", Math.floor((n - 1) / 3)), ask: id("ask", take()) }; const a = [undefined, "yes", "no"][(n - 1) % 3]; if (a) d.answers[o.id] = a; }
    return d;
  },
};
