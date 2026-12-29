// What every kind of mission can use.
export const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
export const at = (xs, id) => xs.findIndex((x) => x.id === id);

/** Whether a step comes up at all, given what already happened. */
export const comesUp = (s, ran) => list(s.after).every((id) => ran.has(id)) && !list(s.unless).some((id) => ran.has(id));

/** The words, the reaction and the price of one result, in the shape every event has. */
export const said = (told) => ({ text: told?.text, reaction: told?.reaction, cost: told?.cost, brag: told?.brag });
