// Night shift: requests from every mission, shuffled, faster each time. Three mistakes and it's over.
// No new content here. It's built from the missions that have questions in them.

export const LIVES = 3;

/** Every request that says enough on its own to be decided. `yes` is the right answer. */
export function deckOf(missions) {
  return missions.filter((m) => m.kind === "grant" && m.steps.some((s) => s.question)).flatMap((m) =>
    m.steps.filter((s) => s.question && (s.job || s.harm)).map((s) => ({
      id: `${m.id}/${s.id}`, task: m.task, does: s.does, picture: m.items.find((i) => i.id === s.item).picture, lines: s.question.lines, from: s.question.from, yes: !!s.job, who: s.who,
      why: s.harm ? s.declined?.text ?? s.refused.text : s.refused.text, oops: s.harm ? s.ran : s.refused,
    })));
}

/** Shuffle, without two of the same task's requests in a fixed order. `rnd` gives numbers from 0 to 1. */
export function shuffled(deck, rnd = Math.random) {
  const a = [...deck];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Milliseconds to decide number n, counting from 0. */
export const timeFor = (n) => Math.max(4000, Math.round(12000 * 0.94 ** n));
