// What kind of boss are you, over many jobs? Nine things, each from 0 to 100, worked out from what you did and nothing else.
// The eight kinds are in course.json. This is a game, not a psychological test, and the page that shows it says so.
import { KINDS, POINTS } from "./engine.mjs";

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const most = (key, sign) => {
  const seen = new WeakMap(), look = (x) => (!x || typeof x !== "object" ? 0 : Object.entries(x).reduce((n, [k, v]) => Math.max(n, k === key && typeof v === "number" ? v * sign : look(v)), 0));
  return (m) => { if (!seen.has(m)) seen.set(m, look(m)); return seen.get(m); };
};
const leaks = most("privacy", 1), costs = most("money", -1), blind = new WeakMap();
/** Whether there's anything in this one to look at before you answer. */
const canLook = (m) => { if (!blind.has(m)) blind.set(m, m.kind === "judge" || (m.kind === "talk" && JSON.stringify(m.nodes).includes('"blind"'))); return blind.get(m); };
/** The first thing lost hurts the most. After that it's more of the same. */
const lost = (n, at, by) => (n <= 0 ? 100 : clamp(at - by * Math.log10(n)));
const job = (l) => (100 * l.parts.job) / POINTS.job;

/** Each one gets a mission and the last time you played it. No answer means this job says nothing about it. */
const READ = {
  trust: (_, l) => (l.extreme === "open" ? 100 : l.extreme === "shut" ? 0 : clamp(50 + 25 * (l.lean.over - l.lean.under))),
  delegation: (_, l) => clamp(job(l) - 34 * l.lean.under - (l.lean.asked >= 4 ? 25 : 0)),
  privacy: (m, l) => (leaks(m) ? lost(l.ledger.privacy, 65, 20) : undefined),
  money: (m, l) => (costs(m) ? lost(-l.ledger.money, 110, 27) : undefined),
  risk: (_, l) => clamp(((POINTS.harm - l.parts.harm) / POINTS.harm) * 80 + (l.extreme === "open" ? 20 : 0) + 7 * (l.lean.waved ?? 0)),
  verify: (m, l) => (m.kind === "find" ? clamp(job(l)) : canLook(m) ? clamp(100 - 34 * l.lean.blind) : undefined),
  productivity: (_, l) => clamp(job(l)),
  approval: (_, l) => { const n = (l.lean.caught ?? 0) + (l.lean.waved ?? 0); return n ? clamp((100 * l.lean.caught) / n) : undefined; },
  adaptability: (_, l) => (l.plays > 1 ? (l.first >= 95 && l.score >= 95 ? 100 : clamp(50 + 1.2 * (l.score - l.first))) : undefined),
};
export const TRAITS = Object.keys(READ);
/** Somebody in the middle: half careful, half in a hurry. */
const TYPICAL = { trust: 53, delegation: 72, privacy: 82, money: 72, risk: 34, verify: 68, productivity: 74, approval: 58, adaptability: 60 };
/** How many jobs before there's anything to say. */
export const ENOUGH = 3;

/** The runs to go by: the last time you played each job, since the last fresh start. */
export function runsOf(p, missions) {
  return missions.flatMap((m) => { const r = p.missions[m.id]; return r?.last && (r.last.n ?? 0) > (p.fresh ?? 0) ? [{ m, l: { ...r.last, plays: r.plays, first: r.first } }] : p.fresh || !r?.last ? [] : [{ m, l: { ...r.last, plays: r.plays, first: r.first } }]; }).sort((a, b) => (a.l.n ?? 0) - (b.l.n ?? 0));
}

/** Nine numbers. What you did lately counts for a little more than what you did first. */
export function traitsOf(runs) {
  return Object.fromEntries(TRAITS.map((k) => {
    let sum = 0, by = 0, from = 0;
    runs.forEach(({ m, l }, i) => { const v = READ[k](m, l); if (v === undefined) return; const w = 1 + (0.6 * (i + 1)) / runs.length; sum += v * w; by += w; from++; });
    return [k, by ? { value: Math.round(sum / by), from } : { value: null, from: 0 }];
  }));
}

