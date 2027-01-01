// The game's little picture: Pim, sixteen by sixteen, so it survives being a browser tab.
//   node media/logo/make.mjs      writes every size next to this file. No packages needed.
// This is the game. Over My Dead Bot's own logo is bot.mjs, next to this file. icon.svg is the website's tab.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
const here = new URL(".", import.meta.url).pathname.replaceAll("%20", " ");
const INK = { K: "#1C1626", T: "#23A094", t: "#157A72", W: "#E8B26B", w: "#C98B47", P: "#FFFFFF" };
export const MARK = [
  ".......KK.......",
  "......KTTK......",
  ".....KTTTTK.....",
  "....KttttttK....",
  "...KTTTTTTTTK...",
  "..KTTTTTTTTTTK..",
  ".KttttttttttttK.",
  ".KKKKKKKKKKKKKK.",
  "..KWWWWwwWWWWK..",
  "..KWPPPwwPPPWK..",
  "..KWPPKwwPPKWK..",
  "..KWPPKwwPPKWK..",
  "..KWWWWwwWWWWK..",
  "..KWWWKKKKWWWK..",
  "..KWWWWwwWWWWK..",
  "..KKKKKKKKKKKK..",
];
const rects = (at = 0, k = 1) => MARK.flatMap((row, y) => { const out = []; for (let x = 0; x < 16; ) { const c = row[x]; let n = 1; while (row[x + n] === c) n++; if (c !== ".") out.push(`<rect x="${at + x * k}" y="${at + y * k}" width="${n * k}" height="${k}" fill="${INK[c]}"/>`); x += n; } return out; }).join("");
const svg = (w, h, body, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" role="img" aria-label="${label}">${body}</svg>\n`;

/** A picture made of squares, as a PNG. `at(x, y)` gives a color or nothing. */
export function png(w, h, at) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = at(x, y); if (c) { const o = y * (w * 4 + 1) + 1 + x * 4; raw.writeUIntBE(parseInt(c.slice(1), 16), o, 3); raw[o + 3] = 255; } }
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
/** Several PNGs in one .ico: [[16, png], [32, png]] */
export function ico(sizes) {
  const dir = Buffer.alloc(6 + 16 * sizes.length);
  dir.writeUInt16LE(1, 2); dir.writeUInt16LE(sizes.length, 4);
  let at = dir.length;
  sizes.forEach(([s, b], i) => { const o = 6 + i * 16; dir[o] = dir[o + 1] = s; dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6); dir.writeUInt32LE(b.length, o + 8); dir.writeUInt32LE(at, o + 12); at += b.length; });
  return Buffer.concat([dir, ...sizes.map(([, b]) => b)]);
}
const small = (size) => png(size, size, (x, y) => INK[MARK[Math.floor((y * 16) / size)][Math.floor((x * 16) / size)]]);
/** With a sky and some grass behind it, for places that cut out a circle. */
const tile = (size) => { const k = Math.floor((size * 0.7) / 16), o = Math.round((size - 16 * k) / 2), up = Math.round(size * 0.02), ground = o - up + 15 * k; return png(size, size, (x, y) => { const c = INK[MARK[Math.floor((y - o + up) / k)]?.[Math.floor((x - o) / k)]]; return c ?? (y >= ground ? "#79BF5B" : "#C9F0F5"); }); };

if (process.argv[1]?.endsWith("make.mjs")) {
  const put = (f, x) => writeFileSync(here + f, x);
  put("pim.svg", svg(16, 16, rects(), "Pim"));
  put("pim.ico", ico([16, 32, 48].map((s) => [s, small(s)])));
  put("pim-180.png", tile(180));
  put("pim-512.png", tile(512));
}
