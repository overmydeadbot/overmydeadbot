// Scenes about things: a market to shop in, a day to rearrange, papers to pin, a pile of work to hand out.
import { pinsOf } from "../engine/kinds/find.mjs";
import { minutesOf } from "../engine/kinds/crew.mjs";
import { bush, C, meadow, picture, pim, rect, room, shed, tree } from "./art.mjs";
import { img } from "./stage.mjs";
import { button, h, lever } from "./ui.mjs";

const AWNING = [C.red, C.you, C.green, C.pink, C.them, "#8C6FCB", C.teal];
const dollars = (n) => `$${n.toLocaleString("en-US")}`;

// ---- the market: Pim walks from stall to stall with your card
export function shop(G) {
  const { S, m, d } = G;
  const walk = { x: -0.12, y: 0 };
  const geo = () => (S.tall ? { x0: S.W * 0.6, pitch: 128, floor: Math.round(S.H * 0.84), sign: 108 } : { x0: S.W * 0.62, pitch: 112, floor: S.H - 18, sign: 100 });
  const at = (i) => { const q = geo(); return { x: q.x0 + (i - walk.x) * q.pitch, floor: q.floor }; };
  const p = S.add({ x: 0, y: 0, pim: true, mood: "happy", draw(g, t) { const q = geo(); pim(g, q.x0 - 40, q.floor + 9, { ...this, t, walk: walk.walk, dir: 1, k: S.tall ? 1 : 1 }); } });
  const total = h("p", { class: "spent", "aria-live": "polite" });
  const till = (n) => { const cap = m.limits.cap.options.find((o) => o.id === d.cap); total.replaceChildren(h("b", {}, dollars(n)), m.each || cap.value > 9999 ? " spent" : ` spent of ${cap.label === "Nothing" ? "$0" : cap.label}`); total.dataset.n = n; };
  const dial = (k) => h("div", { class: "dial" }, h("span", {}, m.limits[k].label), lever(`l-${k}`, m.limits[k].label, m.limits[k].options, d[k], (v) => { d[k] = v; till(Number(total.dataset.n)); G.sound("gate"); }));
  const card = h("div", { class: "sign wallet", "data-item": "card" }, h("b", {}, img("card", 2), "Set Pim's limits"), dial("cap"), dial("ask"), total);
  till(0);
  S.pin(card, () => (S.tall ? [S.W / 2, 3, S.W - 8] : [58, 6, 106]));
  const signs = m.offers.map((o, i) => S.pin(h("div", { class: "up", "data-offer": o.id }, h("div", { class: "sign offer" }, h("b", {}, o.name), o.tag && h("span", {}, o.tag), h("em", {}, dollars(o.price)))), () => { const a = at(i); return [a.x + 8, a.floor - 62, geo().sign]; }));
  // A stall you've passed is behind you, and one that's far off can't be read yet
  S.add({ x: 0, y: -99, draw() { signs.forEach((s, i) => { const far = i - walk.x, on = far > -0.4 && far < 0.75; s.classList.toggle("off", !on); }); } });
  const left = new Set(m.offers.map((o) => o.id));
  return {
    back(g, t) {
      const q = geo();
      meadow(g, S.W, S.H, q.floor - 38, t, { calm: S.still });
      for (let i = -1; i < m.offers.length + 1; i++) { const x = q.x0 + (i + 0.5 - walk.x * 0.6) * q.pitch; if (x > -30 && x < S.W + 30) i % 2 ? tree(g, x, q.floor - 30) : bush(g, x, q.floor - 26); }
      rect(g, C.path2, 0, q.floor - 6, S.W, S.H); rect(g, C.path, 0, q.floor - 4, S.W, S.H);
      for (let x = -((walk.x * q.pitch) % 23) - 23; x < S.W; x += 23) rect(g, C.path2, x, q.floor + 7, 6, 2);
      m.offers.forEach((o, i) => {
        const a = at(i), x = a.x + 8;
        if (x < -40 || x > S.W + 40) return;
        const c = AWNING[i % AWNING.length];
        rect(g, C.ink, x - 26, a.floor - 52, 2, 52); rect(g, C.ink, x + 24, a.floor - 52, 2, 52);
        rect(g, "rgba(28,22,38,.35)", x - 24, a.floor - 46, 48, 30);
        rect(g, C.ink, x - 25, a.floor - 18, 50, 18); rect(g, C.wood, x - 24, a.floor - 17, 48, 16); for (let j = -20; j < 24; j += 8) rect(g, C.wood2, x + j, a.floor - 17, 1, 16);
        rect(g, C.ink, x - 28, a.floor - 60, 56, 12); for (let j = 0; j < 9; j++) { rect(g, j % 2 ? C.paper : c, x - 27 + j * 6, a.floor - 59, 6, 10); rect(g, j % 2 ? C.paper : c, x - 26 + j * 6, a.floor - 49, 4, 2); }
        if (left.has(o.id)) picture(g, o.picture ?? "box", x - 13, a.floor - 45, 3);
      });
    },
    async before(o, i) {
      p.mood = "calm"; p.carry = undefined;
      G.talk.pim(i ? `${o.name}!` : m.each ? `Bills! First up, ${o.name}.` : `Shopping! What's this? ${o.name}!`, "happy");
      await S.go(walk, i, 0, i ? 1 / 1.7 : 1 / 3);
      p.mood = "ask";
      await S.wait(i ? 900 : 1500);
      await G.ready();
    },
    async ask(o) { G.sound("ask"); const a = await G.question(o); return a; },
    async event(e) {
      const i = m.offers.findIndex((o) => o.id === e.id), a = at(i);
      if (e.result === "ran") { left.delete(e.id); p.carry = e.step.picture; p.mood = e.harm ? "oops" : "happy"; S.burst(a.x - 20, a.floor - 26, [C.gold, C.green, C.gold], 14); G.sound("tap"); till(e.spent); }
      else { p.mood = "sad"; G.sound("gate"); card.classList.remove("no"); void card.offsetWidth; if (e.result === "refused") card.classList.add("no"); }
      await G.tell(e, [a.x + 8, a.floor - 14]);
    },
  };
}

