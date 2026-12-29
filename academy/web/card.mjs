// The picture you can save. Drawn in your browser, so nobody else sees it unless you send it.
import { bush, C, meadow, pim, raccoon, rect, shed, tree } from "./art.mjs";

export const SIZES = { tall: { w: 1080, h: 1920, label: "Story", k: 6 }, post: { w: 1080, h: 1350, label: "Post", k: 5 }, square: { w: 1080, h: 1080, label: "Square", k: 5 }, wide: { w: 1200, h: 630, label: "Wide", k: 4 } };
export const PX = '"Jersey 20","Trebuchet MS",sans-serif';

/** Break a line to fit a width, and shrink it until it fits a height too. */
export function fit(c, words, w, h, max, min = 26) {
  for (let size = max; ; size -= 2) {
    c.font = `${size}px ${PX}`;
    const out = [""];
    for (const x of words.split(" ")) { const next = out.at(-1) ? `${out.at(-1)} ${x}` : x; if (c.measureText(next).width > w && out.at(-1)) out.push(x); else out[out.length - 1] = next; }
    if ((out.length * size * 1.04 <= h && out.every((l) => c.measureText(l).width <= w)) || size <= min) return { size, lines: out };
  }
}
export const write = (c, f, x, y, color = C.ink) => { c.font = `${f.size}px ${PX}`; c.fillStyle = color; c.textBaseline = "top"; f.lines.forEach((l, i) => c.fillText(l, x, y + i * f.size * 1.04)); return y + f.lines.length * f.size * 1.04; };
export const frame = (c, x, y, w, h, fill = C.paper, e = 6) => { c.fillStyle = C.ink; c.fillRect(x, y - e, w, h + e * 2); c.fillRect(x - e, y, w + e * 2, h); c.fillStyle = fill; c.fillRect(x, y, w, h); };

/**
 * r is what there is to show:
 *   title, line, score, type { name, says }, facts [{ big, small, bad }], good, picture, hat, who, tag
 * or, for a link preview, title, line, plain and good: a line and an invitation, with no score
 * t is the time in the moving version. Without it, it's a still
 */
