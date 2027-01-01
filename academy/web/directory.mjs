// The moving parts of /integrations/. Without this script everything is still on the page.

const wall = document.querySelector("[data-wall]");
if (wall) {
  const all = [...wall.querySelectorAll("[data-srv]")], tabs = wall.querySelector(".tabs"), flip = wall.querySelector(".flip"), sw = flip.querySelector("button"), read = flip.querySelector(".read");
  const D = { read: "only reads", change: "changes something", delete: "can delete or overwrite", none: "doesn't say" }, R = { runs: "runs", asks: "asks you first", hidden: "hidden from your agent" };
  const idle = () => { read.textContent = matchMedia("(hover:hover)").matches ? "Point at a block to see its name." : "Tap a block to see its name."; };
  const show = (k) => { all.forEach((s, i) => (s.hidden = i !== k)); [...tabs.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === k))); idle(); };
  all.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = s.dataset.name; b.addEventListener("click", () => show(i)); tabs.append(b); });
  sw.addEventListener("click", () => { const on = sw.getAttribute("aria-checked") !== "true"; sw.setAttribute("aria-checked", String(on)); wall.toggleAttribute("data-on", on); idle(); });
  const name = (e) => { const t = e.target.closest?.("i[data-n]"); if (!t) return; const on = wall.hasAttribute("data-on"); read.replaceChildren(Object.assign(document.createElement("b"), { textContent: t.dataset.n }), ` ${on ? R[t.dataset.r] : D[t.dataset.d]}`); };
  wall.addEventListener("pointerover", name); wall.addEventListener("pointerdown", name);
  wall.setAttribute("data-live", ""); tabs.hidden = flip.hidden = false; show(0);
}

const finder = document.querySelector("[data-finder]");
if (finder) {
  const box = finder.querySelector("input"), chips = [...finder.querySelectorAll("button")], tiles = [...document.querySelectorAll(".tile")], none = document.querySelector(".none"), more = document.querySelector(".more"), FIRST = 8;
  let kind = "", short = matchMedia("(max-width:640px)").matches; // a phone starts with a few, and the rest is one tap away
  const sift = () => {
    const words = box.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
    for (const t of tiles) { const ok = (!kind || t.dataset.kind === kind) && words.every((w) => t.dataset.q.includes(w)); n += ok; t.hidden = !ok || (short && !kind && !words.length && n > FIRST); }
    more.hidden = !(short && !kind && !words.length && n > FIRST);
    none.hidden = n > 0;
  };
  box.addEventListener("input", sift);
  for (const c of chips) c.addEventListener("click", () => { kind = c.dataset.kind; for (const x of chips) x.setAttribute("aria-pressed", String(x === c)); sift(); });
  more.addEventListener("click", () => { short = false; sift(); tiles[FIRST].querySelector("a").focus({ preventScroll: true }); });
  finder.hidden = false; sift();
}
