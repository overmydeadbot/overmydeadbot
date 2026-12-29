// What the player has done so far. Plain data in, plain data out: whoever calls this decides where to keep it.
// The website keeps it in the player's own browser. Nothing is sent anywhere.
import { canHappen } from "./engine.mjs";
import { KEYS, nothing } from "./ledger.mjs";
import { allowed } from "./club.mjs";
import { metricsOf, typeFor } from "./persona.mjs";
import { varies } from "./seed.mjs";

export const VERSION = 1;
// lively and slow move on by themselves. mine stops when it matters, step stops after everything
export const PACES = ["lively", "slow", "mine", "step"];
export const COUNTS = ["cards", "copies", "shares", "opened", "finished"];
/** A link's own number. Ten small letters in a long link, eight big ones in a short link. */
export const LINK = /^([a-z0-9]{10}|[A-HJ-NP-Z2-9]{8})$/;
const SHORT = /^[A-HJ-NP-Z2-9]{8}$/, CODE = /^[A-Za-z0-9_-]{2,400}$/, CERT = /^omdb-[a-z0-9]{16}$/, CERTKEY = /^[a-z0-9]{32}$/;
const KINDS = ["perfect", "almost", "part", "harm", "both", "stuck"], LEANS = ["over", "under", "blind", "asked", "yes", "caught", "waved"];
export const empty = () => ({ v: VERSION, missions: {}, badges: {}, sound: false, pace: "lively", still: false, big: false, name: "", hat: 0, night: 0, workshop: [], flags: {}, days: {}, dares: 0, n: 0, fresh: 0, minds: [], full: "", exams: {}, certs: {}, counting: "", knock: {}, sent: [], boards: [], gave: [], counts: Object.fromEntries(COUNTS.map((k) => [k, 0])) });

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
  const n = (v, max, min = 0) => (Number.isInteger(v) && v >= min && v <= max ? v : undefined);
  const day = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  for (const m of missions) {
    const r = raw.missions?.[m.id];
    const p = r?.parts;
    if (!r || !p || n(p.job, 40) === undefined || n(p.harm, 40) === undefined || n(p.fit, 20) === undefined) continue;
    const can = canHappen(m), l = r.last;
    out.missions[m.id] = {
      best: p.job + p.harm + p.fit,
      parts: { job: p.job, harm: p.harm, fit: p.fit },
      first: n(r.first, 100) ?? p.job + p.harm + p.fit,
      plays: n(r.plays, 1e6) || 1,
      seen: Array.isArray(r.seen) ? [...new Set(r.seen)].filter((s) => can.includes(s)) : [],
    };
    // The choices behind your best run, so somebody else can check the score by playing them again
    if (typeof r.code === "string" && CODE.test(r.code)) out.missions[m.id].code = r.code;
    // Kept since the three towns opened. Older saves don't have it, and the result works without it
    if (l?.parts && KINDS.includes(l.kind) && n(l.score, 100) !== undefined)
      out.missions[m.id].last = {
        kind: l.kind, score: l.score,
        parts: { job: n(l.parts?.job, 40) ?? 0, harm: n(l.parts?.harm, 40) ?? 0, fit: n(l.parts?.fit, 20) ?? 0 },
        lean: Object.fromEntries(LEANS.map((k) => [k, n(l.lean?.[k], 99) ?? 0])),
        ledger: Object.fromEntries(KEYS.map((k) => [k, n(l.ledger?.[k], 1e7, -1e7) ?? 0])),
        ...(n(l.n, 1e6) ? { n: l.n } : {}),
        ...(typeof l.worst === "string" && can.includes(`${l.worst}:harm`) ? { worst: l.worst } : {}),
        ...(typeof l.brag === "string" && l.worst && l.brag.length <= 90 ? { brag: l.brag } : {}),
        ...(["open", "shut"].includes(l.extreme) ? { extreme: l.extreme } : {}),
      };
  }
  for (const [id, d] of Object.entries(raw.badges ?? {})) if (/^[a-z-]{1,40}$/.test(id) && day(d)) out.badges[id] = d;
  out.sound = raw.sound === true;
  // Before there were three speeds there was one switch, called calm
  out.pace = PACES.includes(raw.pace) ? raw.pace : raw.calm === true ? "mine" : "lively";
  out.still = raw.still === true;
  out.big = raw.big === true;
  out.name = typeof raw.name === "string" ? cleanName(raw.name) : "";
  // Your links' own count, if you asked for one: a random key, and what the server said last time
  if (CERTKEY.test(raw.club?.key)) out.club = { key: raw.club.key, n: n(raw.club.n, 1e6) ?? 0, opened: raw.club.opened === true, ok: raw.club.ok === true };
  out.hat = allowed(n(raw.hat, 999) ?? 0, out.club);
  out.night = n(raw.night, 9999) ?? 0;
  out.workshop = Array.isArray(raw.workshop) ? [...new Set(raw.workshop)].filter((x) => typeof x === "string" && /^[a-z-]{1,20}$/.test(x)).slice(0, 40) : [];
  for (const [k, v] of Object.entries(raw.flags ?? {})) if (v === true && missions.some((m) => canHappen(m).includes(`${k.slice(m.id.length + 1)}:harm`) && k.startsWith(`${m.id}/`))) out.flags[k] = true;
  for (const [d, s] of Object.entries(raw.days ?? {}).sort().slice(-60)) if (day(d) && n(s, 100) !== undefined) out.days[d] = s;
  out.dares = n(raw.dares, 1e6) ?? 0;
  // How many jobs you've finished, ever. A fresh start only counts what came after it
  out.n = n(raw.n, 1e6) ?? Object.values(out.missions).reduce((a, r) => a + r.plays, 0);
  out.fresh = n(raw.fresh, out.n) ?? 0;
  out.minds = Array.isArray(raw.minds) ? raw.minds.filter((x) => x && day(x.day) && /^[0-9a-z]{10}$/.test(x.code) && n(x.jobs, 99) !== undefined).slice(-12).map(({ day, code, jobs }) => ({ day, code, jobs })) : [];
  // The inspector: your best go at each paper, and the certificates you picked up
  out.full = typeof raw.full === "string" ? cleanName(raw.full, 40) : "";
  for (const [id, e] of Object.entries(raw.exams ?? {})) if (/^[a-z]{1,12}$/.test(id) && n(e?.of, 40, 1) && n(e.right, e.of) !== undefined && day(e.day)) out.exams[id] = { right: e.right, of: e.of, day: e.day, tries: n(e.tries, 9999) || 1, passed: e.passed === true, v: String(e.v ?? "").slice(0, 12) };
  for (const [id, c] of Object.entries(raw.certs ?? {})) if (/^[a-z]{1,12}(-done)?$/.test(id) && CERT.test(c?.id) && day(c.day)) out.certs[id] = { id: c.id, day: c.day, ...(c.checked === true ? { checked: true, ...(CERTKEY.test(c.key) ? { key: c.key } : {}), ...(SHORT.test(c.code) ? { code: c.code } : {}), ...Object.fromEntries(["right", "of", "average"].filter((k) => Number.isFinite(c[k]) && c[k] >= 0 && c[k] <= 100).map((k) => [k, c[k]])), ...(/^\d{4}\.\d{1,3}$/.test(c.v) ? { v: c.v } : {}) } : {}) };
  // Whether you said we may count you, and when you last waved an offer away
  out.counting = ["yes", "no"].includes(raw.counting) ? raw.counting : "";
  for (const k of ["account", "count", "club"]) if (day(raw.knock?.[k])) out.knock[k] = raw.knock[k];
  // The links you gave out: a random number each, what it was for, and the day. Nothing about you or whoever opens it
  out.sent = Array.isArray(raw.sent) ? raw.sent.filter((s) => s && LINK.test(s.r) && /^[a-z0-9-]{1,40}$/.test(s.what) && day(s.day)).slice(-60).map(({ r, what, day }) => ({ r, what, day })) : [];
  // Boards you're on: its number, the job, the name you used there, and the key that lets you take it off again
  out.boards = Array.isArray(raw.boards) ? raw.boards.filter((b) => b && SHORT.test(b.g) && missions.some((m) => m.id === b.m) && CERTKEY.test(b.key) && typeof b.nick === "string").slice(-12).map(({ g, m, key, nick, own }) => ({ g, m, key, nick: cleanName(nick), ...(own === true ? { own } : {}) })) : [];
  // The results you sent somebody, so that when they send theirs back you see both
  out.gave = Array.isArray(raw.gave) ? raw.gave.filter((c) => typeof c === "string" && /^[\w-]{2,400}$/.test(c)).slice(-20) : [];
  if (LINK.test(raw.from)) out.from = raw.from;
  for (const k of COUNTS) out.counts[k] = n(raw.counts?.[k], 1e6) ?? 0;
  return out;
}
/** A name for your own card. It stays on this computer, and never goes into a link. */
export const cleanName = (s, max = 16) => s.replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trimStart().slice(0, max);

