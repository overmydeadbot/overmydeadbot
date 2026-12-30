// What the teaching pages do with JavaScript on: show the one plan you picked, draw the people, and turn the slides. Nothing is saved or sent.
import { person, pim } from "/play/web/art.mjs";

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
for (const c of $$("[data-face]")) person(c.getContext("2d"), 15, 37, c.dataset.face);
for (const c of $$("[data-pim]")) pim(c.getContext("2d"), 25, 48, { mood: c.dataset.pim, dir: -1 });
for (const b of $$("[data-print]")) { b.hidden = false; b.addEventListener("click", () => print()); }

// ---- pick your people and your minutes. The plan you're on is in the address, so you can keep it or send it to somebody
const form = $(".picker");
if (form) {
  const ids = $$(".plan").map((p) => p.id);
  const show = () => { const id = `${form.elements.who.value}-${form.elements.long.value}`; $$(".plan").forEach((p) => { p.hidden = p.id !== id; }); return id; };
  const read = () => { const id = location.hash.slice(1); if (!ids.includes(id)) return show(); [form.elements.who.value, form.elements.long.value] = id.split("-"); show(); };
  form.hidden = false;
  $(".every").hidden = true;
  form.addEventListener("change", () => history.replaceState({}, "", `#${show()}`));
  addEventListener("hashchange", read);
  read();
  // Coming back from the slides, start at the plan and not at the top
  if (ids.includes(location.hash.slice(1))) requestAnimationFrame(() => document.getElementById(location.hash.slice(1)).scrollIntoView());
}

// ---- the slides
const deck = $(".deck");
if (deck) {
  document.documentElement.classList.add("js");
  const slides = $$(".slide", deck), bar = $(".turns");
  let at = 0;
  const go = (n) => {
    at = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((s, i) => s.classList.toggle("now", i === at));
    $("span", bar).textContent = `${at + 1} of ${slides.length}`;
    $("[data-go='-1']", bar).disabled = !at; $("[data-go='1']", bar).disabled = at === slides.length - 1;
    history.replaceState({}, "", `#${at + 1}`);
  };
  const act = (a) => {
    if (a === "notes") $("[data-go=notes]", bar).setAttribute("aria-pressed", String(deck.classList.toggle("noted")));
    else if (a === "full") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    else if (a === "print") print();
    else go(at + Number(a));
  };
  bar.hidden = false;
  bar.addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) act(b.dataset.go); });
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const a = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1, n: "notes", f: "full" }[e.key] ?? (e.key === " " && !/^(BUTTON|A)$/.test(e.target.tagName) ? 1 : undefined);
    if (a !== undefined) { e.preventDefault(); act(a); }
  });
  addEventListener("hashchange", () => go(Number(location.hash.slice(1)) - 1 || 0));
  go(Number(location.hash.slice(1)) - 1 || 0);
}