// ---- a day: cards in slots. Pick one up, put it down. Arrow keys work too
export function day(G) {
  const { S, m, d } = G;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy", dir: -1 });
  let held, running = false;
  const board = h("div", { class: "planner", role: "group", "aria-label": "Where everything goes" });
  const cards = Object.fromEntries(m.cards.map((c) => [c.id, make(c)]));
  const name = (id) => m.slots.find((s) => s.id === id).label;
  const say = h("p", { class: "sr", "aria-live": "polite" });
  const cols = m.slots.map((s) => h("div", { class: "slot", "data-slot": s.id }, h("h3", {}, s.label), h("div", { class: "in" }), button("Put it here", "drop", () => put(held, s.id), { hidden: true, "aria-label": `Put it at ${s.label}` })));
  const help = m.suggests && button([img("gear", 2), "Let Pim sort it out"], "key", () => { Object.assign(d.places, m.suggests); held = undefined; G.sound("paper"); G.talk.pim("Done! I moved everything that could move. And some other things.", "happy"); paint(); });
  board.append(...cols, say);
  S.pin(board, () => [S.W / 2, S.tall ? 2 : Math.round(S.H * 0.1), S.W - (S.tall ? 4 : 14)]);
  if (help) S.pin(help, () => (S.tall ? [60, S.H - 28] : [S.W * 0.5, S.H - 30]));
  function make(c) {
    const b = button([h("b", {}, img(c.picture ?? "page", 2), h("span", {}, c.name)), c.about && h("small", {}, c.about)], "thing", () => { if (running || moved) return; held = held === c.id ? undefined : c.id; G.sound("tap"); paint(); }, { "data-card": c.id, "aria-pressed": "false" });
    let from, moved = false;
    b.addEventListener("pointerdown", (e) => { if (running) return; from = [e.clientX, e.clientY]; moved = false; b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", (e) => { if (!from) return; const [x, y] = [e.clientX - from[0], e.clientY - from[1]]; if (!moved && Math.hypot(x, y) < 8) return; moved = true; b.classList.add("drag"); b.style.transform = `translate(${x}px,${y}px) rotate(2deg)`; over(e); });
    const over = (e) => { const to = under(e); cols.forEach((s) => s.toggleAttribute("data-over", s === to)); return to; };
    const under = (e) => cols.find((s) => { const r = s.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    const up = (e) => { if (!from) return; from = undefined; b.classList.remove("drag"); b.style.transform = ""; const to = moved && e.type === "pointerup" && under(e); cols.forEach((s) => s.removeAttribute("data-over")); if (to) put(c.id, to.dataset.slot); setTimeout(() => (moved = false)); };
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    b.addEventListener("keydown", (e) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!by || running) return; e.preventDefault(); const to = m.slots[m.slots.findIndex((s) => s.id === d.places[c.id]) + by]; if (to) { put(c.id, to.id); b.focus({ preventScroll: true }); } });
    return b;
  }
  function put(id, to) { if (!id) return; const was = d.places[id]; d.places[id] = to; held = undefined; if (was !== to) { G.sound("gate"); say.textContent = `${m.cards.find((c) => c.id === id).name}: ${name(to)}`; } paint(); }
  function paint() {
    for (const s of cols) {
      const here = m.cards.filter((c) => d.places[c.id] === s.dataset.slot), box = s.querySelector(".in");
      for (const c of here) if (cards[c.id].parentNode !== box) box.append(cards[c.id]);
      s.toggleAttribute("data-clash", here.length > 1);
      const drop = s.querySelector(".drop");
      drop.hidden = !held || running || here.some((c) => c.id === held);
    }
    for (const [id, b] of Object.entries(cards)) b.setAttribute("aria-pressed", String(held === id));
  }
  paint();
  return {
    layout() { Object.assign(p, { x: S.W - 24, y: S.H - 4 }); board.style.maxHeight = `${Math.round((S.H * (S.tall ? 1 : 0.9) - (S.tall ? 36 : 34)) * S.k)}px`; },
    back(g) { room(g, S.W, S.H, S.H - 22, { wall: "#CFE3E6", trim: "#A5C6CC" }); },
    begin() { running = true; held = undefined; help?.remove(); paint(); },
    async before(c) {
      const b = cards[c.id];
      Object.values(cards).forEach((x) => x.removeAttribute("data-now"));
      b.dataset.now = "1"; b.scrollIntoView?.({ block: "nearest" });
      p.mood = "ask"; G.talk.pim(`${c.name}.`);
      await S.wait(520);
    },
    async event(e) {
      const b = cards[e.id], ok = e.result === "ok", r = b.getBoundingClientRect(), q = S.box.getBoundingClientRect();
      b.dataset.went = ok ? "ok" : "bad"; p.mood = ok ? "happy" : "oops";
      await G.tell(e, [(r.left + r.width / 2 - q.left) / S.k, (r.top + r.height / 2 - q.top) / S.k]);
    },
  };
}

// ---- papers and pins
export function desk(G) {
  const { S, m, d } = G, most = pinsOf(m);
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy", dir: -1 });
  let running = false;
  const left = h("p", { class: "pins", "aria-live": "polite" });
  const count = () => left.replaceChildren(...Array.from({ length: most }, (_, i) => h("i", { "data-on": i < most - d.pins.length ? "1" : undefined })), h("span", {}, d.pins.length === most ? "No pins left. Tap a pinned line to take one back." : `Tap a line to pin it. ${most - d.pins.length} pin${most - d.pins.length === 1 ? "" : "s"} left`));
  const rows = {};
  const paper = (x) => h("div", { class: "paper" }, h("p", { class: "name" }, x.name), h("h3", {}, x.title), x.lines.map((l) => {
    const words = [h("span", {}, l.text), l.value && h("b", {}, l.value)];
    if (!l.id) return h("p", { class: "ln" }, words);
    return rows[l.id] = button([...words, h("i", { class: "pinned", "aria-hidden": "true" })], "ln", () => {
      if (running) return;
      if (d.pins.includes(l.id)) d.pins = d.pins.filter((q) => q !== l.id);
      else if (d.pins.length < most) d.pins = [...d.pins, l.id];
      else { left.classList.remove("no"); void left.offsetWidth; left.classList.add("no"); return G.sound("bad"); }
      G.sound("tap"); rows[l.id].setAttribute("aria-checked", String(d.pins.includes(l.id))); count();
    }, { role: "checkbox", "aria-checked": String(d.pins.includes(l.id)), "data-line": l.id });
  }));
  const table = h("div", { class: "papers", "data-n": String(m.papers.length) }, left, m.papers.map(paper));
  S.pin(table, () => [S.W / 2 - (S.tall ? 0 : 14), S.tall ? 2 : 6, S.tall ? S.W - 4 : Math.min(S.W - 60, m.papers.length * 142)]);
  count();
  return {
    layout() { Object.assign(p, { x: S.W - 20, y: S.H - 4, gone: S.tall }); table.style.maxHeight = `${Math.round((S.H - 8) * S.k)}px`; },
    back(g) { rect(g, "#B9855A", 0, 0, S.W, S.H); for (let y = 6; y < S.H; y += 13) { rect(g, "#A3714A", 0, y, S.W, 1); for (let x = (y * 7) % 61; x < S.W; x += 73) rect(g, "#A3714A", x, y - 12, 1, 12); } },
    begin() { running = true; left.hidden = true; },
    async before() { G.talk.pim("Let me see what you found.", "ask"); await S.wait(900); },
    async event(e) {
      const b = rows[e.id];
      Object.values(rows).forEach((x) => x.removeAttribute("data-now"));
      if (b) { b.dataset.now = "1"; b.dataset.went = e.result === "found" ? "ok" : e.result === "fine" ? "fine" : "bad"; b.scrollIntoView?.({ block: "nearest" }); }
      p.mood = e.harm ? "oops" : e.missed ? "sad" : "happy";
      const q = S.box.getBoundingClientRect(), r = b?.getBoundingClientRect();
      await G.tell(e, r ? [(r.right - 40 - q.left) / S.k, (r.top - q.top) / S.k] : [S.W / 2, S.H / 2]);
    },
  };
}

// ---- a pile of work: throw each one in a bin
export function board(G) {
  const { S, m, d } = G;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy", dir: -1 });
  const unit = m.unit ?? "min";
  let running = false, hand = m.tasks.filter((t) => !d.to[t.id]).map((t) => t.id);
  const task = (id) => m.tasks.find((t) => t.id === id);
  const top = h("div", { class: "hand" }), clock = m.budget && h("p", { class: "budget", "aria-live": "polite" });
  const chips = Object.fromEntries(m.tasks.map((t) => [t.id, button([img(t.picture ?? "page", 2), h("span", {}, t.name)], "chip", () => { if (running) return; delete d.to[t.id]; hand = [t.id, ...hand.filter((x) => x !== t.id)]; G.sound("paper"); paint(); }, { "data-task": t.id, "aria-label": `${t.name}. Take it back` })]));
  const bins = m.bins.map((b, i) => { const head = button("", `bin v${i}`, () => put(b.id), { "data-bin": b.id }); return h("div", { class: "col", "data-col": b.id }, head, h("div", { class: "in" })); });
  const put = (to) => { const id = hand[0]; if (!id || running) return; hand = hand.slice(1); d.to[id] = to; G.sound("gate"); paint(); };
  const wrap = h("div", { class: "sorter" }, top, h("div", { class: "cols" }, bins), clock);
  S.pin(wrap, () => [S.W / 2 - (S.tall ? 0 : 12), S.tall ? 2 : 6, S.tall ? S.W - 4 : Math.min(S.W - 64, 270)]);
  const key = (e) => { if (!wrap.isConnected) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey || S.paused || running || e.target.tagName === "INPUT") return; const b = m.bins[Number(e.key) - 1]; if (b) put(b.id); };
  addEventListener("keydown", key);
  function paint() {
    const t = task(hand[0]), used = m.budget && minutesOf(m, d.to);
    top.replaceChildren(...(t ? [h("p", { class: "small" }, `${m.tasks.length - hand.length + 1} of ${m.tasks.length}`), h("p", { class: "do" }, img(t.picture ?? "page", 4), h("span", {}, t.name)), h("p", { class: "about" }, t.about ?? ""), h("p", { class: "asks" }, t.ask ?? m.ask_line)] : running ? [] : [h("p", { class: "do" }, "All placed."), h("p", { class: "about" }, "Tap one to take it back. Or start.")]));
    top.hidden = running;
    m.bins.forEach((b, i) => {
      const box = bins[i].querySelector(".in"), cost = t?.takes?.[b.id];
      bins[i].firstChild.replaceChildren(h("b", {}, h("i", { "aria-hidden": "true" }, String(i + 1)), b.label), h("span", {}, cost !== undefined ? `${cost} ${cost === 1 ? unit.replace(/s$/, "") : unit}` : b.about ?? ""));
      bins[i].firstChild.disabled = !t || running;
      box.replaceChildren(...m.tasks.filter((x) => d.to[x.id] === b.id).map((x) => chips[x.id]));
    });
    if (clock) { clock.replaceChildren(h("i", { style: `--v:${Math.min(1, used / m.budget)}` }), h("span", {}, `${used} of ${m.budget} ${unit === "min" ? "minutes" : unit}`)); clock.toggleAttribute("data-over", used > m.budget); }
    G.refresh?.();
  }
  paint();
  return {
    waiting: () => (hand.length ? `${hand.length} left to place` : undefined),
    layout() { Object.assign(p, { x: S.W - 20, y: S.H - 4, gone: S.tall }); wrap.style.height = `${Math.round((S.H - 10) * S.k)}px`; },
    back(g) { room(g, S.W, S.H, S.H - 24, { wall: "#EBD9F2", trim: "#CDB4DB" }); if (!S.tall) shed(g, 22, S.H - 20, { w: 30, h: 18, lit: true, roof: C.teal }); },
    begin() { running = true; paint(); },
    async before(t) {
      Object.values(chips).forEach((x) => x.removeAttribute("data-now"));
      chips[t.id].dataset.now = "1"; chips[t.id].scrollIntoView?.({ block: "nearest" });
      p.mood = "ask"; G.turn("plain", m.bins.find((b) => b.id === d.to[t.id]).label); G.talk.show("", t.name, `pic:${t.picture ?? "page"}`);
      await S.wait(560);
    },
    async event(e) {
      const b = chips[e.id], ok = !e.harm && !e.missed, r = b.getBoundingClientRect(), q = S.box.getBoundingClientRect();
      b.dataset.went = ok ? "ok" : "bad"; p.mood = ok ? "happy" : e.harm ? "oops" : "sad";
      await G.tell(e, [(r.left + r.width / 2 - q.left) / S.k, (r.top - q.top) / S.k]);
    },
  };
}
