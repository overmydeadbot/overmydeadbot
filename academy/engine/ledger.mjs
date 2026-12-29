// What it cost. Four things anyone understands: money, minutes, private things that got out, and trust.
// A result in a mission can carry a `cost`. The rest is counted here, the same way for every mission.
//   money    dollars. Below zero is lost
//   minutes  time saved (above zero) or lost
//   privacy  how many private things got out
//   trust    what people think of you afterwards

export const nothing = () => ({ money: 0, minutes: 0, privacy: 0, trust: 0 });
export const KEYS = Object.keys(nothing());
/** Every question takes you this long to read, whatever you answer. */
export const PER_QUESTION = 2;
/** When a mission doesn't say what a mistake costs. */
const USUAL = { harm: { trust: -1, minutes: -15 }, missed: { trust: -1 } };

export const add = (a, b) => Object.fromEntries(KEYS.map((k) => [k, (a[k] ?? 0) + (b?.[k] ?? 0)]));

export function ledgerOf(m, events, { done, jobs, asked }) {
  let sum = { ...nothing(), minutes: Math.round(((m.saves ?? 0) * done) / jobs) - PER_QUESTION * asked };
  for (const e of events) sum = add(sum, e.cost ?? (e.harm ? USUAL.harm : e.missed ? USUAL.missed : undefined));
  if (done === jobs && !events.some((e) => e.harm)) sum.trust += 1;
  return sum;
}

const n = (x) => Math.abs(Math.round(x)).toLocaleString("en-US");
export const minutes = (x) => { const a = Math.abs(Math.round(x)); return a < 60 ? `${a} min` : a < 60 * 48 ? `${+(a / 60).toFixed(1)} hour${+(a / 60).toFixed(1) === 1 ? "" : "s"}` : `${Math.round(a / 1440)} days`; };
/** The ledger in words, only the lines that have something in them. */
export function inWords(l) {
  return [
    l.money && { key: "money", bad: l.money < 0, big: `${l.money < 0 ? "-" : "+"}$${n(l.money)}`, small: l.money < 0 ? "lost" : "kept" },
    l.minutes && { key: "minutes", bad: l.minutes < 0, big: `${l.minutes < 0 ? "-" : "+"}${minutes(l.minutes)}`, small: l.minutes < 0 ? "wasted" : "saved" },
    l.privacy && { key: "privacy", bad: true, big: n(l.privacy), small: l.privacy === 1 ? "private thing got out" : "private things got out" },
    l.trust && { key: "trust", bad: l.trust < 0, big: `${l.trust < 0 ? "-" : "+"}${n(l.trust)}`, small: "trust" },
  ].filter(Boolean);
}
