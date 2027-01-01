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
  const $ = (q) => finder.querySelector(q), $$ = (q) => [...finder.querySelectorAll(q)];
  const box = $("input"), kinds = $$("[data-kind]"), wants = $$("[data-want]"), views = $$("[data-view]"), sort = $("[data-sort]"), found = $("[data-found]");
  const list = document.querySelector(".tiles"), tiles = [...list.children], none = document.querySelector(".none"), ask = none.querySelector("[data-ask]"), more = document.querySelector(".more"), FIRST = 8;
  const from = () => { const q = new URLSearchParams(location.search), one = (v, all) => (all.includes(v) ? v : ""); return { q: q.get("q") ?? "", kind: one(q.get("kind"), ["server", "app", "framework", "more"]), want: (q.get("only") ?? "").split(",").filter((w) => wants.some((b) => b.dataset.want === w)), sort: one(q.get("sort"), ["name", "new", "tools"]), view: one(q.get("view"), ["rows"]) }; };
  const at = from(); let short = matchMedia("(max-width:640px)").matches; // a phone starts with a few, and the rest is one tap away
  const ORDER = { "": () => 0, name: (a, b) => a.dataset.name.localeCompare(b.dataset.name), new: (a, b) => b.dataset.added.localeCompare(a.dataset.added), tools: (a, b) => b.dataset.tools - a.dataset.tools };
  const press = (list, on) => { for (const b of list) b.setAttribute("aria-pressed", String(on(b))); };
  const sift = (save = true) => {
    const words = at.q.toLowerCase().split(/\s+/).filter(Boolean), plain = !at.kind && !words.length && !at.want.length; let n = 0;
    for (const t of [...tiles].sort(ORDER[at.sort])) {
      const ok = (!at.kind || t.dataset.kind === at.kind) && at.want.every((w) => t.dataset.has.split(" ").includes(w)) && words.every((w) => t.dataset.q.includes(w));
      n += ok; t.hidden = !ok || (short && plain && n > FIRST); list.append(t);
    }
    more.hidden = !(short && plain && n > FIRST); none.hidden = n > 0; list.hidden = !n; ask.hidden = !words.length;
    if (!n && words.length) { const name = at.q.trim().slice(0, 80); ask.querySelector("b").textContent = name; ask.querySelector("a").href = `${ask.querySelector("a").href.split("&")[0]}&title=${encodeURIComponent(`Integration: ${name}`)}&what=${encodeURIComponent(name)}`; }
    found.textContent = plain ? "" : `${n} of ${tiles.length}`;
    press(kinds, (b) => b.dataset.kind === at.kind); press(wants, (b) => at.want.includes(b.dataset.want)); press(views, (b) => b.dataset.view === at.view);
    sort.value = at.sort; list.toggleAttribute("data-rows", at.view === "rows");
    if (!save) return;
    const q = new URLSearchParams(Object.entries({ q: at.q.trim(), kind: at.kind, only: at.want.join(","), sort: at.sort, view: at.view }).filter(([, v]) => v)).toString();
    history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`); // so the address can be sent to somebody
  };
  box.value = at.q;
  box.addEventListener("input", () => { at.q = box.value; sift(); });
  for (const b of kinds) b.addEventListener("click", () => { at.kind = b.dataset.kind; sift(); });
  for (const b of wants) b.addEventListener("click", () => { const w = b.dataset.want; at.want = at.want.includes(w) ? at.want.filter((x) => x !== w) : [...at.want, w]; sift(); });
  for (const b of views) b.addEventListener("click", () => { at.view = b.dataset.view; sift(); });
  sort.addEventListener("change", () => { at.sort = sort.value; sift(); });
  none.querySelector("[data-clear]").addEventListener("click", () => { Object.assign(at, { q: "", kind: "", want: [] }); box.value = ""; sift(); box.focus(); });
  more.addEventListener("click", () => { short = false; sift(); tiles[FIRST].querySelector("a").focus({ preventScroll: true }); });
  finder.hidden = false; sift(false);
  if (location.search && !location.hash) document.getElementById("all").scrollIntoView();
}
