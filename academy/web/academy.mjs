// The academy page is plain HTML. This draws the pictures and lights up what you've done.
import { starsOf, restore } from "../engine/progress.mjs";
import { C, door, picture, pim, raccoon, rect } from "./art.mjs";
import { missions, workshop } from "./missions.mjs";
import { img } from "./stage.mjs";

const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
let saved = null;
try { saved = localStorage.getItem("omdb.play"); } catch { /* private window */ }
const p = restore(saved, missions);

for (const a of document.querySelectorAll("a.door")) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), id = a.dataset.id;
  c.width = 40; c.height = 57; c.className = "px"; c.setAttribute("aria-hidden", "true");
  const best = p.missions[id]?.best, done = id === "night" ? p.night > 0 : id === "workshop" ? p.workshop.length > 0 : best !== undefined;
  const paint = (open) => { g.clearRect(0, 0, 40, 57); door(g, 20, 56, open ? 2 : 1, { color: a.dataset.color, pic: a.dataset.pic, w: 36, h: 54 }); };
  paint(done);
  a.prepend(c);
  for (const [on, open] of [["pointerenter", true], ["focus", true], ["pointerleave", done], ["blur", done]]) a.addEventListener(on, () => paint(open));
  const got = document.createElement("span");
  got.className = "got";
  if (id === "night") got.textContent = p.night ? `Best: ${p.night}` : "Endless";
  else if (id === "workshop") got.textContent = `${p.workshop.length}/${workshop.endings.length} endings`;
  else {
    const n = starsOf(best ?? 0);
    got.setAttribute("role", "img"); got.setAttribute("aria-label", best === undefined ? "Not played yet" : `${n} of 3 stars`);
    for (let i = 0; i < 3; i++) { const s = img("star", 2); if (i >= n) s.classList.add("dim"); got.append(s); }
  }
  a.append(got);
}
for (const e of document.querySelectorAll("[data-img]")) e.prepend(img(e.dataset.img, 2));

// Pim waits by the first door you haven't opened.
const next = [...document.querySelectorAll("a.door")].find((a) => (a.dataset.id === "workshop" ? !p.workshop.length : a.dataset.id === "night" ? false : !p.missions[a.dataset.id]));
const cast = document.createElement("canvas"), g = cast.getContext("2d");
cast.width = 50; cast.height = 50; cast.className = "px pim"; cast.setAttribute("aria-hidden", "true");
(next ?? document.querySelector("a.door")).closest("li").after(Object.assign(document.createElement("li"), { className: "waiting" }));
document.querySelector(".waiting").append(cast, Object.assign(document.createElement("span"), { className: "says", textContent: next ? "← This door next!" : "You opened all of them!" }));
const thief = document.querySelector("canvas.thief")?.getContext("2d");
const draw = (t) => {
  g.clearRect(0, 0, 50, 50); pim(g, 25, 48, { t, mood: "happy" });
  if (thief) { thief.clearRect(0, 0, 44, 40); raccoon(thief, 24, 38, { t, dir: -1 }); }
  if (!still) setTimeout(() => requestAnimationFrame(draw), 90);
};
draw(0);