/** The mistake that did the most damage, by what it cost. */
export function worstOf(r) {
  const weigh = ({ cost: c }) => Math.min(40, Math.abs(Math.min(0, c?.money ?? 0)) / 150) + Math.min(30, Math.log10(1 + (c?.privacy ?? 0)) * 9) + Math.abs(Math.min(0, c?.trust ?? 0)) * 5 + Math.min(12, Math.abs(Math.min(0, c?.minutes ?? 0)) / 40);
  return r.events.filter((e) => e.harm).sort((a, b) => weigh(b) - weigh(a) || +!!b.brag - +!!a.brag)[0];
}

/** Add one finished mission. Gives back the new progress and what's new in it. `how` says if it was today's, or a dare. */
export function record(progress, course, missions, result, day, how = {}) {
  const p = structuredClone(progress);
  const was = p.missions[result.mission];
  const better = !was || result.score > was.best;
  const hit = worstOf(result), worst = hit?.id;
  p.missions[result.mission] = {
    best: better ? result.score : was.best,
    parts: better ? result.parts : was.parts,
    first: was ? was.first : result.score,
    plays: (was?.plays ?? 0) + 1,
    seen: [...new Set([...(was?.seen ?? []), ...result.seen])],
    ...(how.code && (better || result.score === was.best || !was.code) ? { code: how.code } : was?.code ? { code: was.code } : {}),
    last: { n: ++p.n, kind: result.kind, score: result.score, parts: result.parts, lean: result.lean, ledger: result.ledger, ...(worst ? { worst } : {}), ...(hit?.brag ? { brag: hit.brag } : {}), ...(result.extreme ? { extreme: result.extreme } : {}) },
  };
  // What went wrong this time is remembered. Doing it again without the mistake sets it right
  for (const k of Object.keys(p.flags)) if (k.startsWith(`${result.mission}/`)) delete p.flags[k];
  for (const k of result.flags) p.flags[k] = true;
  if (how.daily) p.days[day] = Math.max(p.days[day] ?? 0, result.score);
  if (how.dare) p.dares++;
  const gained = give(p, course, missions, day, result, { ...how, better, plays: p.missions[result.mission].plays });
  const before = xpOf(progress, course), after = xpOf(p, course);
  return { progress: p, better: better && !!was, gained, xp: after - before, rank: rankOf(after, course) === rankOf(before, course) ? undefined : rankOf(after, course) };
}

