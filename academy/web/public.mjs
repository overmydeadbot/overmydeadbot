// Draws the pictures on the pages other people can see: a certificate, and somebody's page.
import { C, pim, rect } from "./art.mjs";
import { boss } from "./bosses.mjs";
import { certificate, seal } from "./certificate.mjs";
import { medal } from "./medals.mjs";
import { course } from "./missions.mjs";
import { copy } from "./ui.mjs";
const data = JSON.parse(document.getElementById("data").textContent), $ = (id) => document.getElementById(id);
if (data.cert) { const c = $("certificate"), paint = () => certificate(c, course, data.cert, location.origin); Promise.all([document.fonts.load('40px "Jersey 20"'), document.fonts.load('500 40px "Inter Tight"')]).then(paint, paint); }
document.querySelectorAll("[data-medal]").forEach((c) => medal(c, course.badges.find((b) => b.id === c.dataset.medal), true));
document.querySelectorAll("[data-seal]").forEach((c) => seal(c.getContext("2d"), 21, 19, course.papers.find((p) => p.id === c.dataset.seal), 1));
if ($("poster")) { if (data.kind) boss($("poster"), data.kind); else { const c = $("poster"); c.width = 96; c.height = 64; const g = c.getContext("2d"); rect(g, C.sky2, 0, 0, 96, 64); rect(g, C.grass, 0, 44, 96, 20); pim(g, 48, 58, { mood: "happy", hat: data.hat }); } }
if ($("stamp")) { const g = $("stamp").getContext("2d"); rect(g, C.ink, 2, 0, 18, 22); rect(g, C.ink, 0, 2, 22, 18); rect(g, C.green, 2, 2, 18, 18); for (const [x, y] of [[5, 10], [6, 11], [7, 12], [8, 13], [9, 14], [10, 13], [11, 12], [12, 11], [13, 10], [14, 9], [15, 8]]) rect(g, C.white, x, y - 2, 2, 4); }
if ($("pim")) pim($("pim").getContext("2d"), 22, 50, { mood: "ask", hat: data.hat });
document.addEventListener("click", async (e) => { const b = e.target.closest("[data-copy]"); if (!b) return; const ok = await copy(b.dataset.copy), was = b.textContent; b.textContent = ok ? "Copied" : "Select it"; setTimeout(() => (b.textContent = was), 1800); });
