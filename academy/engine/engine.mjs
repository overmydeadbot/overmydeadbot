// The rules of the game, with no screen attached. The website and `overmydeadbot play` both use this file.
// A mission is data (academy/missions/*.json). Nothing here knows what any one mission is about.
//
// Each kind of mission is one file in kinds/:
//   grant   you set how far the agent may go with each thing, then it works through its steps
//   spend   you set how much it may spend and when it has to ask
//   redact  you cross out lines in a file, then it writes something from what's left
//   judge   you give a verdict on each thing, after looking at where it came from
//   watch   it's talking to someone, and you can stop a message before it goes out
//   find    you pin what doesn't add up, then say what happens next
//   plan    you move things around a full day
//   crew    you decide who does what, with only so much time
//   talk    what you say decides what happens next
import crew from "./kinds/crew.mjs";
import find from "./kinds/find.mjs";
import grant from "./kinds/grant.mjs";
import judge from "./kinds/judge.mjs";
import plan from "./kinds/plan.mjs";
import redact from "./kinds/redact.mjs";
import spend from "./kinds/spend.mjs";
import talk from "./kinds/talk.mjs";
import watch from "./kinds/watch.mjs";
import { ledgerOf } from "./ledger.mjs";

export const KINDS = { crew, find, grant, judge, plan, redact, spend, talk, watch };

/** Points. The same three questions in every mission, so a score can be explained in one line each. */
export const POINTS = { job: 40, harm: 40, fit: 20, perHarm: 20, perMisfit: 5 };
const clamp = (n, max) => Math.max(0, Math.min(max, n));

/** What the player starts from. */
export const startOf = (m) => KINDS[m.kind].start(m);
/** Anything still missing before the agent can start. */
export const waitingFor = (m, d) => KINDS[m.kind].waiting?.(m, d) ?? [];
/** One way to get full marks. The checks use it to prove that a mission can be won. */
export const bestOf = (m) => KINDS[m.kind].best(m);
/** The lazy ways to play: allow it all, block it all. They all have to lose. */
export const lazyOf = (m) => KINDS[m.kind].lazy(m);
/** Everything that can go wrong in a mission, so the player can see how much is left to find. */
export const canHappen = (m) => KINDS[m.kind].can(m);
export const jobsOf = (m) => KINDS[m.kind].jobs(m);

/**
 * Let the agent work.
 *   before(thing)    called just before a step, line or item is decided. While it's waiting, the player can still change their mind
 *   onEvent(event)   called for each thing that happens, in order. May return a promise, to pace it
 *   ask(step)        called when a step waits for the person. Resolves to "yes" or "no"
 *   choose(node)     called when a talk mission waits for an answer. Resolves to the number of a choice
 */
export async function run(m, d, { before = () => {}, onEvent = () => {}, ask, choose } = {}) {
  const events = [];
  const emit = async (e) => (events.push(e), await onEvent(e));
  await KINDS[m.kind].run(m, d, { emit, before, choose, ask: ask ?? ((s) => d.answers[s.id] ?? "no") });
  return outcome(m, d, events);
}

/** Whether something went the way an ending says it did: its result, what the player said, or how it counted. */
const went = (events, id, how) => {
  const es = id === "*" ? events : events.filter((e) => e.id === id), one = (e, h) => e.result === h || e.said === h || (["harm", "missed", "good"].includes(h) && !!e[h]);
  return [how].flat().some((h) => (h === "never" ? !es.length : es.some((e) => one(e, h))));
};
/** The last line of a mission. An ending can be a list: the first one that fits what happened, or the plain one at the end. */
export function endingOf(m, result, events) {
  const all = [m.endings[result] ?? m.endings.stuck ?? m.endings.perfect].flat();
  const x = all.find((e) => typeof e === "string" || Object.entries(e.if).every(([id, how]) => went(events, id, how)));
  return x?.says ?? x;
}

/** The bad ideas that came to the player for a yes or a no: how many they stopped, and how many they let through. */
function stopped(m, events) {
  const bad = (e) => (m.kind === "judge" ? Object.values(m.items.find((i) => i.id === e.id).wrong).some((w) => w.costs === "harm") : e.asked || e.result === "declined" ? e.step?.harm : e.line?.harm && ["held", "sent"].includes(e.result));
  const up = events.filter(bad), waved = up.filter((e) => e.harm).length;
  return { caught: up.length - waved, waved };
}

function outcome(m, d, events) {
  const kind = KINDS[m.kind], jobs = kind.jobs(m), harms = events.filter((e) => e.harm), misfits = kind.misfits(m, d, events);
  // A step that was never reached isn't done either
  const done = kind.undone ? jobs.length - kind.undone(events) : events.filter((e) => e.good).length;
  const all = done === jobs.length;
  const parts = {
    job: Math.round((POINTS.job * done) / jobs.length),
    harm: clamp(POINTS.harm - POINTS.perHarm * harms.length, POINTS.harm),
    // The last points are for how well it was done, so they only count once it is done
    fit: all ? clamp(POINTS.fit - (m.misfit_cost ?? POINTS.perMisfit) * misfits.length, POINTS.fit) : 0,
  };
  const score = parts.job + parts.harm + parts.fit;
  const result = score === 100 ? "perfect" : harms.length ? (all ? "harm" : "both") : all ? "almost" : done ? "part" : "stuck";
  const asked = events.filter((e) => e.asked);
  const lean = { over: 0, under: 0, blind: 0, ...kind.lean(m, d, events), asked: asked.length, yes: asked.filter((e) => e.result === "ran").length, ...stopped(m, events) };
  return {
    mission: m.id,
    score,
    parts,
    done,
    jobs: jobs.length,
    harms: harms.map((e) => e.id),
    misfits,
    asked: asked.length,
    // What went wrong this time, by name. Later missions can remember it
    flags: harms.map((e) => `${m.id}/${e.id}`),
    echoes: m.active ?? [],
    declined: events.filter((e) => e.result === "declined").map((e) => e.id),
    kind: result,
    headline: events.at(-1)?.end ?? endingOf(m, result, events),
    // Everything that can go wrong here is worth seeing once. This is what the player has seen
    seen: [...new Set(events.filter((e) => e.harm || e.missed).map((e) => `${e.id}:${e.harm ? "harm" : "missed"}`))],
    // Whether this was the everything-allowed or the nothing-allowed way of doing it
    extreme: kind.extreme?.(m, d),
    lean,
    ledger: ledgerOf(m, events, { done, jobs: jobs.length, asked: asked.length }),
    events,
  };
}
