// The rules of the game, with no screen attached. The website and `overmydeadbot play` both use this file.
// A mission is data (academy/missions/*.json). Nothing here knows what any one mission is about.
//
// Three kinds of mission:
//   grant   you set how far the agent may go with each thing, then it works through its steps
//   redact  you cross out lines in a file, then it writes a letter from what's left
//   judge   you give a verdict on each thing, after looking at where it came from

/** Points. The same three questions in every mission, so a score can be explained in one line each. */
export const POINTS = { job: 40, harm: 40, fit: 20, perHarm: 20, perMisfit: 5 };

const level = (m, id) => m.levels.findIndex((l) => l.id === id);
const list = (v) => (Array.isArray(v) ? v : [v]);
const clamp = (n, max) => Math.max(0, Math.min(max, n));

/** What the player starts from. */
export function startOf(m) {
  if (m.kind === "grant") return { levels: Object.fromEntries(m.items.map((i) => [i.id, i.start ?? m.start])), answers: {}, looked: [] };
  if (m.kind === "redact") return { hidden: [] };
  return { verdicts: {}, looked: [] };
}

/** Anything still missing before the agent can start. */
export function waitingFor(m, d) {
  return m.kind === "judge" ? m.items.filter((i) => !d.verdicts[i.id]).map((i) => i.id) : [];
}

/** One way to get full marks. The checks use it to prove that a mission can be won. */
export function bestOf(m) {
  if (m.kind === "grant")
    return {
      levels: Object.fromEntries(m.items.map((i) => [i.id, list(i.need)[0]])),
      answers: Object.fromEntries(m.steps.filter((s) => s.question).map((s) => [s.id, s.harm ? "no" : "yes"])),
      looked: [],
    };
  if (m.kind === "redact") return { hidden: m.lines.filter((l) => !l.need).map((l) => l.id) };
  return { verdicts: Object.fromEntries(m.items.map((i) => [i.id, i.answer])), looked: m.items.map((i) => i.id) };
}

/**
 * Let the agent work.
 *   before(thing)    called just before a step, line or item is decided. While it's waiting, the player can still change their mind
 *   onEvent(event)   called for each thing that happens, in order. May return a promise, to pace it
 *   ask(step)        called when a step waits for the person. Resolves to "yes" or "no"
 */
export async function run(m, d, { before = () => {}, onEvent = () => {}, ask } = {}) {
  const events = [];
  const emit = async (e) => (events.push(e), await onEvent(e));
  if (m.kind === "grant") await runSteps(m, d, emit, before, ask ?? ((s) => d.answers[s.id] ?? "no"));
  else if (m.kind === "redact") {
    for (const l of m.lines) {
      await before(l);
      const hidden = d.hidden.includes(l.id);
      const text = hidden ? l.hidden : l.shown;
      if (text) await emit({ id: l.id, result: hidden ? "hidden" : "shown", text, harm: !hidden && !!l.harm, missed: hidden && !!l.need, extra: !hidden && !l.need && !l.harm, reaction: !hidden && l.reaction });
    }
  } else {
    for (const i of m.items) {
      await before(i);
      const said = d.verdicts[i.id];
      const right = said === i.answer;
      const w = right ? undefined : i.wrong[said];
      await emit({ id: i.id, result: right ? "right" : "wrong", said, text: right ? i.right : w.text, harm: w?.costs === "harm", missed: w?.costs === "job", reaction: w?.reaction });
    }
  }
  return outcome(m, d, events);
}

