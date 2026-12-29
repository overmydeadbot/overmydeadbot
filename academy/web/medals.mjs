// Everything you can win: a sticker for each job, and medals on nine shelves. Hidden ones say nothing until they're yours.
import { award, starsOf } from "../engine/progress.mjs";
import { keep, tell } from "./api.mjs";
import { C, picture, rect } from "./art.mjs";
import { fit, frame as slab, SIZES, write } from "./card.mjs";
import { course, missions } from "./missions.mjs";
import { link, progress, save, sheetOver, sound, today } from "./shell.mjs";
import { shareThing } from "./share.mjs";
import { img } from "./stage.mjs";
import { button, h } from "./ui.mjs";

const shelfOf = (b) => course.shelves.find((s) => s.id === b.group);
/** A medal, 30 by 36: a ribbon, a disc in the color of its shelf, and a picture. Not won yet is a hole in the shape of one. */
export function medal(canvas, b, got) {
  canvas.width = 30; canvas.height = 36;
  const g = canvas.getContext("2d"), color = got ? shelfOf(b).color : "#D9D0BE", line = got ? C.ink : "#B5AA94", face = got ? C.paper : "#E9E2D2";
  for (const [x, d] of [[8, -1], [17, 1]]) for (let i = 0; i < 12; i++) { rect(g, line, x + (d * i) / 4 - 1, 23 + i, 7, 1); if (i < 11) rect(g, i % 6 > 3 ? face : color, x + (d * i) / 4, 23 + i, 5, 1); }
  const disc = (c, r) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r + r * 0.8 - y * y)); rect(g, c, 15 - w, 14 + y, w * 2 + 1, 1); } };
  disc(line, 14); disc(color, 13); disc(line, 11); disc(face, 10);
  if (got) { rect(g, "rgba(255,255,255,.6)", 7, 5, 5, 1); rect(g, "rgba(255,255,255,.6)", 5, 7, 1, 4); picture(g, b.picture, 11, 10, 1); }
  else for (const [x, y, w] of [[13, 10, 5], [17, 11, 2], [15, 13, 3], [14, 14, 2], [14, 17, 2]]) rect(g, line, x, y, w, 2);
  return canvas;
}
const show = (b, got) => medal(h("canvas", { class: "medal", "aria-hidden": "true" }), b, got);
const when = (d) => new Date(`${d}T12:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** What you just won, wherever you won it. */
export const gains = (won) => won.map((b) => h("p", { class: "gain" }, show(b, true), h("span", {}, h("b", {}, b.name), b.says)));
/** After something that isn't a job. Saves, and gives back what's new. */
export function collect() {
  const got = award(progress, course, missions, today());
  if (got.gained.length) save(got.progress);
  for (const b of got.gained) tell("badge", b.id);
  keep();
  return got.gained;
}

function medalCard(canvas, { b, who }, format) {
  const { w, h: H } = SIZES[format], c = canvas.getContext("2d"), wide = format === "wide", tall = format === "tall";
  if (canvas.width !== w || canvas.height !== H) { canvas.width = w; canvas.height = H; }
  const { color } = shelfOf(b);
  c.fillStyle = C.paper; c.fillRect(0, 0, w, H); c.fillStyle = color; c.fillRect(0, 0, wide ? w * 0.38 : w, wide ? H : H * 0.52);
  const m = medal(document.createElement("canvas"), b, true), k = Math.floor((wide ? H * 0.62 : H * 0.36) / 36), mx = wide ? w * 0.19 - 15 * k : w / 2 - 15 * k, my = wide ? (H - 56) / 2 - 18 * k : H * 0.27 - 18 * k;
  c.imageSmoothingEnabled = false; c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(mx - 2 * k, my - 2 * k, 34 * k, 40 * k); c.drawImage(m, mx, my, 30 * k, 36 * k);
  const x = wide ? w * 0.38 + 50 : 64, tw = w - x - 50, fh = wide ? 56 : tall ? 86 : 76, fy = tall ? H - 230 : H - fh;
  let y = wide ? 90 : H * 0.52 + 44;
  y = write(c, { size: wide ? 34 : 42, lines: [who ? `${who} won` : "I won a medal"] }, x, y, "#5B5268") + 8;
  y = write(c, fit(c, b.name, tw, wide ? 190 : 200, wide ? 84 : 100), x, y) + 16;
  write(c, fit(c, b.says, tw, wide ? 150 : 150, wide ? 38 : 46, 26), x, y, "#3B3348");
  c.fillStyle = C.ink; c.fillRect(0, fy, w, fh); write(c, { size: wide ? 34 : tall ? 50 : 42, lines: ["Can You Trust Your Agent?  overmydeadbot.com/play"] }, wide ? 40 : 64, fy + (wide ? 10 : 16), C.gold);
}
const shareMedal = (b) => shareThing({ title: "Show somebody", path: "/play/", what: `won-${b.id}`.slice(0, 40), says: "It's a medal from a game. The link starts the game, and has nothing about you in it.", text: `New medal: ${b.name.replace(/[.?!]$/, "")}. ${b.says} It's from a game where you give an AI assistant a job and find out what it does with it:`, file: `medal-${b.id}`, draw: (canvas, _, format) => medalCard(canvas, { b, who: progress.name || undefined }, format), show: { line: b.name, type: { name: b.says } } });

function look(b) {
  const got = progress.badges[b.id];
  sound("tap");
  sheetOver("book one", b.name, got || !b.hidden ? b.name : "A hidden one", h("div", { class: "leaf" }, h("div", { class: "prize" }, show(b, !!got), h("div", {}, h("p", { class: "how" }, got || !b.hidden ? b.says : "It happens when you do something most people wouldn't. No hints. All right, one: be curious."), h("p", { class: "small" }, got ? `Yours since ${when(got)}. ${shelfOf(b).name}.` : `Not yours yet. ${shelfOf(b).name}.`), got && h("div", { class: "row" }, button([img("plane", 2), "Show somebody"], "key", () => shareMedal(b), { "data-do": "share-medal" }))))));
}
/** Stickers and shelves, for one place or all of them. */
export function collection(ms, fresh = []) {
  const have = course.badges.filter((b) => progress.badges[b.id]).length;
  const sticker = (m) => { const p = progress.missions[m.id], n = p ? starsOf(p.best) : 0; return h("li", {}, link([img(p ? (m.picture ?? "star") : "lock", 3), h("span", { class: "pips", "aria-hidden": "true" }, [1, 2, 3].map((i) => h("i", { "data-on": i <= n ? "1" : undefined })))], `/play/${m.id}/`, "sticker", { "data-n": p ? String(n) : undefined, title: m.title, "aria-label": `${m.title}. ${p ? `${p.best} of 100, ${n} of 3 stars` : "Not played yet"}` })); };
  return [h("section", { class: "winnings" }, h("h2", {}, "Stickers", h("small", {}, `${ms.filter((m) => progress.missions[m.id]).length} of ${ms.length}`)), h("ul", { class: "stickers" }, ms.map(sticker))),
    h("section", { class: "winnings all" }, h("h2", {}, "Medals", h("small", {}, `${have} of ${course.badges.length}`)), h("div", { class: "boards" }, course.shelves.map((s) => {
      const bs = course.badges.filter((b) => b.group === s.id);
      return h("div", { class: "board" }, h("h3", {}, s.name), h("ul", { class: "medals" }, bs.map((b) => { const got = progress.badges[b.id], shown = got || !b.hidden; return h("li", {}, button([show(b, !!got), h("span", {}, shown ? b.name : "?"), fresh.includes(b) && h("em", {}, "New")], "", () => look(b), { "data-got": got ? "yes" : undefined, "data-badge": b.id, "aria-label": shown ? `${b.name}${got ? ", yours" : ", not yours yet"}` : "A hidden one" })); })));
    })))];
}
