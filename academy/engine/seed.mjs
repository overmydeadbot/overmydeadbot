// The same number always gives the same game. That's what makes a dare fair.
/** Numbers from 0 to 1, the same ones for the same seed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffled(xs, rnd = Math.random) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Where a kind keeps the things that can be drawn from a pile or put in another order. */
const PILE = { judge: "items", crew: "tasks", spend: "offers", redact: "lines", grant: "steps", watch: "lines", plan: "cards" };
export const varies = (m) => !!(m.draw || m.mix);

/**
 * The mission as it's played this time.
 *   seed 0 is the way it was written. Any other number draws `draw` things from the pile, or mixes the order
 *   flags are what happened in earlier missions. An echo that fits adds what says `only`, and takes out what says `not`
 */
export function resolve(m, { seed = 0, flags = {} } = {}) {
  const echoes = (m.echoes ?? []).filter((e) => Object.entries(e.if).every(([k, v]) => flags[k] === v)).map((e) => e.id);
  const fits = (x) => !(x && typeof x === "object") || ((!x.only || echoes.includes(x.only)) && (!x.not || !echoes.includes(x.not)));
  const out = { ...m, active: echoes };
  for (const k of ["items", "steps", "lines", "offers", "cards", "tasks"]) if (Array.isArray(m[k])) out[k] = m[k].filter(fits);
  if (m.nodes && m.echoes) out.nodes = Object.fromEntries(Object.entries(m.nodes).map(([id, n]) => [id, n.echo && echoes.includes(n.echo.id) ? { ...n, ...n.echo } : n]));
  const key = PILE[m.kind];
  if (!varies(m) || !key) return out;
  const pile = out[key], size = m.draw ?? pile.length;
  if (!seed) { const extra = pile.slice(size).filter((x) => x.always), first = pile.slice(0, size); for (let i = first.length - 1; i >= 0 && first.length > size - extra.length; i--) if (!first[i].always) first.splice(i, 1); out[key] = [...first, ...extra]; }
  else {
    const rnd = rng(seed), always = pile.filter((x) => x.always), rest = shuffled(pile.filter((x) => !x.always), rnd);
    const taken = new Set([...always, ...rest.slice(0, size - always.length)]);
    out[key] = m.mix ? shuffled([...taken], rnd) : pile.filter((x) => taken.has(x));
  }
  return out;
}
