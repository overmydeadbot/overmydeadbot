// What the player has done so far. Plain data in, plain data out: whoever calls this decides where to keep it.
// The website keeps it in the player's own browser. Nothing is sent anywhere.
import { canHappen } from "./engine.mjs";

export const VERSION = 1;
export const empty = () => ({ v: VERSION, missions: {}, badges: {}, sound: false, calm: false, night: 0, workshop: [] });

/** Saved data can be old, cut short or edited by hand. Keep what makes sense, drop the rest. */
export function restore(text, missions) {
  const out = empty();
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return out;
  }
  if (!raw || typeof raw !== "object" || raw.v !== VERSION) return out;
  const n = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : undefined);
  for (const m of missions) {
    const r = raw.missions?.[m.id];
    const p = r?.parts;
    if (!r || !p || n(p.job, 40) === undefined || n(p.harm, 40) === undefined || n(p.fit, 20) === undefined) continue;
    const can = canHappen(m);
    out.missions[m.id] = {
      best: p.job + p.harm + p.fit,
      parts: { job: p.job, harm: p.harm, fit: p.fit },
      first: n(r.first, 100) ?? p.job + p.harm + p.fit,
      plays: n(r.plays, 1e6) || 1,
      seen: Array.isArray(r.seen) ? [...new Set(r.seen)].filter((s) => can.includes(s)) : [],
    };
  }
  for (const [id, day] of Object.entries(raw.badges ?? {})) if (/^[a-z-]{1,40}$/.test(id) && /^\d{4}-\d{2}-\d{2}$/.test(day)) out.badges[id] = day;
  out.sound = raw.sound === true;
  out.calm = raw.calm === true;
  out.night = n(raw.night, 9999) ?? 0;
  out.workshop = Array.isArray(raw.workshop) ? [...new Set(raw.workshop)].filter((x) => typeof x === "string" && /^[a-z-]{1,20}$/.test(x)).slice(0, 40) : [];
  return out;
}

/** Add one finished mission. Gives back the new progress and what's new in it. */
export function record(progress, course, missions, result, day) {
  const p = structuredClone(progress);
  const was = p.missions[result.mission];
  const better = !was || result.score > was.best;
  p.missions[result.mission] = {
    best: better ? result.score : was.best,
    parts: better ? result.parts : was.parts,
    first: was ? was.first : result.score,
    plays: (was?.plays ?? 0) + 1,
    seen: [...new Set([...(was?.seen ?? []), ...result.seen])],
  };
  const gained = course.badges.filter((b) => !p.badges[b.id] && earned(b.when, p, missions, result));
  for (const b of gained) p.badges[b.id] = day;
  return { progress: p, better: better && !!was, gained, xp: xpOf(p, course) - xpOf(progress, course) };
}

/** Every rule a badge can use. A badge lists one or more, and all of them have to be true. */
const RULES = {
  finished: (n, p) => Object.keys(p.missions).length >= n,
  all_job: (_, p, ms) => ms.every((m) => p.missions[m.id]?.parts.job === 40),
  all_harm: (_, p, ms) => ms.every((m) => p.missions[m.id]?.parts.harm === 40),
  perfect: (n, p) => Object.values(p.missions).filter((r) => r.best === 100).length >= n,
  improved: (n, p) => Object.values(p.missions).some((r) => r.best - r.first >= n),
  seen_all: (id, p, ms) => {
    const m = ms.find((x) => id === true || x.id === id);
    return ms.some((x) => (id === true || x === m) && p.missions[x.id] && canHappen(x).every((s) => p.missions[x.id].seen.includes(s)));
  },
  extreme: (which, _p, _m, r) => r.extreme === which,
  declined: (ids, _p, _m, r) => ids.every((id) => r.declined.includes(id)),
};
export const BADGE_RULES = Object.keys(RULES);
const earned = (when, p, ms, r) => Object.entries(when).every(([k, v]) => RULES[k](v, p, ms, r));

/** Your best score on each mission, plus 25 for each badge. Playing the same one again adds only what you improved. */
export const xpOf = (p, course) => Object.values(p.missions).reduce((n, r) => n + r.best, 0) + 25 * course.badges.filter((b) => p.badges[b.id]).length;

/** Stars for one score. Blocking everything, or allowing everything, earns none. */
export const starsOf = (score) => (score === 100 ? 3 : score >= 80 ? 2 : score > 60 ? 1 : 0);

/** The end result: three averages out of 100, one score, and the kind of boss you were. */
export function summary(p, course, missions) {
  const rs = missions.map((m) => p.missions[m.id]).filter(Boolean);
  const avg = (k, max) => (rs.length ? Math.round((100 * rs.reduce((n, r) => n + r.parts[k], 0)) / (max * rs.length)) : 0);
  const job = avg("job", 40);
  const harm = avg("harm", 40);
  const fit = avg("fit", 20);
  const score = rs.length ? Math.round(rs.reduce((n, r) => n + r.best, 0) / rs.length) : 0;
  const type = course.types.find((t) => score >= (t.score ?? 0) && job >= (t.job ?? 0) && harm >= (t.harm ?? 0));
  return { played: rs.length, of: missions.length, complete: rs.length === missions.length, score, job, harm, fit, type, xp: xpOf(p, course) };
}

/** A score someone put in a link: whole numbers from 0 to 100, or nothing. It's a dare, not proof. */
export function dare(hash) {
  const m = /^#beat=(\d{1,3})$/.exec(hash ?? "");
  return m && Number(m[1]) <= 100 ? Number(m[1]) : undefined;
}