export function card(canvas, r, format = "wide", t) {
  const { w, h, k } = SIZES[format], c = canvas.getContext("2d"), tall = format === "tall", wide = format === "wide";
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const W = Math.ceil(w / k), H = Math.ceil(h / k), small = document.createElement("canvas"), g = small.getContext("2d"), live = t !== undefined, T = t ?? 9000;
  small.width = W; small.height = H;
  const hz = Math.round(H * (tall ? 0.62 : wide ? 0.55 : 0.6)), up = live && Math.floor(T / 260) % 2;
  meadow(g, W, H, hz, T, { calm: !live, dusk: !r.good });
  if (tall) { tree(g, 14, hz + 16); shed(g, W - 26, hz + 20, { w: 34, h: 22, roof: C.you }); bush(g, 34, H - 62, 1.4); }
  else if (wide) { tree(g, W - 14, hz + 10); shed(g, W - 92, hz + 12, { w: 28, h: 18, roof: C.red }); } else { tree(g, 12, hz + 12); tree(g, W - 60, hz + 8); }
  const px = wide ? W - 56 : tall ? W / 2 : W - 40, py = H - (tall ? 44 : wide ? 12 : 22), pk = 2;
  const chase = live ? ((T / 14) % (W + 120)) - 60 : tall ? W - 38 : wide ? W - 14 : 24;
  if (!r.good) raccoon(g, chase, py + (live ? 6 : 2), { t: T, walk: live, dir: live ? 1 : -1, k: tall ? 2 : 1, carry: r.picture ?? "money" });
  pim(g, px, py - up, { t: T, mood: r.good ? "happy" : "oops", k: pk, hat: r.hat, carry: r.good ? r.picture : undefined });
  if (live && r.good) for (let i = 0; i < 34; i++) rect(g, [C.gold, C.red, C.you, C.green, C.pink][i % 5], (i * 53 + T / 30) % W, (i * 31 + T / 14) % H, 2, 2);
  c.imageSmoothingEnabled = false;
  c.drawImage(small, 0, 0, w, h);

  // the words
  const pad = wide ? 40 : 64, inner = wide ? 760 : w - pad * 2;
  let y = tall ? 150 : wide ? 34 : 44;
  const head = { size: wide ? 34 : 44, lines: [r.tag ?? "Can You Trust Your AI Agent?"] };
  c.font = `${head.size}px ${PX}`;
  const hw = c.measureText(head.lines[0]).width + 28;
  c.fillStyle = C.ink; c.fillRect(pad - 6, y - 4, hw, head.size + 12);
  write(c, head, pad + 8, y, C.gold);
  y += head.size + (wide ? 24 : 34);

  const stats = r.plain ? 30 : wide ? 104 : 128, brand = wide ? 58 : 84;
  const room = tall ? 480 : wide ? h - y - stats - brand - 76 : 330;
  const said = fit(c, r.line, inner - 60, room - (wide ? 74 : 110), tall ? 92 : wide ? 62 : 74);
  const bh = Math.min(room, said.lines.length * said.size * 1.04 + (wide ? 92 : 128));
  frame(c, pad, y, inner, bh);
  // a corner of the bubble, pointing at Pim
  c.fillStyle = C.ink; for (let i = 0; i < 5; i++) c.fillRect((wide ? pad + inner : pad + inner * (tall ? 0.52 : 0.72)) + (wide ? i * 6 - 6 : i * 4), (wide ? y + bh - 70 : y + bh) + i * (wide ? 6 : 8), wide ? 14 : 44 - i * 8, wide ? 40 - i * 7 : 14);
  c.fillStyle = C.paper; for (let i = 0; i < 4; i++) c.fillRect((wide ? pad + inner : pad + inner * (tall ? 0.52 : 0.72)) + (wide ? i * 6 - 8 : i * 4 + 6), (wide ? y + bh - 64 : y + bh - 8) + i * (wide ? 6 : 8), wide ? 10 : 32 - i * 8, wide ? 28 - i * 6 : 10);
  write(c, said, pad + 30, y + 24);
  write(c, fit(c, r.title, inner - 60, 60, wide ? 30 : 40), pad + 30, y + bh - (wide ? 48 : 62), C.teal2);
  y += bh + (wide ? 26 : tall ? 50 : 46);

  // the score, and what it cost
  if (r.plain) { const f = fit(c, r.plain, inner - 60, 60, 46); c.font = `${f.size}px ${PX}`; frame(c, pad, h - 100, c.measureText(r.plain).width + 56, 62, C.gold, 5); return void write(c, f, pad + 28, h - 94); }
  const facts = [{ big: String(r.score), small: "out of 100", main: true }, ...r.facts.slice(0, wide || tall ? 3 : 2)];
  const across = wide ? inner : inner * 0.7, cw = tall ? inner / 2 : across / Math.max(wide ? 3 : 2, facts.length);
  facts.forEach((f, i) => {
    const x = pad + (tall ? i % 2 : i) * cw, yy = y + (tall ? Math.floor(i / 2) * (stats + 22) : 0), bw = cw - 18;
    frame(c, x, yy, bw, stats, f.main ? C.gold : f.bad ? "#FF9C8F" : "#8FD98A", 5);
    write(c, fit(c, f.big, bw - 28, wide ? 58 : 74, wide ? 60 : 78), x + 16, yy + 8);
    write(c, fit(c, f.small, bw - 28, wide ? 32 : 38, wide ? 26 : 34, 16), x + 16, yy + stats - (wide ? 34 : 42));
  });
  y += (tall ? Math.ceil(facts.length / 2) * (stats + 22) : stats + (wide ? 18 : 32));

  // what kind of boss, and where to try it
  const boss = bossLine(r.type, r.who);
  if (wide) { frame(c, pad, h - 62, inner, 40, C.ink, 0); write(c, fit(c, `${boss}.  overmydeadbot.com/play`, inner - 30, 40, 32), pad + 14, h - 60, C.white); }
  else {
    frame(c, pad, y, tall ? inner - 18 : inner * 0.7 - 18, tall ? 150 : 128, C.white);
    const z = tall ? inner - 18 : inner * 0.7 - 18;
    const z2 = write(c, fit(c, boss, z - 48, 56, 52), pad + 24, y + 14);
    write(c, fit(c, r.type.says, z - 48, tall ? 74 : 56, 32, 22), pad + 24, z2 + 4, "#5B5268");
    c.fillStyle = C.ink; c.fillRect(0, h - (tall ? 230 : 76), w, tall ? 86 : 76);
    write(c, { size: tall ? 56 : 48, lines: ["Your turn: overmydeadbot.com/play"] }, pad, h - (tall ? 218 : 64), C.gold);
  }
}
/** The kind of boss, as a sentence. Most of them start with The. These three don't. */
const SAID = { "open-house": ["You run an open house", "runs an open house"], steady: ["You have steady hands", "has steady hands"], "first-week": ["It's your first week on the job", "is in the first week on the job"] };
export const bossLine = (type, who) => { const [you, they] = SAID[type.id] ?? [`You're ${type.name.replace(/^The/, "the")}`, `is ${type.name.replace(/^The/, "the")}`]; return who ? `${who} ${they}` : you; };
export const cardFile = (canvas, type = "image/png") => new Promise((r) => canvas.toBlob(r, type, 0.92));

/** The same card, moving for a few seconds. Only where the browser can record a canvas. */
export const canMove = () => typeof MediaRecorder !== "undefined" && !!HTMLCanvasElement.prototype.captureStream;
export async function moving(draw, ms = 4200) {
  const canvas = document.createElement("canvas");
  draw(canvas, 0);
  // MP4 first: it's what phones and most sites take. Some browsers only make WebM
  const type = ["video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((x) => MediaRecorder.isTypeSupported(x));
  const rec = new MediaRecorder(canvas.captureStream(24), { mimeType: type, videoBitsPerSecond: 5e6 }), bits = [];
  rec.ondataavailable = (e) => e.data.size && bits.push(e.data);
  const end = new Promise((ok) => (rec.onstop = ok));
  rec.start();
  const from = performance.now();
  await new Promise((ok) => { const step = () => { const t = performance.now() - from; draw(canvas, t); t < ms ? setTimeout(step, 40) : ok(); }; step(); });
  rec.stop();
  await end;
  return new Blob(bits, { type: type.split(";")[0] });
}