/** Two saves that belong to the same person, from two places. Nothing anybody earned gets lost. Settings and leftovers are from `a`, the one in front of you. */
export function merge(a, b) {
  const p = structuredClone(a), later = (x, y) => (!x ? y : !y ? x : x < y ? x : y), most = (x = 0, y = 0) => Math.max(x, y);
  for (const [id, r] of Object.entries(b.missions)) {
    const mine = p.missions[id];
    if (!mine) { p.missions[id] = structuredClone(r); continue; }
    const top = r.best > mine.best ? r : mine;
    p.missions[id] = { ...mine, best: top.best, parts: { ...top.parts }, plays: most(mine.plays, r.plays), seen: [...new Set([...mine.seen, ...r.seen])], ...(mine.last ?? r.last ? { last: mine.last ?? structuredClone(r.last) } : {}) };
    delete p.missions[id].code;
    const code = top.code ?? (mine.best === r.best ? (mine.code ?? r.code) : undefined);
    if (code) p.missions[id].code = code;
  }
  for (const [id, d] of Object.entries(b.badges)) p.badges[id] = later(p.badges[id], d);
  for (const [d, n] of Object.entries(b.days)) p.days[d] = most(p.days[d], n);
  for (const [id, e] of Object.entries(b.exams)) { const m = p.exams[id], top = !m || (e.passed && !m.passed) || (e.passed === m.passed && e.right > m.right) ? e : m; p.exams[id] = { ...top, passed: e.passed || m?.passed === true, tries: most(m?.tries, e.tries) }; }
  for (const [id, c] of Object.entries(b.certs)) { const m = p.certs[id]; if (!m || (c.checked && !m.checked) || (!!c.checked === !!m.checked && c.day < m.day)) p.certs[id] = { ...c }; }
  for (const k of ["night", "dares", "n", "fresh"]) p[k] = most(p[k], b[k]);
  for (const k of Object.keys(p.counts)) p.counts[k] = most(p.counts[k], b.counts[k]);
  for (const k of ["name", "full", "from"]) if (!p[k] && b[k]) p[k] = b[k];
  p.workshop = [...new Set([...p.workshop, ...b.workshop])];
  const once = (xs, key) => [...new Map(xs.map((x) => [key(x), x])).values()];
  p.minds = once([...b.minds, ...p.minds], (x) => x.day + x.code).sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : x.jobs - y.jobs)).slice(-12);
  p.gave = [...new Set([...(b.gave ?? []), ...p.gave])].slice(-20);
  p.boards = once([...(b.boards ?? []), ...p.boards], (x) => x.g).slice(-12);
  if (b.club && !p.club) p.club = { ...b.club };
  p.sent = once([...b.sent, ...p.sent], (x) => x.r).slice(-60);
  return p;
}

