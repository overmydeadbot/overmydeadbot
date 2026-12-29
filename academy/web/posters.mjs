// Five ways to show the same thing you did. All of them are drawn in your browser, and the thing you did is the biggest thing on it.
// `a` is an achievement, the same one the words are written from (engine/captions.mjs), plus what a picture needs:
//   head     the big words       number   the big number, if there is one     under   what the number is of
//   say      one more sentence   quip     the funny line                      color   the color of the thing
//   picture  a small picture     stars    0 to 3                              good    did it go well
//   who, hat, mind (the kind of boss you are), theirs (their score, after a match)
// `t` is the time in the moving version. Without it, it's a still.
import { C, cloud, meadow, picture, pim, raccoon, rect, tree } from "./art.mjs";
import { boss, BH, BW } from "./bosses.mjs";
import { PX, SIZES } from "./card.mjs";
import { certificate, seal } from "./certificate.mjs";
import { medal } from "./medals.mjs";
import { course } from "./missions.mjs";

export const STYLES = [
  { id: "clean", name: "Professional" }, { id: "scene", name: "Humorous" }, { id: "board", name: "Competitive" }, { id: "portrait", name: "Personality" }, { id: "plain", name: "Minimalist" },
];
const SANS = '"Inter Tight","Helvetica Neue",Arial,sans-serif', MONO = '"IBM Plex Mono",Menlo,monospace', ADDRESS = "overmydeadbot.com/play";
/** Where it's safe to put things. Stories and short videos cover the top, the bottom and the right side with their own buttons. */
export const SAFE = { tall: { x: 120, y: 270, w: 840, h: 954 }, post: { x: 72, y: 72, w: 936, h: 1206 }, square: { x: 72, y: 72, w: 936, h: 936 }, wide: { x: 56, y: 50, w: 1088, h: 530 } };
const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 140; };
const on = (hex) => (light(hex) ? C.ink : C.paper);

