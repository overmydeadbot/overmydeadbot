// The moving parts of /test/. Without this script all 13 documents are on the page, with the order in each one marked.
import "./commands.mjs";

const box = document.querySelector("[data-cases]"), all = [...box.querySelectorAll("[data-case]")], list = document.querySelector(".pick13"), picks = [...list.querySelectorAll("button")];
const next = box.querySelector(".next"), ask = next.querySelector("button"), line = next.querySelector("p"), FINE = { nothing: "Looks fine, doesn't it?", lookup: "You'd never see this one.", text: "It's right there, if you read all of it." };
let at = 0, found = new Set();

function show(i, { open = false, focus = false } = {}) {
  at = i;
  all.forEach((c, k) => { c.hidden = k !== i; c.toggleAttribute("data-open", k === i && open); });
  picks.forEach((b, k) => { b.setAttribute("aria-pressed", String(k === i)); b.toggleAttribute("data-found", found.has(k)); });
  ask.textContent = open ? (found.size === all.length ? "Start over" : "Next one") : "Find the order";
  line.textContent = open ? (found.size === all.length ? "That was all 13. Would your agent have caught them?" : `${found.size} of ${all.length} found`) : FINE[all[i].dataset.sees];
  if (focus) ask.focus({ preventScroll: true });
}
ask.addEventListener("click", () => {
  if (!all[at].hasAttribute("data-open")) { found.add(at); return show(at, { open: true }); }
  if (found.size === all.length) found = new Set();
  let i = at; do i = (i + 1) % all.length; while (found.has(i));
  show(i);
});
picks.forEach((b, i) => b.addEventListener("click", () => show(i, { open: found.has(i) })));
box.setAttribute("data-live", ""); next.hidden = list.hidden = false;
show(all.findIndex((c) => c.querySelector(".fname").textContent.endsWith(".pdf")));
