// The workshop: plug parts into Pim, switch it on, see which ending you get. The endings are in workshop.json.

/** The ending for these parts. `on` is { mail: true, ... }, one true or false for every part. */
export function endingFor(w, on) {
  return w.endings.find((e) => Object.entries(e.when).every(([k, v]) => !!on[k] === v));
}

/** What happens up to the moment Pim sends something. If it has to ask, the answer picks the ending. */
export function plan(w, on) {
  const does = endingFor(w, { ...on, ask: false });
  return { does, asks: !!on.ask && !!does.question, refused: endingFor(w, { ...on, ask: true }) };
}

/** Every way to set the parts. */
export const settings = (w) => Array.from({ length: 2 ** w.parts.length }, (_, n) => Object.fromEntries(w.parts.map((p, i) => [p.id, !!(n & (1 << i))])));

export function problemsWithWorkshop(w, pictures) {
  const out = [], ids = new Set(w.parts.map((p) => p.id));
  for (const on of settings(w)) {
    const fit = w.endings.filter((e) => Object.entries(e.when).every(([k, v]) => on[k] === v));
    if (fit.length !== 1) out.push(`${Object.keys(on).filter((k) => on[k]).join(" + ") || "nothing"} has ${fit.length} endings (${fit.map((e) => e.id).join(", ")}). It needs one`);
  }
  for (const e of w.endings) {
    for (const k of Object.keys(e.when)) if (!ids.has(k)) out.push(`${e.id} looks at ${k}, which isn't a part`);
    if (e.when.send && !e.when.ask && !e.question) out.push(`${e.id} sends something, so it needs a question`);
    if (!!e.question !== !!e.after) out.push(`${e.id} needs both a question and what happens after it, or neither`);
    for (const [who, , part] of [...e.steps, ...(e.after ?? [])]) if (!["pim", "raccoon"].includes(who) || (part && !ids.has(part))) out.push(`${e.id} has a step that nobody says, or uses a part that isn't there`);
  }
  for (const p of w.parts) if (pictures && !pictures.includes(p.picture)) out.push(`${p.id} has no picture called ${p.picture}`);
  if (new Set(w.endings.map((e) => e.id)).size !== w.endings.length) out.push("two endings have the same id");
  return out;
}