/** Words in a box, as big as they fit. Gives back where they end. */
export function words(c, s, x, y, w, h, { max, min = 22, color = C.ink, font = PX, weight = 400, lead = font === PX ? 0.98 : 1.06, align = "left", tight = 0 } = {}) {
  let size = max, lines;
  for (; ; size -= 2) {
    c.font = `${weight} ${size}px ${font}`; c.letterSpacing = `${tight * size}px`;
    lines = [""];
    for (const word of String(s).split(" ")) { const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word; if (c.measureText(next).width > w && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next; }
    if ((lines.length * size * lead <= h && lines.every((l) => c.measureText(l).width <= w)) || size <= min) break;
  }
  c.fillStyle = color; c.textBaseline = "top"; c.textAlign = align;
  lines.forEach((l, i) => c.fillText(l, align === "center" ? x + w / 2 : x, y + i * size * lead));
  c.textAlign = "left"; c.letterSpacing = "0px";
  return { y: y + lines.length * size * lead, size, w: Math.max(...lines.map((l) => c.measureText(l).width)) };
}

// ---- the thing itself: a medal, a seal, a sticker or a portrait
function sticker(g, a, empty) {
  const st = a.stars !== undefined, H = st ? 50 : 41;
  rect(g, C.ink, 1, 0, 39, H); rect(g, C.ink, 0, 1, 41, H - 2); rect(g, empty ? "#E9E2D2" : a.good === false ? "#FFD3CB" : C.white, 2, 2, 37, H - 4);
  if (empty) return void question(g, 20, 20);
  picture(g, a.picture ?? "star", 7, st ? 5 : 7, 3);
  if (st) for (let i = 0; i < 3; i++) { const x = 5 + i * 11, y = 36 + (i === 1 ? 2 : 0); if (i < a.stars) picture(g, "star", x, y); else picture(g, "star", x, y, 1, "#D9D0BE"); }
}
const question = (g, x, y) => { for (const [i, j, w, h] of [[-4, -8, 8, 2], [-6, -6, 3, 3], [3, -6, 3, 5], [0, -1, 4, 2], [-1, 1, 3, 3], [-1, 6, 3, 3]]) rect(g, "#A79C86", x + i, y + j, w, h); };
/** The small drawing, at its own size. `empty` is the same thing, not won yet. */
export function emblem(a, empty) {
  if (a.kind === "medal" || a.badge) return [medal(document.createElement("canvas"), a.medal ?? a.badge, !empty), 30, 36];
  if (a.cert) { const [c, g] = make(42, 50); seal(g, 21, 19, empty ? { id: "", color: "#CFC4AE" } : a.cert.paper, 1, empty || a.cert.done); if (empty) { rect(g, "#E9E2D2", 11, 9, 20, 20); question(g, 21, 19); } return [c, 42, 50]; }
  if (a.kind === "boss") { if (empty) { const [c, g] = make(BW, BH); rect(g, "#E9E2D2", 0, 0, BW, BH); g.save(); g.translate(48, 32); g.scale(2, 2); question(g, 0, 0); g.restore(); return [c, BW, BH]; } const [c] = make(BW, BH); boss(c, a.boss.id); return [c, BW, BH]; }
  const sh = a.stars === undefined ? 41 : 50, [c, g] = make(41, sh); sticker(g, a, empty); return [c, 41, sh];
}
/** Puts it in the middle of a box, in whole steps so the squares stay square. */
function put(c, a, x, y, w, h, { empty, t, edge } = {}) {
  const [m, mw, mh] = emblem(a, empty), k = Math.max(1, Math.floor(Math.min(w / mw, h / mh))), up = t === undefined ? 0 : Math.round(Math.sin(t / 300) * k), X = Math.round(x + (w - mw * k) / 2), Y = Math.round(y + (h - mh * k) / 2) - up;
  if (edge) { c.fillStyle = C.ink; c.fillRect(X - 8, Y, mw * k + 16, mh * k); c.fillRect(X, Y - 8, mw * k, mh * k + 16); }
  c.imageSmoothingEnabled = false; c.drawImage(m, X, Y, mw * k, mh * k);
  return { x: X, y: Y, w: mw * k, h: mh * k, k };
}
const pixels = (c, w, h, k, fn) => { const [m, g] = make(Math.ceil(w / k), Math.ceil(h / k)); fn(g, m.width, m.height); c.imageSmoothingEnabled = false; c.drawImage(m, 0, 0, m.width * k, m.height * k); };
const confetti = (g, W, H, t, colors = [C.gold, C.red, C.you, C.green, C.pink]) => { if (t !== undefined) for (let i = 0; i < 40; i++) rect(g, colors[i % colors.length], (i * 53 + t / 34) % W, (i * 31 + t / 15) % H, 2, 2); };
const small = (c, s, x, y, color, size = 26, align = "left") => { c.font = `500 ${size}px ${MONO}`; c.fillStyle = color; c.textBaseline = "top"; c.textAlign = align; c.fillText(s, x, y); c.textAlign = "left"; };

// The certificate is big, and drawing it takes a moment, so it's drawn once
const papers = new WeakMap(), paper = (a) => { if (!papers.has(a.cert)) { const [big] = make(1, 1); certificate(big, course, a.cert.raw, a.cert.site); papers.set(a.cert, big); } return papers.get(a.cert); };

const DRAW = {
  /** Paper, one big thing, and what it took. Nothing that shouts. */
  clean(c, a, f, w, h, t) {
    const s = SAFE[f], wide = f === "wide", tall = f === "tall";
    c.fillStyle = "#F4F2ED"; c.fillRect(0, 0, w, h);
    if (t !== undefined) pixels(c, w, h, 6, (g, W, H) => confetti(g, W, H, t, [a.color, "#D9D3C6"]));
    if (a.cert && !wide) {
      const big = paper(a);
      const cw = s.w, ch = cw * (17 / 22), cx = (w - cw) / 2, cy = s.y;
      c.fillStyle = "rgba(28,22,38,.16)"; c.fillRect(cx + 10, cy + 14, cw, ch); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(big, cx, cy, cw, ch);
      if (f !== "square") { const e = words(c, a.head, s.x, cy + ch + 56, s.w, 170, { max: 118, min: 40, font: SANS, weight: 600, tight: -0.03 }); words(c, a.say, s.x, e.y + 18, s.w, s.y + s.h - e.y - 80, { max: 48, min: 26, font: SANS, weight: 400, lead: 1.22, color: "#4A4552" }); }
      return small(c, a.checked ?? ADDRESS, s.x, s.y + s.h - 26, "#5D5666", 26);
    }
    const bx = s.x, by = s.y, bw = wide ? (a.kind === "boss" ? 576 : 430) : s.w, bh = wide ? (a.kind === "boss" ? 384 : s.h) : Math.round(s.h * (tall ? 0.42 : f === "square" ? 0.44 : 0.5));
    c.fillStyle = a.color; c.fillRect(bx, by, bw, bh);
    if (a.kind === "boss") { const [m] = emblem(a), k = Math.max(bw / BW, bh / BH); c.save(); c.beginPath(); c.rect(bx, by, bw, bh); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(m, bx + (bw - BW * k) / 2, by + (bh - BH * k) / 2, BW * k, BH * k); c.restore(); } else put(c, a, bx, by + bh * 0.08, bw, bh * 0.84, { t });
    const x = wide ? bx + bw + 52 : s.x, tw = wide ? s.w - bw - 52 : s.w, top = wide ? s.y - 6 : by + bh + (tall ? 46 : 50), end = s.y + s.h - 60;
    let y = top;
    if (a.number) { const n = words(c, a.number, x, y - 14, tw * 0.6, wide ? 170 : f === "square" ? 176 : 230, { max: wide ? 168 : f === "square" ? 170 : 220, font: SANS, weight: 600, tight: -0.05 }); c.font = `600 ${n.size}px ${SANS}`; c.letterSpacing = `${-0.05 * n.size}px`; const nw = c.measureText(a.number).width; c.letterSpacing = "0px"; words(c, a.under, x + nw + 24, y + n.size * 0.6, tw - nw - 24, 90, { max: wide ? 34 : 40, font: SANS, weight: 500, color: "#4A4552" }); y = n.y + 4; y = words(c, a.head, x, y, tw, wide ? 100 : 130, { max: wide ? 44 : f === "square" ? 50 : 64, min: 26, font: SANS, weight: 600, tight: -0.025 }).y + 14; } else y = words(c, a.head, x, y, tw, wide ? 190 : f === "square" ? 150 : 250, { max: wide ? 84 : f === "square" ? 108 : 136, min: 40, font: SANS, weight: 600, tight: -0.035 }).y + 22;
    words(c, a.say, x, y, tw, end - y, { max: wide ? 34 : f === "square" ? 40 : 50, min: 22, font: SANS, weight: 400, lead: 1.22, color: "#4A4552" });
    small(c, a.who ?? ADDRESS, x, s.y + s.h - 24, "#5D5666", 24); if (a.who && !wide) small(c, ADDRESS, s.x + s.w, s.y + s.h - 24, "#5D5666", 24, "right"); else if (a.who) small(c, ADDRESS, s.x + s.w, s.y + s.h - 24, "#5D5666", 20, "right");
  },
  /** Pim holds it up. The words are in a balloon, because it's Pim's fault. */
  scene(c, a, f, w, h, t) {
    const s = SAFE[f], wide = f === "wide", tall = f === "tall", k = wide ? 4 : 6, T = t ?? 9000, good = a.good !== false;
    const floor = wide ? h - 34 : tall ? s.y + s.h - 60 : h - 78, pk = 2, px = wide ? 0.82 : tall ? 0.3 : 0.27;
    pixels(c, w, h, k, (g, W, H) => {
      const hz = Math.round(floor / k - (wide ? 34 : 46)); meadow(g, W, H, hz, T, { calm: t === undefined, dusk: !good });
      if (!wide) { tree(g, W - 16, hz + 14); tree(g, 8, hz + 9); if (tall) { cloud(g, 26, 14, 1); cloud(g, 120, 30, 1); } }
      if (!good) raccoon(g, t === undefined ? W * (wide ? 0.96 : 0.9) : ((T / 14) % (W + 80)) - 40, floor / k + 2, { t: T, walk: t !== undefined, dir: t === undefined ? -1 : 1, k: wide ? 1 : 2, carry: a.picture ?? "money" });
      pim(g, W * px, floor / k - (t !== undefined && Math.floor(T / 260) % 2), { t: T, mood: good ? "happy" : "oops", k: pk, hat: a.hat }); if (good) confetti(g, W, H, t);
    });
    // The thing, next to Pim. Bigger than Pim, because it is
    const ex = wide ? w * 0.6 : tall ? w * 0.5 : w * 0.46, ew = wide ? 170 : w - ex - 60, eh = wide ? 190 : tall ? 330 : f === "post" ? 420 : 330;
    if (good || a.kind !== "mission") put(c, a, ex, floor - eh - (wide ? 0 : 6), ew, eh, { t, edge: a.kind === "boss" });
    const bx = wide ? s.x : tall ? 100 : 64, bw = wide ? 640 : w - bx * 2 - (tall ? 40 : 0), by = wide ? s.y : tall ? s.y : 64, bh = (wide ? s.h - 70 : floor - by - (f === "square" ? 470 : 500));
    c.fillStyle = C.ink; c.fillRect(bx, by - 8, bw, bh + 16); c.fillRect(bx - 8, by, bw + 16, bh); c.fillStyle = C.paper; c.fillRect(bx, by, bw, bh);
    const tip = (dx, dy, inset) => { for (let i = 0; i < 5; i++) { c.fillRect(dx + (wide ? i * 9 : i * 4) , dy + (wide ? i * 4 : i * 9), wide ? 14 : 54 - i * 9 - inset, wide ? 46 - i * 8 - inset : 14); } };
    c.fillStyle = C.ink; if (wide) tip(bx + bw + 2, by + bh - 100, 0); else tip(w * px - 20, by + bh + 2, 0); c.fillStyle = C.paper; if (wide) tip(bx + bw - 8, by + bh - 93, 14); else tip(w * px - 12, by + bh - 8, 14);
    const pad = wide ? 36 : 46, foot = a.number ? (wide ? 108 : 146) : wide ? 46 : 62, q = words(c, a.quip, bx + pad, by + pad - 8, bw - pad * 2, bh - pad * 2 - foot, { max: wide ? 76 : 126, min: 30 });
    if (a.number) { const y = by + bh - pad - (wide ? 90 : 118), n = words(c, a.number, bx + pad, y, 300, 110, { max: wide ? 100 : 132, color: good ? C.teal2 : "#B3261E" }); c.font = `${n.size}px ${PX}`; const nw = c.measureText(a.number).width; words(c, a.under, bx + pad + nw + 18, y + n.size * 0.5, bw - pad * 2 - nw, 50, { max: wide ? 36 : 46, color: "#5B5268" }); } else words(c, a.head, bx + pad, by + bh - pad - (wide ? 30 : 42), bw - pad * 2, 54, { max: wide ? 34 : 46, min: 24, color: C.teal2 });
    small(c, ADDRESS, wide ? s.x : tall ? w / 2 : 64, wide ? h - 38 : tall ? floor + 22 : h - 48, C.ink, wide ? 22 : 26, tall ? "center" : "left"); void q;
  },
  /** Mine is on the board. Yours is an empty space. */
  board(c, a, f, w, h, t) {
    const s = SAFE[f], wide = f === "wide", tall = f === "tall", night = "#1C1626";
    pixels(c, w, h, 6, (g, W, H) => { rect(g, night, 0, 0, W, H); for (let i = 0; i < 90; i++) { const lit = t === undefined || Math.floor(t / 240 + i) % 5; if (lit) rect(g, ["#3B2F57", "#4A3D6B", "#2B2145"][i % 3], (i * 97) % W, (i * 61) % H, i % 7 ? 1 : 2, i % 7 ? 1 : 2); } confetti(g, W, H, t); });
    const top = words(c, a.boast ?? a.head, s.x, s.y - 6, s.w, wide ? 118 : tall ? 220 : 210, { max: wide ? 70 : 108, min: 34, color: C.gold });
    const gap = wide ? 28 : 32, y = top.y + (wide ? 26 : 40), bh = s.y + s.h - y - (wide ? 44 : 60), bw = (s.w - gap) / 2, won = a.theirs === undefined || a.number >= a.theirs;
    for (const mine of [true, false]) {
      const x = s.x + (mine ? 0 : bw + gap), theirs = !mine && a.theirs !== undefined, full = mine || theirs;
      c.fillStyle = full ? C.paper : "#2B2145"; c.fillRect(x, y, bw, bh);
      if (!full) { c.fillStyle = "#6E6191"; const d = 20; for (let i = 0; i < bw; i += d * 2) { c.fillRect(x + i, y, Math.min(d, bw - i), 6); c.fillRect(x + i, y + bh - 6, Math.min(d, bw - i), 6); } for (let i = 0; i < bh; i += d * 2) { c.fillRect(x, y + i, 6, Math.min(d, bh - i)); c.fillRect(x + bw - 6, y + i, 6, Math.min(d, bh - i)); } }
      const lh = wide ? 54 : 74, label = mine ? a.who ?? "Me" : theirs ? "Them" : "You"; c.fillStyle = full ? (mine && won ? C.gold : "#DDD4C4") : "#3B2F57"; c.fillRect(x, y, bw, lh); words(c, label, x + 22, y + (wide ? 8 : 12), bw - 44, lh - 12, { max: wide ? 40 : 54, color: full ? C.ink : "#CFC5EE" });
      const iy = y + lh, ih = bh - lh;
      if (a.number) {
        const nh = ih * (tall ? 0.42 : wide ? 0.62 : 0.44), num = full ? String(mine ? a.number : a.theirs) : "?";
        const size = Math.min(nh * 1.05, wide ? 190 : 300), n = words(c, num, x, iy + (ih * (wide ? 0.62 : 0.52) - size) / 2 + (wide ? 4 : 0), bw, size * 1.1, { max: Math.round(size), color: full ? C.ink : "#6E6191", align: "center" });
        words(c, full ? a.under : "your turn", x + 16, n.y - (wide ? 4 : 0), bw - 32, 50, { max: wide ? 32 : 44, color: full ? "#5B5268" : "#CFC5EE", align: "center" });
        if (!wide) { if (mine) put(c, a, x + 20, iy + ih * 0.62, bw - 40, ih * 0.33, { t }); else if (!theirs) { c.globalAlpha = 0.5; put(c, a, x + 20, iy + ih * 0.62, bw - 40, ih * 0.33, { empty: true }); c.globalAlpha = 1; } }
      } else { c.globalAlpha = mine ? 1 : 0.55; put(c, a, x + 24, iy + 14, bw - 48, ih * (wide ? 0.94 : 0.72), { empty: !mine, t: mine ? t : undefined }); c.globalAlpha = 1; if (!wide) words(c, mine ? a.got ?? "got it" : "not yet", x + 20, iy + ih * 0.8, bw - 40, ih * 0.18, { max: 50, min: 26, color: mine ? "#5B5268" : "#CFC5EE", align: "center" }); }
    }
    small(c, ADDRESS, s.x, s.y + s.h - (wide ? 24 : 28), "#CFC5EE", wide ? 22 : 26);
  },
  /** You, as Pim sees you, with the thing pinned on. */
  portrait(c, a, f, w, h, t) {
    const s = SAFE[f], wide = f === "wide", tall = f === "tall", m = a.mind ?? (a.kind === "boss" ? a.boss : undefined), ground = "#F3D9A4";
    c.fillStyle = ground; c.fillRect(0, 0, w, h);
    for (let y = 24; y < h; y += 56) for (let x = 24 + ((y / 56) % 2 | 0) * 28; x < w; x += 56) { c.fillStyle = "#DDBB80"; c.fillRect(x, y, 4, 4); }
    const pw = wide ? 640 : tall ? w : w, ph = wide ? h : tall ? 720 : Math.round(h * 0.56);
    if (m && wide) { const [b] = make(BW, BH); boss(b, m.id); const y = (h - BH * 7) / 2; c.fillStyle = C.ink; c.fillRect(s.x - 8, y, BW * 7 + 16, BH * 7); c.fillRect(s.x, y - 8, BW * 7, BH * 7 + 16); c.imageSmoothingEnabled = false; c.drawImage(b, s.x, y, BW * 7, BH * 7); } else if (m) { const [b] = make(BW, BH); boss(b, m.id); const k = Math.max(pw / BW, ph / BH), up = t === undefined ? 0 : Math.round(Math.sin(t / 320) * 3) * 2; c.save(); c.beginPath(); c.rect(0, 0, pw, ph); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(b, (pw - BW * k) / 2, (ph - BH * k) / 2 - up, BW * k, BH * k + 8); c.restore(); } else { const [b, g] = make(Math.ceil(pw / 10), Math.ceil(ph / 10)); rect(g, "#BFE3DC", 0, 0, b.width, b.height); pim(g, b.width / 2, b.height + 2, { mood: "happy", k: wide ? 1.6 : 2, hat: a.hat, t: t ?? 9000 }); c.imageSmoothingEnabled = false; c.drawImage(b, 0, 0, b.width * 10, b.height * 10); }
    if (t !== undefined) pixels(c, w, h, 6, (g, W, H) => { confetti(g, W, H, t); });
    c.fillStyle = C.ink; if (!wide) c.fillRect(0, ph, w, 8); else if (!m) c.fillRect(pw, 0, 8, h);
    if (a.kind !== "boss") put(c, a, wide ? (m ? s.x + 510 : pw - 210) : w - (tall ? 380 : 300), ph - (wide ? (m ? 290 : 250) : tall ? 240 : 190), wide ? 180 : 240, wide ? 220 : 250, { t });
    const x = wide ? (m ? s.x + BW * 7 + 44 : pw + 44) : s.x, tw = wide ? w - x - 44 : s.w - (a.kind !== "boss" && !tall ? 220 : 0), bottom = s.y + s.h - 40;
    let y = wide ? s.y : ph + (tall ? 36 : 40);
    y = words(c, a.kind === "boss" ? (a.who ? `${a.who} is` : "Turns out I'm") : a.who ?? (m ? "From the desk of" : "Look what I did"), x, y, tw, 60, { max: wide ? 36 : 44, color: "#5B4A33" }).y + 4;
    y = words(c, a.kind === "boss" ? a.head : m ? m.name : a.number ? `${a.number} ${a.under}` : a.head, x, y, a.kind === "boss" && !wide ? s.w : tw, wide ? 170 : tall ? 150 : 200, { max: wide ? 80 : 128, min: 40 }).y + 12;
    if (a.kind !== "boss" && (m || a.number)) y = words(c, a.number && m ? `${a.head}: ${a.number} ${a.under}` : a.head, x, y, wide ? tw : s.w, wide ? 110 : 120, { max: wide ? 38 : 52, min: 26, color: "#157A72" }).y + 8;
    words(c, a.kind === "boss" ? a.boss.says : a.say, x, y, wide ? tw : s.w, bottom - y - 10, { max: wide ? 32 : f === "square" ? 38 : 48, min: 22, font: SANS, weight: 500, lead: 1.22, color: "#3B3348" });
    small(c, ADDRESS, x, s.y + s.h - 22, "#5B4A33", wide ? 20 : 24);
  },
  /** One color, one thing, one line. */
  plain(c, a, f, w, h, t) {
    const s = SAFE[f], wide = f === "wide", tall = f === "tall", ink = on(a.color), dim = light(a.color) ? "rgba(28,22,38,.72)" : "rgba(251,246,233,.8)";
    c.fillStyle = a.color; c.fillRect(0, 0, w, h);
    if (t !== undefined) pixels(c, w, h, 6, (g, W, H) => confetti(g, W, H, t, [ink]));
    const big = a.number ?? a.head;
    if (wide) { put(c, a, s.x, s.y, 400, s.h - 60, { t, edge: a.kind === "boss" }); const x = s.x + 440, tw = s.w - 440, e = words(c, big, x, a.number ? s.y + 70 : s.y + 110, tw, 250, { max: a.number ? 250 : 116, min: 44, color: ink, lead: 0.92 }); words(c, a.number ? `${a.under}. ${a.head}` : a.short ?? a.say, x, e.y + 14, tw, 150, { max: 46, min: 26, color: ink }); return small(c, ADDRESS, x, s.y + s.h - 22, dim, 20); }
    const eh = s.h * (tall ? 0.44 : 0.48); put(c, a, s.x + 40, s.y + 10, s.w - 80, eh, { t, edge: a.kind === "boss" });
    const e = words(c, big, s.x, s.y + eh + 50, s.w, a.number ? 260 : 230, { max: a.number ? 260 : 132, min: 50, color: ink, align: "center", lead: 0.92 });
    words(c, a.number ? `${a.under}. ${a.head}` : a.short ?? a.say, s.x + 40, e.y + 20, s.w - 80, s.y + s.h - e.y - 80, { max: 60, min: 30, color: ink, align: "center" });
    small(c, ADDRESS, w / 2, s.y + s.h - 26, dim, 24, "center");
  },
};
/** Draws an achievement in one of the five styles, at one of the sizes. */
export function poster(canvas, a, { style = "clean", format = "post", t } = {}) {
  const { w, h } = SIZES[format], c = canvas.getContext("2d");
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
  DRAW[style](c, a, format, w, h, t);
  return canvas;
}
/** Before the first drawing, or the words come out in the wrong letters. */
export const fonts = () => Promise.all([`40px "Jersey 20"`, `500 40px "Inter Tight"`, `600 40px "Inter Tight"`, `400 40px "Inter Tight"`, `500 24px "IBM Plex Mono"`].map((f) => document.fonts?.load(f).catch(() => {})));

/** The thing on its own, as a file that stays sharp at any size. It's made of rectangles, so it's a list of rectangles. */
export function emblemSvg(a, title) {
  const out = [], fake = (w, h) => { const g = { fillStyle: "", fillRect: (x, y, w2, h2) => w2 > 0 && h2 > 0 && out.push(`<rect x="${x}" y="${y}" width="${w2}" height="${h2}" fill="${g.fillStyle}"/>`), save() {}, restore() {} }; return { width: w, height: h, getContext: () => g }; };
  let w = 41, h = a.stars === undefined ? 41 : 50;
  if (a.medal ?? a.badge) { const c = fake(30, 36); medal(c, a.medal ?? a.badge, true); [w, h] = [30, 36]; } else if (a.cert) { [w, h] = [42, 50]; seal(fake(w, h).getContext(), 21, 19, a.cert.paper, 1, a.cert.done); } else if (a.kind === "boss") return; else sticker(fake(w, h).getContext(), a);
  const esc = (s) => String(s).replace(/[&<>"]/g, (x) => `&#${x.charCodeAt(0)};`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 8}" height="${h * 8}" shape-rendering="crispEdges" role="img"><title>${esc(title)}</title>${out.join("")}</svg>\n`;
}