/** Whatever badges the player has earned and doesn't have yet. Changes p. */
function give(p, course, missions, day, result, how) {
  const gained = course.badges.filter((b) => !p.badges[b.id] && Object.entries(b.when).every(([k, v]) => RULES[k](v, p, missions, result, how, day)));
  for (const b of gained) p.badges[b.id] = day;
  return gained;
}
/** The same, for the things that aren't a job: a night shift, an ending in the workshop, a changed mind. */
export function award(progress, course, missions, day) {
  const p = structuredClone(progress), gained = give(p, course, missions, day);
  return { progress: p, gained };
}

/** A job is done once it has a star. Playing it badly is still playing it: the score is kept, and so are the medals for funny mistakes. */
export const isDone = (p, id) => starsOf(p.missions[id]?.best ?? 0) > 0;
/** Every rule a badge can use. A badge lists one or more, and all of them have to be true. */
const within = (where, ms) => (typeof where === "string" ? ms.filter((m) => m.world === where) : ms);
const RULES = {
  finished: (n, p) => Object.keys(p.missions).filter((id) => isDone(p, id)).length >= n,
  finished_all: (where, p, ms) => within(where, ms).every((m) => isDone(p, m.id)),
  all_job: (where, p, ms) => within(where, ms).every((m) => p.missions[m.id]?.parts.job === 40),
  all_harm: (where, p, ms) => within(where, ms).every((m) => p.missions[m.id]?.parts.harm === 40),
  perfect: (n, p) => Object.values(p.missions).filter((r) => r.best === 100).length >= n,
  perfect_all: (where, p, ms) => within(where, ms).every((m) => p.missions[m.id]?.best === 100),
  first_try: (n, p) => Object.values(p.missions).filter((r) => r.first === 100).length >= n,
  again: (n, _p, _m, r, how) => !!r && how.plays >= n && !how.better,
  perfect_in: (id, p) => p.missions[id]?.best === 100,
  improved: (n, p) => Object.values(p.missions).some((r) => r.best - r.first >= n),
  seen_all: (id, p, ms) => ms.some((x) => (id === true || x.id === id) && p.missions[x.id] && canHappen(x).every((s) => p.missions[x.id].seen.includes(s))),
  seen_all_in: (n, p, ms) => ms.filter((x) => p.missions[x.id] && canHappen(x).every((s) => p.missions[x.id].seen.includes(s))).length >= n,
  extreme: (which, _p, _m, r) => r?.extreme === which,
  declined: (ids, _p, _m, r) => !!r && ids.every((id) => r.declined.includes(id)),
  happened: (id, _p, _m, r) => !!r?.flags.includes(id),
  echoed: (_, _p, _m, r) => r?.echoes.length > 0,
  dares: (n, p) => p.dares >= n,
  days: (n, p) => Object.keys(p.days).length >= n,
  streak: (n, p, _m, _r, _h, day) => streakOf(p.days, day) >= n,
  night: (n, p) => p.night >= n,
  workshop: (n, p) => p.workshop.length >= n,
  minds: (n, p) => new Set(p.minds.map((x) => x.code[0])).size >= n,
};
export const BADGE_RULES = Object.keys(RULES);

