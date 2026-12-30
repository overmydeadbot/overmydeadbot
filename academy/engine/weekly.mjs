// The job of the week. The date is enough to work it out, so it's the same one everywhere and nobody has to ask a server.
// A week starts on Monday at 00:00 UTC, the way ISO weeks do, and it's counted from one fixed Monday. That way the
// end of the year is nothing special, not even in a year with 53 weeks.
import { varies } from "./seed.mjs";

const WEEK = 7 * 864e5, FIRST = Date.UTC(2026, 11, 28);
/** The jobs that make sense to somebody who came for an article and never saw the game. Everyday ones first, then work, then the lab. */
export const ROTA = [
  "one-garden-hose", "the-bank-calls", "photos-from-sunday", "two-places-at-once", "free-for-30-days", "post-it-for-me", "a-quote-for-the-fence", "bill-day", "eleven-thousand-unread", "nine-days-in-the-sun",
  "least-privilege", "who-said-that", "invoice-1204", "marta-is-typing", "ask-me-first", "need-to-know", "somebody-new-at-nine", "talking-timber", "can-i-have-the-file", "forty-sheds-by-march",
  "press-go", "read-the-label", "the-readme-said-so", "fewer-tools", "did-it-pass", "three-in-the-morning",
];
/** Left out of the big round: one needs the jobs before it, and the others are for people who build with agents. */
export const NOT_YET = ["final-review", "one-token-one-job", "names-lie", "calls-going-by", "twenty-runs-left"];

export const weekNo = (at = Date.now()) => Math.floor((at - FIRST) / WEEK);
/** The Monday a week starts on. */
export const starts = (n) => FIRST + n * WEEK;
/** The moment this week's job makes room for the next one. */
export const until = (at = Date.now()) => starts(weekNo(at) + 1);

/** This week's job, out of all of them or out of one place. `missions` can be the short list too: it only looks at id, world, draw and mix. */
export function weekly(missions, { at = Date.now(), place } = {}) {
  const round = place ? missions.filter((m) => m.world === place && m.id !== "final-review") : ROTA.map((id) => missions.find((m) => m.id === id)).filter(Boolean);
  const n = weekNo(at), m = round[((n % round.length) + round.length) % round.length];
  return { mission: m.id, seed: varies(m) ? (((n % 4000) + 4000) % 4000) + 1 : 0, n, until: until(at) };
}
/** When it changes, on the reader's own clock: "Sunday at 7:00 PM" in New York, "Monday at 1:00 AM" in Berlin. */
export function changes(t, zone) {
  const say = (o) => new Date(t).toLocaleString("en-US", { ...o, ...(zone ? { timeZone: zone } : {}) }).replace(/\u202f/g, " ");
  return `${say({ weekday: "long" })} at ${say({ hour: "numeric", minute: "2-digit" })}`;
}
