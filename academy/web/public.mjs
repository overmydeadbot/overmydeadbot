// Draws the pictures on the two pages other people can see.
import { C, pim, rect } from "./art.mjs";
import { certificate } from "./certificate.mjs";
import { medal } from "./medals.mjs";
import { course } from "./missions.mjs";
const data = JSON.parse(document.getElementById("data").textContent);
if (data.cert) { const c = document.getElementById("certificate"), paint = () => certificate(c, course, data.cert, location.origin); Promise.all([document.fonts.load('40px "Jersey 20"'), document.fonts.load('500 40px "Inter Tight"')]).then(paint, paint); }
document.querySelectorAll("[data-medal]").forEach((c) => medal(c, course.badges.find((b) => b.id === c.dataset.medal), true));
const p = document.getElementById("pim");
if (p) { const g = p.getContext("2d"); rect(g, "#BFE3DC", 0, 0, 44, 56); rect(g, C.grass2, 0, 46, 44, 10); pim(g, 22, 50, { mood: "happy", hat: data.hat }); }
