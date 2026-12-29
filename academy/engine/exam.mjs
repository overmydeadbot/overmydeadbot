// The inspector. Papers are drawn from a pile of questions, a fair share from each skill, with the answers shuffled.
// The website uses this with the questions everyone can read. The server uses the same file with ones nobody has seen.
import { isDone } from "./progress.mjs";
import { shuffled } from "./seed.mjs";

export const paperOf = (course, id) => course.papers.find((p) => p.id === id);
/** Every skill a certificate can name. The last paper covers all of them. */
export const skillsOf = (course, id) => { const p = paperOf(course, id); return p.skills ?? Object.assign({}, ...(p.needs ?? []).map((n) => skillsOf(course, n))); };

/** Pick the questions for one go: [{ id, order }], where order is how the choices are shuffled. */
export function draw(course, id, questions, rnd = Math.random) {
  const p = paperOf(course, id), pile = shuffled(questions.filter((q) => q.track === id), rnd), rows = shuffled([...new Set(pile.map((q) => q.skill))].map((k) => pile.filter((q) => q.skill === k)), rnd), out = [];
  for (let i = 0; out.length < p.draw && rows.some((r) => r[i]); i++) for (const r of rows) if (r[i] && out.length < p.draw) out.push(r[i]);
  return shuffled(out, rnd).map((q) => ({ id: q.id, order: shuffled(q.choices.map((_, n) => n), rnd) }));
}
/** What the player gets to see. No answers in it. */
export const shown = (q, order) => ({ picture: q.picture, scene: q.scene, ask: q.ask, lines: q.lines, choices: order.map((n) => q.choices[n].text) });

/** How it went. `answers` is the place of the choice that was picked, for each question. No answer is a wrong answer. */
export function mark(course, id, paper, answers, questions) {
  const p = paperOf(course, id), missed = [];
  paper.forEach(({ id: qid, order }, i) => { const q = questions.find((x) => x.id === qid), a = answers?.[i]; if (!Number.isInteger(a) || !q.choices[order[a]]?.good) missed.push(q); });
  const right = paper.length - missed.length;
  return { right, of: paper.length, passed: paper.length === p.draw && right >= p.pass, missed };
}

const avg = (xs) => (xs.length ? Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10 : 0);
/**
 * Where the player stands with each paper. Three different things, and they never stand in for each other:
 *   finished    every job in the place has at least one star
 *   ready       finished, with a good enough average, so the inspector will see you
 *   passed      ready, and passed the inspector's paper
 */
export function standing(course, missions, p) {
  const out = {};
  for (const x of course.papers) {
    const ms = x.world ? missions.filter((m) => m.world === x.world) : missions, got = ms.filter((m) => isDone(p, m.id)), best = got.map((m) => p.missions[m.id].best);
    const s = { id: x.id, paper: x, jobs: ms.length, done: got.length, average: avg(best), finished: got.length === ms.length, low: got.filter((m) => p.missions[m.id].best < 100).sort((a, b) => p.missions[a.id].best - p.missions[b.id].best).slice(0, 3).map((m) => m.id) };
    const before = (x.needs ?? []).every((n) => out[n].passed);
    s.ready = s.finished && before && s.average >= (x.average ?? 0);
    s.passed = x.draw ? s.ready && p.exams?.[x.id]?.passed === true : s.ready;
    out[x.id] = s;
  }
  return out;
}

const LETTERS = "abcdefghijkmnpqrstuvwxyz23456789";
export const certId = (bytes = crypto.getRandomValues(new Uint8Array(16))) => `omdb-${Array.from(bytes, (n) => LETTERS[n % 32]).join("")}`;
export const CERT_ID = /^omdb-[a-km-np-z2-9]{16}$/;
/** What a certificate says about what it is. The same words everywhere it shows up. */
export const PLAIN = "A certificate from a game, made for learning. It isn't an accreditation or a professional license.";

/** Certificates that are due and haven't been picked up. Gives back the new progress, and the names of the new ones. */
export function issue(course, missions, p, day, id = certId) {
  const st = standing(course, missions, p), certs = { ...p.certs }, got = [];
  for (const x of course.papers) {
    const s = st[x.id];
    if (x.world && s.finished && !certs[`${x.id}-done`]) (certs[`${x.id}-done`] = { id: id(), day }), got.push(`${x.id}-done`);
    if (s.passed && !certs[x.id]) (certs[x.id] = { id: id(), day }), got.push(x.id);
  }
  return { progress: got.length ? { ...p, certs } : p, got };
}
/** Everything a certificate needs to say, from your own progress. */
export function certOf(course, missions, p, kind, version) {
  const c = p.certs[kind];
  if (!c) return;
  const x = kind.replace("-done", ""), s = standing(course, missions, p)[x], e = p.exams[x];
  return { ...c, kind, name: p.full || p.name, average: s.average, jobs: s.jobs, version: e?.v ?? version, ...(e ? { right: e.right, of: e.of } : {}), ...(c.checked ? { average: c.average ?? s.average, right: c.right, of: c.of, version: c.v } : {}) };
}