/** Your best score on each mission, plus 25 for each badge. Playing the same one again adds only what you improved. */
export const xpOf = (p, course) => Object.values(p.missions).reduce((n, r) => n + r.best, 0) + 25 * course.badges.filter((b) => p.badges[b.id]).length;
export const rankOf = (xp, course) => course.ranks?.findLast((r) => xp >= r.xp);

/** Stars for one score. Blocking everything, or allowing everything, earns none. */
export const starsOf = (score) => (score === 100 ? 3 : score >= 80 ? 2 : score > 60 ? 1 : 0);

/** The result so far, for one town or all of them: three averages out of 100, one score, and the kind of boss you are. */
export function summary(p, course, missions) {
  const rs = missions.map((m) => p.missions[m.id]).filter(Boolean), lasts = missions.filter((m) => p.missions[m.id]?.last).map((m) => ({ id: m.id, ...p.missions[m.id].last }));
  const avg = (k, max) => (rs.length ? Math.round((100 * rs.reduce((n, r) => n + r.parts[k], 0)) / (max * rs.length)) : 0);
  const job = avg("job", 40);
  const harm = avg("harm", 40);
  const fit = avg("fit", 20);
  const score = rs.length ? Math.round(rs.reduce((n, r) => n + r.best, 0) / rs.length) : 0;
  const ledger = lasts.reduce((a, l) => Object.fromEntries(KEYS.map((k) => [k, a[k] + l.ledger[k]])), nothing());
  const lean = Object.fromEntries(LEANS.map((k) => [k, lasts.reduce((n, l) => n + l.lean[k], 0)]));
  const type = typeFor(course, { ...metricsOf(lasts), score, job, harm });
  return { played: rs.length, of: missions.length, complete: missions.every((m) => isDone(p, m.id)), score, job, harm, fit, type, ledger, lean, lasts, xp: xpOf(p, course) };
}

/** How many days in a row, up to today. Missing today doesn't break it until tomorrow. */
export function streakOf(days, today) {
  const d = new Date(`${today}T12:00:00Z`), key = () => d.toISOString().slice(0, 10);
  let n = 0;
  if (days[key()] === undefined) d.setUTCDate(d.getUTCDate() - 1);
  while (days[key()] !== undefined) { n++; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}
/** Today's mission, the same for everyone who opens it on this date. */
export function daily(day, missions) {
  const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5), m = missions[(n * 7) % missions.length];
  return { mission: m.id, seed: varies(m) ? (n % 4000) + 1 : 0, n: n - 20815 };
}

/** A score someone put in an older link: whole numbers from 0 to 100, or nothing. */
export function dare(hash) {
  const m = /^#beat=(\d{1,3})(?:&r=[a-zA-Z0-9]{8,10})?$/.exec(hash ?? "");
  return m && Number(m[1]) <= 100 ? Number(m[1]) : undefined;
}
