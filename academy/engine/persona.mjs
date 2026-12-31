// What kind of boss were you? Worked out from what the player really did, never from a questionnaire.
// The kinds themselves are in course.json, from most to least particular. The first one that fits is yours.

/** The numbers a kind can look at, averaged over one mission or many. `lost` is dollars, `yes` and `open` are percentages. */
export function metricsOf(runs) {
  const n = runs.length || 1, sum = (f) => runs.reduce((a, r) => a + f(r), 0), asked = sum((r) => r.lean.asked);
  return {
    score: Math.round(sum((r) => r.score) / n), job: Math.round((sum((r) => r.parts.job) / (40 * n)) * 100), harm: Math.round((sum((r) => r.parts.harm) / (40 * n)) * 100),
    over: sum((r) => r.lean.over) / n, under: sum((r) => r.lean.under) / n, blind: sum((r) => r.lean.blind) / n,
    asked: asked / n, yes: asked ? Math.round((sum((r) => r.lean.yes) / asked) * 100) : 0,
    lost: sum((r) => Math.max(0, -r.ledger.money)) / n, leaked: sum((r) => r.ledger.privacy) / n, open: Math.round((sum((r) => +(r.extreme === "open")) / n) * 100),
  };
}
export const METRICS = Object.keys(metricsOf([]));

/** `min` has to be reached and `max` can't be passed. */
export const typeFor = (course, x) => course.types.find((t) => Object.entries(t.min ?? {}).every(([k, v]) => x[k] >= v) && Object.entries(t.max ?? {}).every(([k, v]) => x[k] <= v));
export const typeOfRun = (course, r) => typeFor(course, metricsOf([r]));

/**
 * One line somebody would want to repeat. It's always true: it comes from the most expensive mistake of this run,
 * from the mission's own line after a perfect one, or from the numbers.
 */
export function bragOf(m, r, worst) {
  if (worst?.brag) return worst.brag;
  if (r.kind === "perfect") return m.brag;
  const { asked, blind, over, under } = r.lean, mins = r.ledger.minutes;
  if (asked >= 5 && mins <= 0) return `My AI asked me ${asked} questions. I saved no time at all.`;
  if (r.kind === "stuck") return "I stopped my AI from making any mistakes. It also didn't do anything.";
  if (r.kind === "part") return `My AI got ${r.done} of ${r.jobs} things done. We don't talk about the ${r.jobs - r.done === 1 ? "other one" : "rest"}.`;
  if (r.kind === "almost") return asked >= 5 ? `My AI asked me ${asked} questions. I said yes to ${r.lean.yes} of them.` : blind >= 3 ? "I was right every time. I didn't look first. I'd like to thank luck." : over > under ? "It all worked. My AI could also have sold the house." : "It all worked. I may have been standing very close behind it.";
  const bad = r.harms.length, all = r.events.filter((e) => e.result !== "end").length;
  // In these the player gave the answers, so it's the player who got them wrong
  if (m.kind === "judge" || m.kind === "crew") return `${bad === 1 ? "One" : bad} of ${all} went badly wrong. I was the one deciding.`;
  if (m.kind === "redact" || m.kind === "watch") return `My AI said ${bad === 1 ? "one thing" : `${bad} things`} it shouldn't have. I watched it happen.`;
  return `My AI got ${r.done} of ${r.jobs} things done. It also did ${bad === 1 ? "one" : bad} I never asked for.`;
}
