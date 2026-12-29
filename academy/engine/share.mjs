// Dares. A link holds the seed and the choices somebody made, and nothing about them: no name, no date, no score.
// Whoever opens it plays the same game. Their browser works out the friend's score by playing those choices again,
// so a score in a link can't be made up.
import { KINDS, run } from "./engine.mjs";
import { resolve } from "./seed.mjs";

const VERSION = 1, LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const sum = (xs) => xs.reduce((a, b, i) => (a * 31 + b + i) % 4093, 7);

/** Small whole numbers to letters: five bits each, and one more that says there's more to come. */
export function encode(numbers) {
  const all = [VERSION, ...numbers], out = [];
  for (let n of [...all, sum(all)]) { do { const low = n & 31; n = Math.floor(n / 32); out.push(LETTERS[low | (n ? 32 : 0)]); } while (n); }
  return out.join("");
}
/** Back again, or nothing if it was cut short, changed, or never one of ours. */
export function decode(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]{2,400}$/.test(text)) return;
  const out = [];
  let n = 0, by = 1;
  for (const c of text) { const v = LETTERS.indexOf(c); n += (v & 31) * by; if (v & 32) { by *= 32; if (by > 2 ** 40) return; } else { out.push(n); n = 0; by = 1; } }
  const check = out.pop();
  return by === 1 && out[0] === VERSION && sum(out) === check ? out.slice(1) : undefined;
}

/** The dare for one finished mission. `echoes` go in too, because they change what comes up. */
export const pack = (m, d, seed) => encode([seed, (m.echoes ?? []).reduce((n, e, i) => n | (m.active?.includes(e.id) ? 1 << i : 0), 0), ...KINDS[m.kind].pack(m, d)]);

/** A dare from a link: the mission exactly as the friend had it, and what they did. */
export async function open(m, text) {
  const numbers = decode(text);
  if (!numbers || numbers.length < 3) return;
  const [seed, echo, ...rest] = numbers;
  const flags = Object.assign({}, ...(m.echoes ?? []).filter((_, i) => echo & (1 << i)).map((e) => e.if));
  try {
    const mission = resolve(m, { seed, flags });
    let i = 0;
    const d = KINDS[m.kind].unpack(mission, () => rest[i++] ?? 0);
    if (i !== rest.length) return;
    return { seed, flags, mission, theirs: await run(mission, d) };
  } catch {
    // Choices that don't fit this mission, from an old version or edited by hand
  }
}

/** The start of a game without anybody's choices in it: what's in the job, and nothing about how it went. */
export const setupOf = (text) => { const n = decode(text); return n && encode(n.slice(0, 2)); };
export function setup(m, text) {
  const [seed = 0, echo = 0] = decode(text) ?? [], flags = Object.assign({}, ...(m.echoes ?? []).filter((_, i) => echo & (1 << i)).map((e) => e.if));
  return { seed, flags, mission: resolve(m, { seed, flags }) };
}

/** Where two people did something different, in the order it came up. */
export function compare(mine, theirs) {
  const other = new Map(theirs.events.map((e) => [e.id, e]));
  return mine.events.filter((e) => !["end", "left"].includes(e.result)).map((e) => ({ id: e.id, mine: e, theirs: other.get(e.id) })).filter((x) => x.theirs && (x.mine.result !== x.theirs.result || x.mine.said !== x.theirs.said));
}

/** The words of a line that would make a good end to an address. */
export const slug = (line) => line.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").slice(0, 7).join("-");
/** Every line a mission can end with, so each one can have its own link preview. */
export function bragsOf(m) {
  const out = new Set();
  const walk = (x) => { if (!x || typeof x !== "object") return; for (const [k, v] of Object.entries(x)) if (k === "brag") out.add(v); else walk(v); };
  walk(m);
  return [...out];
}
/** Where a dare goes: the line if the mission has it, or how it ended. */
export const dareSlug = (m, result, line) => (bragsOf(m).includes(line) ? slug(line) : result.kind);