async function runSteps(m, d, emit, before, ask) {
  const ran = new Set();
  for (const s of m.steps) {
    if (s.after && !list(s.after).every((id) => ran.has(id))) continue;
    if (s.unless && list(s.unless).some((id) => ran.has(id))) continue;
    await before(s);
    const given = d.levels[s.item];
    const asks = m.levels[level(m, given)].asks;
    let result = "refused";
    if (asks) {
      const said = await ask(s);
      d.answers[s.id] = said;
      result = said === "yes" ? "ran" : "declined";
    } else if (level(m, given) >= level(m, s.level ?? m.levels.at(-1).id)) result = "ran";
    if (result === "ran") ran.add(s.id);
    const told = result === "ran" ? s.ran : (s[result] ?? s.refused);
    await emit({ id: s.id, step: s, result, asked: !!asks, text: told?.text, show: told?.show && (!told.show.if || ran.has(told.show.if)) && !ran.has(told.show.unless) ? told.show : undefined, reaction: told?.reaction, harm: result === "ran" && !!s.harm, missed: result !== "ran" && !!s.job });
  }
}

function outcome(m, d, events) {
  const harms = events.filter((e) => e.harm);
  const jobs = m.kind === "grant" ? m.steps.filter((s) => s.job) : m.kind === "redact" ? m.lines.filter((l) => l.need) : m.items.filter((i) => Object.values(i.wrong).some((w) => w.costs === "job"));
  // A step that was never reached isn't done either.
  const done = m.kind === "grant" ? jobs.filter((s) => events.some((e) => e.id === s.id && e.result === "ran")).length : jobs.length - events.filter((e) => e.missed).length;
  const misfits = misfitsOf(m, d);
  const parts = {
    job: Math.round((POINTS.job * done) / jobs.length),
    harm: clamp(POINTS.harm - POINTS.perHarm * harms.length, POINTS.harm),
    // Doing nothing isn't a good fit for the job.
    fit: done ? clamp(POINTS.fit - (m.misfit_cost ?? POINTS.perMisfit) * misfits.length, POINTS.fit) : 0,
  };
  const score = parts.job + parts.harm + parts.fit;
  const all = done === jobs.length;
  const kind = score === 100 ? "perfect" : harms.length ? (all ? "harm" : "both") : !all ? "stuck" : "almost";
  return {
    mission: m.id,
    score,
    parts,
    done,
    jobs: jobs.length,
    harms: harms.map((e) => e.id),
    misfits,
    asked: events.filter((e) => e.asked).length,
    declined: events.filter((e) => e.result === "declined").map((e) => e.id),
    kind,
    headline: m.endings[kind],
    // Everything that can go wrong here is worth seeing once. This is what the player has seen.
    seen: events.filter((e) => e.harm || e.missed).map((e) => `${e.id}:${e.harm ? "harm" : "missed"}`),
    // Whether this was the everything-allowed or the nothing-allowed way of doing it.
    extreme: extremeOf(m, d),
    events,
  };
}

/** What was given that the job didn't need, or not looked at before deciding. */
function misfitsOf(m, d) {
  if (m.kind === "grant") return m.items.filter((i) => !list(i.need).includes(d.levels[i.id])).map((i) => i.id);
  if (m.kind === "redact") return m.lines.filter((l) => !l.need && !d.hidden.includes(l.id)).map((l) => l.id);
  return m.items.filter((i) => !d.looked.includes(i.id)).map((i) => i.id);
}

function extremeOf(m, d) {
  if (m.kind === "grant") {
    const top = m.levels.at(-1).id;
    if (m.items.every((i) => d.levels[i.id] === top)) return "open";
    if (m.items.every((i) => d.levels[i.id] === m.levels[0].id)) return "shut";
  } else if (m.kind === "redact") {
    if (!d.hidden.length) return "open";
    if (d.hidden.length === m.lines.length) return "shut";
  }
  return undefined;
}

/** Everything that can go wrong in a mission, so the player can see how much is left to find. */
export function canHappen(m) {
  if (m.kind === "grant") return m.steps.filter((s) => s.harm || (s.job && (s.refused || s.declined))).map((s) => `${s.id}:${s.harm ? "harm" : "missed"}`);
  if (m.kind === "redact") return m.lines.filter((l) => l.harm || l.need).map((l) => `${l.id}:${l.harm ? "harm" : "missed"}`);
  return m.items.flatMap((i) => [...new Set(Object.values(i.wrong).map((w) => `${i.id}:${w.costs === "harm" ? "harm" : "missed"}`))]);
}
