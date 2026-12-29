// The three places, and what they look like from a distance.
const WORLDS = { home: { color: "#79BF5B" }, work: { color: "#4C9BFF" }, lab: { color: "#8C6FCB" } };
export const worldOf = (id) => WORLDS[id] ?? { color: "#FFCF4A" };
