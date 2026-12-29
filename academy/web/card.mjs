// The picture you can save. Drawn in the browser, so nobody else sees your score unless you send it.
import { bush, C, centered, meadow, pim, raccoon, rect, text, textWidth, tree } from "./art.mjs";

export function card(canvas, s, course) {
  const c = canvas.getContext("2d"), k = 4, small = document.createElement("canvas");
  small.width = 300; small.height = 158;
  const g = small.getContext("2d"), good = s.score >= 75;
  meadow(g, 300, 158, 74, 9000, { calm: true, dusk: !good });
  tree(g, 14, 96); tree(g, 286, 92); if (!good) raccoon(g, 279, 138, { dir: -1, carry: "money", k: 1 }); bush(g, 268, 140, 1.4);
  pim(g, 232, 148, { mood: good ? "happy" : "oops", k: 2, hat: s.complete && s.score >= 90, carry: undefined });
  const out = (t, x, y, col, z) => { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2]]) text(g, t, x + a * Math.min(z, 2), y + b * Math.min(z, 2), C.ink, z); text(g, t, x, y, col, z); };
  text(g, course.title, 14, 13, C.ink, 1);
  out(String(s.score), 14, 28, C.white, 11);
  out("OUT OF 100", 18 + textWidth(s.score, 11), 73, C.white, 1);
  rect(g, C.ink, 12, 98, 166, 34); rect(g, C.paper, 13, 99, 164, 32);
  const z = textWidth(s.type.name, 2) > 152 ? 1 : 2;
  text(g, s.type.name, 19, z === 2 ? 105 : 107, C.ink, z);
  text(g, s.type.says.length > 38 ? s.type.says.split(". ")[0].replace(/[.,].*$/, "") + "." : s.type.says, 19, 120, C.ink, 1);
  text(g, `OVERMYDEADBOT.COM/PLAY${s.complete ? "" : `  ${s.played} OF ${s.of} JOBS`}`, 14, 144, C.ink, 1);
  c.imageSmoothingEnabled = false;
  c.drawImage(small, 0, 0, 300, 157.5, 0, 0, 300 * k, 157.5 * k);
}
export const cardFile = (canvas) => new Promise((r) => canvas.toBlob(r, "image/png"));
