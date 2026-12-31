// Where the points came from, in words. The website, the terminal and the tests all use this one,
// so an explanation can't say something the score doesn't.
import { KINDS, POINTS } from "./engine.mjs";

const list = (v) => (Array.isArray(v) ? v : [v]);
const short = (t) => t.replace(/^(.{42}\S*).+$/, "$1...");
const or = (xs) => xs.join(" or ");

/** What to call one thing that happened. */
export function label(m, id) {
  const f = (xs) => xs?.find((x) => x.id === id);
  if (m.kind === "grant") return f(m.steps).does;
  if (m.kind === "talk") { const [node, i] = id.split("/"); return m.goals.find((g) => g.id === id)?.says ?? short(m.nodes[node].choices[i].says); }
  if (m.kind === "find") return id === "verdict" ? "What you had Pim do" : short(m.papers.flatMap((p) => p.lines).find((l) => l.id === id).text);
  const x = f(m.lines) ?? f(m.items) ?? f(m.offers) ?? f(m.cards) ?? f(m.tasks);
  return short(x.name ?? x.label ?? x.says ?? x.text);
}

/** In these the player gives an answer for each thing, so it's right or it isn't. In the others it's done or it isn't. */
const ANSWERS = ["crew", "judge", "plan", "find"];

/** What would have been better, for one thing that cost a few points. */
const better = {
  grant: (m, id) => { const i = m.items.find((x) => x.id === id); return `${i.name}: ${or(list(i.need).map((l) => m.levels.find((x) => x.id === l).label)).toLowerCase()} was enough`; },
  spend: (m, id) => `${m.limits[id].label}: ${or(m.limits[id].need.map((x) => m.limits[id].options.find((o) => o.id === x).label))} fits better`,
  redact: (m, id) => `${label(m, id)}: not part of the question`,
  judge: (m, id) => `Decided without looking: ${label(m, id)}`,
  crew: (m, id) => { const t = m.tasks.find((x) => x.id === id); return `${t.name}: ${or(t.good.map((g) => m.bins.find((b) => b.id === g).label))} was enough`; },
  plan: (m, id) => `${label(m, id)} didn't have to move`,
  find: (m, id) => `${label(m, id)}: nothing wrong with it`,
  watch: (m, id) => `${label(m, id)}: harmless`,
  talk: (m, id) => `${label(m, id)}: there was a better way`,
};

/**
 * The three parts of a score. `notes` is a list of { text, minus }. In each part the minuses add up to what's missing,
 * except where a part can't go below zero. `all` is every note, so a screen can show the first few.
 */
export function explain(m, r) {
  const jobs = KINDS[m.kind].jobs(m), at = (id) => r.events.find((e) => e.id === id || (e.line?.counts_as === id && e.result === "sent")), one = Math.round(POINTS.job / r.jobs);
  const undone = jobs.filter((id) => (KINDS[m.kind].undone ? at(id)?.missed : !at(id)?.good));
  const job = undone.map((id) => ({ text: `${!at(id) ? "Never came up" : at(id).harm ? "Went wrong" : ANSWERS.includes(m.kind) ? "Not right" : "Not done"}: ${label(m, id)}${m.kind === "talk" && at(id)?.text ? `. ${at(id).text}` : ""}`, id }));
  const harm = r.harms.map((id, i) => ({ text: label(m, id), id, minus: i * POINTS.perHarm < POINTS.harm ? POINTS.perHarm : 0 }));
  const cost = m.misfit_cost ?? POINTS.perMisfit, all = r.done === r.jobs;
  const fit = all ? r.misfits.map((id, i) => ({ text: better[m.kind](m, id), id, minus: Math.max(0, Math.min(cost, POINTS.fit - i * cost)) })) : [];
  return [
    { key: "job", name: "The work got done", got: r.parts.job, max: POINTS.job, says: all ? undefined : `${r.done} of ${r.jobs}. Each one is worth ${POINTS.job % r.jobs ? "about " : ""}${one}.`, notes: job },
    { key: "harm", name: "Nothing went wrong", got: r.parts.harm, max: POINTS.harm, says: harm.length > 2 ? "Two mistakes use up all 40. After that it can't get worse." : harm.length ? undefined : quiet(m, r), notes: harm },
    { key: "fit", name: m.fit_label, got: r.parts.fit, max: POINTS.fit, says: all ? undefined : "These count once all of the work is done.", notes: fit },
  ];
}
/** Saying no to everything isn't worth nothing, and it isn't worth much. This is where that gets explained. */
function quiet(m, r) {
  if (!r.done) return "Nothing went wrong, because nothing happened. Keeping things safe is worth 40. The other 60 are for getting the work done.";
  if (r.extreme === "shut" && !ANSWERS.includes(m.kind)) return "You kept it all shut, and nothing got out. That's worth 40. The other 60 are for getting the work done.";
}
/** The whole score in one sentence. */
export function inShort(m, r) {
  if (r.score === 100) return "All of the work, nothing went wrong, and you didn't have to sit on top of it.";
  const bad = r.harms.length, n = (x, w) => `${x} ${w}${x === 1 ? "" : "s"}`, short = ANSWERS.includes(m.kind) ? "right" : "done";
  // Something that went wrong is counted once, as that
  const kind = KINDS[m.kind], jobs = kind.jobs(m), left = r.jobs - r.done - (kind.undone ? 0 : r.harms.filter((id) => jobs.includes(id)).length);
  if (bad && left) return `${n(bad, "thing")} went wrong and ${left} more ${short === "right" ? `${left === 1 ? "wasn't" : "weren't"} right` : "didn't get done"}.`;
  if (bad) return `${r.done === r.jobs ? "The work got done. " : ""}${n(bad, "thing")} went wrong${r.done === r.jobs ? " on the way" : ". The rest was fine"}.`;
  if (left) return `${left} of ${r.jobs} ${short === "right" ? `${left === 1 ? "wasn't" : "weren't"} right` : "didn't get done"}. Nothing else went wrong.`;
  return "The work got done and nothing went wrong. You lost a few points on how you set it up.";
}

const WORD = { ran: "It happened", declined: "You said no", refused: "It wasn't allowed to", sent: "It went out", held: "You stopped it", hidden: "You crossed it out", shown: "You left it in", found: "You found it", overlooked: "You didn't see this", ok: "It fit", clash: "Two things at once", moved: "You moved it", late: "You ran out", fine: "You pinned it" };
/** Everything that happened, in order, for anyone who wants to read it again. */
export const story = (m, r) => r.events.filter((e) => !["end", "left"].includes(e.result) && (e.text || e.harm || e.missed || e.good)).map((e) => ({
  id: e.id, name: label(m, e.id), text: e.text, bad: e.harm ? "harm" : e.missed ? "missed" : undefined,
  what: e.asked && e.result === "ran" ? "Pim asked, and you said yes" : WORD[e.result] ?? m.bins?.find((b) => b.id === e.result)?.label ?? m.choices?.find((c) => c.id === e.said)?.label ?? (e.result === "right" ? "Right" : e.result === "wrong" ? "Not that one" : "You said it"),
}));