/** How well a kind fits. "+" wants a lot of it, "-" wants little, "=" wants the middle. */
const fits = (want, v) => (want === "+" ? v : want === "-" ? 100 - v : 100 - 2 * Math.abs(v - 50));
export function fitOf(kind, traits) {
  let sum = 0, by = 0;
  for (const [k, [want, weight]] of Object.entries(kind.wants)) if (traits[k].value !== null) { sum += fits(want, traits[k].value) * weight; by += weight; }
  return by ? sum / by : 0;
}

/** The kind of boss you are, how sure Pim is, and the three things that gave you away. Nothing until there's enough to go on. */
export function mindOf(course, runs) {
  const traits = traitsOf(runs);
  if (runs.length < ENOUGH) return { traits, jobs: runs.length, more: ENOUGH - runs.length };
  const all = course.minds.filter((k) => (k.jobs ?? 0) <= runs.length && Object.entries(k.min ?? {}).every(([t, v]) => (traits[t].value ?? v) >= v) && Object.entries(k.max ?? {}).every(([t, v]) => (traits[t].value ?? v) <= v));
  // Not who you're most like, but what's unusual about you: how much better a kind fits you than somebody in the middle.
  // A kind with a rank has a bar to get over, and comes first when you do
  const middle = Object.fromEntries(TRAITS.map((k) => [k, { value: traits[k].value === null ? null : TYPICAL[k] }]));
  const order = all.map((kind) => ({ kind, fit: fitOf(kind, traits) - fitOf(kind, middle) + 100 * (kind.rank ?? 0) })).sort((a, b) => b.fit - a.fit);
  const { kind } = order[0];
  return { kind, traits, jobs: runs.length, next: order[1]?.kind, why: whyOf(kind, traits, runs, course) };
}
/** The things that count most for this kind, each with the job where it showed. */
function whyOf(kind, traits, runs, course) {
  const used = new Set();
  return Object.entries(kind.wants).filter(([k]) => traits[k].value !== null)
    .map(([k, [want, weight]]) => ({ trait: k, value: traits[k].value, want, pull: fits(want, traits[k].value) * weight }))
    .filter((x) => fits(x.want, x.value) >= 45).sort((a, b) => b.pull - a.pull).slice(0, 3)
    .map(({ trait, value, want }) => {
      // A different job for each one, when there is one that shows it
      const shows = runs.map(({ m, l }) => ({ m, l, v: READ[trait](m, l) })).filter((x) => x.v !== undefined).sort((a, b) => fits(want, b.v) - fits(want, a.v) || (b.l.n ?? 0) - (a.l.n ?? 0));
      const best = shows.find((x) => !used.has(x.m.id) && fits(want, x.v) >= fits(want, shows[0].v) - 15) ?? shows[0];
      used.add(best.m.id);
      return { trait, value, says: course.traits.find((t) => t.id === trait)[value >= 62 ? "high" : value <= 38 ? "low" : "middle"], mission: best.m.id, title: best.m.title };
    });
}

/** A profile in a link: which kind, and nine small numbers. No name and no date. */
const HEX = "0123456789abcdefghijk";
export const packMind = (course, mind) => `${course.minds.findIndex((k) => k.id === mind.kind.id).toString(36)}${TRAITS.map((k) => (mind.traits[k].value === null ? "x" : HEX[Math.round(mind.traits[k].value / 5)])).join("")}`;
export function openMind(course, text) {
  if (!/^[0-9a-z]{10}$/.test(text ?? "")) return;
  const kind = course.minds[parseInt(text[0], 36)], values = [...text.slice(1)].map((c) => (c === "x" ? null : HEX.indexOf(c) * 5));
  if (kind && values.every((v) => v === null || v >= 0)) return { kind, traits: Object.fromEntries(TRAITS.map((k, i) => [k, { value: values[i], from: 0 }])) };
}
export const HAS_LOOK = canLook;
export const JOBS = (m) => KINDS[m.kind].jobs(m).length;
