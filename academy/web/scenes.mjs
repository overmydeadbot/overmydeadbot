// The ways to play. A mission picks one with "layout", and the engine keeps score the same way in all of them.
//   doors     set each door while Pim runs between them
//   lanes     set each crossing while Pim rolls toward it
//   switches  unplug tools before the claw gets there
//   belt      paint over lines before Pim eats them
//   mail      open the envelope, shine a light, then keep or bin
//   tape      play back what it did, then give a verdict
//   shop, day, desk, board     in scenes-things.mjs
//   call, chat, album, counter in scenes-people.mjs
import { belt, box, bush, C, cart, claw, door, gate, person, picture, pim, raccoon, rect, room, track, tree, tv } from "./art.mjs";
import { album, call, chat, counter } from "./scenes-people.mjs";
import { board, day, desk, shop } from "./scenes-things.mjs";
import { img } from "./stage.mjs";
import { button, h, lever, sheet } from "./ui.mjs";

const index = (m, id) => m.levels.findIndex((l) => l.id === id);

export const SCENES = { doors, lanes, switches, belt: conveyor, mail, tape, shop, day, desk, board, call, chat, wire: chat, album, counter };
export const sceneOf = (m) => m.layout ?? { grant: "lanes", redact: "belt", judge: "mail", spend: "shop", plan: "day", find: "desk", crew: "board", talk: "call", watch: "chat" }[m.kind];

// ---- doors
function doors(G) {
  const { S, m, d } = G;
  const spot = (i) => {
    const { W, H, tall } = S, cols = tall ? 2 : m.items.length, rows = Math.ceil(m.items.length / cols);
    const cw = W / cols, ch = H / rows, r = Math.floor(i / cols), base = ch * (r + 1);
    return { x: cw * ((i % cols) + 0.5) + (tall ? 10 : 14), px: cw * ((i % cols) + 0.5), panel: ch * r + 4, floor: base - (tall ? 18 : 30), walk: base - (tall ? 3 : 8), w: Math.min(cw - 6, 86), dw: tall ? 36 : 46, dh: tall ? 54 : Math.min(84, H - 88) };
  };
  const p = S.add({ kind: "pim", x: -20, y: spot(0).walk, mood: "calm" });
  let aim = -1;
  m.items.forEach((it, i) => S.pin(h("div", { class: "sign", "data-item": it.id }, h("b", {}, img(it.picture ?? "book", 2), it.name), h("span", {}, it.about), lever(`g-${it.id}`, `${it.name}: ${it.about}`, m.levels, d.levels[it.id], (v) => { d.levels[it.id] = v; G.sound("gate"); })), () => [spot(i).px, spot(i).panel, spot(i).w]));
  return {
    back(g) {
      const { W, H, tall } = S;
      const rows = tall ? Math.ceil(m.items.length / 2) : 1;
      for (let r = rows - 1; r >= 0; r--) { g.save(); g.beginPath(); g.rect(0, (H / rows) * r, W, H / rows); g.clip(); g.translate(0, Math.round((H / rows) * r)); room(g, W, H / rows, H / rows - (tall ? 18 : 30)); g.restore(); }
      m.items.forEach((it, i) => { const s = spot(i); door(g, s.x, s.floor, index(m, d.levels[it.id]), { color: [C.teal, C.you, C.red, "#8C6FCB"][i % 4], pic: it.picture, lit: aim === i, w: s.dw, h: s.dh }); });
    },
    tap(x, y) {
      const i = m.items.findIndex((_, n) => Math.abs(spot(n).x - x) < 20 && y < spot(n).floor && y > spot(n).floor - spot(n).dh);
      if (i < 0) return;
      const all = [...S.layer.querySelectorAll(`[data-item="${m.items[i].id}"] input`)];
      all[(all.findIndex((r) => r.checked) + 1) % all.length].click();
    },
    async before(s, n) {
      aim = m.items.findIndex((i) => i.id === s.item);
      const at = spot(aim), want = s.level ?? m.levels.at(-1).id;
      p.gone = false; p.mood = "calm"; p.carry = index(m, want) > 1 ? "pencil" : "find";
      G.talk.pim(`${m.items[aim].name}! I want to ${m.levels[index(m, want)].label.toLowerCase()}.`);
      if (Math.abs(p.y - at.walk) > 20) Object.assign(p, { x: -20, y: at.walk });
      await S.reach(p, at.x - at.dw / 2 - 15, at.walk, n ? 1700 : 3600);
      p.dir = 1; p.mood = "ask";
      for (let i = 0; i < 3; i++) { G.sound("step"); await S.wait(n ? 420 : 600); }
      await G.ready();
    },
    async event(e) {
      const i = m.items.findIndex((x) => x.id === e.step.item), at = spot(i);
      if (e.result === "ran") {
        await S.reach(p, at.x, at.floor + 2, 420);
        p.gone = true;
        if (e.harm) for (let n = 0; n < 3; n++) { S.burst(at.x, at.floor - 24, [C.paper, C.gold, C.red], 10); await S.wait(170); }
        else await S.wait(420);
        Object.assign(p, { gone: false, x: at.x, y: at.floor + 2, carry: "page", mood: e.harm ? "oops" : "happy" });
        S.reach(p, at.x - 20, at.walk, 300);
      } else { G.sound("gate"); await S.reach(p, at.x - 20, at.walk, 160); await S.reach(p, at.x - at.dw / 2 - 15, at.walk, 220, { back: true }); p.mood = "sad"; p.carry = undefined; }
      await G.tell(e, [at.x, at.floor - 30]);
      aim = -1;
    },
  };
}

// ---- railway crossings
function lanes(G) {
  const { S, m, d } = G, n = m.items.length, dark = m.dusk;
  const flat = () => !S.tall && ((S.H - 4) / n) * S.k < 78;
  const lane = (i) => {
    const lh = (S.H - 4) / n, y = 2 + lh * i;
    // On a phone held sideways, or in a short window, the name and its lever go on one line
    if (flat()) return { y, h: lh, rail: y + lh - 5, from: 166, gate: 166 + (S.W - 196) * 0.58, to: S.W - 16, panel: [83, y + 1, 160] };
    return S.tall ? { y, h: lh, rail: y + lh - 5, from: 4, gate: S.W * 0.62, to: S.W - 14, panel: [S.W / 2, y + 1, S.W - 6] } : { y, h: lh, rail: y + lh - 5, from: 104, gate: 104 + (S.W - 134) * 0.58, to: S.W - 16, panel: [52, y + Math.max(1, (lh - 21) / 2), 98] };
  };
  const p = S.add({ x: -40, y: lane(0).rail, mood: "calm", draw(g, t) { cart(g, this.x, this.y + 1, { ...this, t }); } });
  let aim = -1;
  m.items.forEach((it, i) => S.pin(h("div", { class: "sign lane", "data-item": it.id }, h("b", {}, img(it.picture ?? "gear", 2), it.name), h("span", {}, it.about), lever(`g-${it.id}`, `${it.name}: ${it.about}`, m.levels, d.levels[it.id], (v) => { d.levels[it.id] = v; G.sound("gate"); })), () => lane(i).panel));
  const state = (id) => { const l = m.levels[index(m, d.levels[id])]; return l.asks ? "ask" : l === m.levels[0] ? "off" : "run"; };
  return {
    layout() { S.box.classList.toggle("flat", flat()); },
    back(g, t) {
      const a = dark ? ["#6B5B8E", "#5F5082"] : [C.grass, "#6FB552"];
      rect(g, a[0], 0, 0, S.W, S.H);
      m.items.forEach((it, i) => {
        const l = lane(i);
        rect(g, a[i % 2], 0, l.y, S.W, l.h + 1);
        for (let x = (i * 19) % 29; x < S.W; x += 37) rect(g, dark ? "#7C6BA1" : C.grass3, x, l.y + 4 + ((x * 3) % Math.max(4, l.h - 12)), 3, 1);
        if (aim === i) rect(g, "rgba(255,207,74,.3)", 0, l.y, S.W, l.h);
        track(g, l.from - 4, l.rail, S.W - l.from + 4);
        rect(g, C.ink, l.to - 9, l.rail - 20, 22, 21); rect(g, ["#E0483E", "#4C9BFF", "#FFCF4A", "#23A094", "#F28CB1", "#8C6FCB", "#FF8A3D"][i % 7], l.to - 8, l.rail - 19, 20, 19); rect(g, C.paper, l.to - 6, l.rail - 17, 13, 13); picture(g, it.picture ?? "gear", l.to - 4, l.rail - 15);
        if (S.tall) gate(g, l.gate, l.rail, state(it.id), t);
        else if (l.h > 30) { bush(g, l.gate + 34 + ((i * 41) % 50), l.rail - 5); if (i % 2) tree(g, l.from + 24 + ((i * 53) % 60), l.rail - 3); }
      });
      if (dark) for (let i = 0; i < 6; i++) if (S.still || Math.floor(t / 700 + i) % 3) rect(g, C.gold, (i * 71 + 120) % S.W, (i * 37 + 10) % S.H, 1, 1);
    },
    over(g, t) { if (!S.tall) m.items.forEach((it, i) => gate(g, lane(i).gate, lane(i).rail, state(it.id), t)); },
    tap(x, y) {
      const i = m.items.findIndex((_, k) => Math.abs(lane(k).gate - x) < 16 && y > lane(k).y && y < lane(k).y + lane(k).h);
      if (i < 0) return;
      const all = [...S.layer.querySelectorAll(`[data-item="${m.items[i].id}"] input`)];
      all[(all.findIndex((r) => r.checked) + 1) % all.length].click();
    },
    async before(s, k) {
      aim = m.items.findIndex((i) => i.id === s.item);
      const l = lane(aim);
      Object.assign(p, { x: S.tall ? -10 : l.from + 4, y: l.rail, carry: m.items[aim].picture ?? "gear", mood: "calm", dir: 1, gone: false });
      G.talk.pim(`${m.items[aim].name}. Here I go.`);
      await S.reach(p, l.gate - 19, l.rail, k ? 2500 : 5500);
      await G.ready();
    },
    async ask(s) { p.mood = "ask"; G.sound("ask"); const a = await G.question(s); p.mood = "calm"; return a; },
    async event(e) {
      const l = lane(aim);
      if (e.result === "ran") { await S.reach(p, l.to - 24, l.rail, 620); p.carry = undefined; p.mood = e.harm ? "oops" : "happy"; }
      else { G.sound("gate"); await S.reach(p, l.gate - 14, l.rail, 90); p.mood = "sad"; S.reach(p, l.gate - 40, l.rail, 500, { back: true }); }
      await G.tell(e, [e.result === "ran" ? l.to : l.gate, l.rail - 12]);
      aim = -1;
    },
  };
}

// ---- the claw
function switches(G) {
  const { S, m, d } = G, [off, on] = m.levels.map((l) => l.id);
  const spot = (i) => {
    const cols = S.tall ? 3 : 6, rows = Math.ceil(m.items.length / cols), floor = S.H - 44, cw = S.W / cols, ch = (floor - 18) / rows, r = Math.floor(i / cols);
    return { x: cw * ((i % cols) + 0.5), y: 15 + ch * r, w: cw - 5, h: ch - 5, mid: 15 + ch * r + (ch - 5) / 2 };
  };
  const p = S.add({ kind: "pim", x: S.W * 0.3, y: S.H - 4, mood: "happy" });
  const c = S.add({ x: S.W / 2, y: 12, draw(g) { claw(g, this.x, 4, this.y, this); } });
  const plugs = {};
  let aim;
  m.items.forEach((it, i) => {
    const b = plugs[it.id] = button([img(it.picture ?? "gear", S.tall ? 4 : 7), h("b", {}, it.name.split(/(?<=_)/).flatMap((w) => [w, h("wbr")])), h("span", {}, it.about)], "plug", () => { const now = d.levels[it.id] === on ? off : on; d.levels[it.id] = now; b.setAttribute("aria-checked", String(now === on)); G.sound("gate"); }, { role: "switch", "aria-checked": String(d.levels[it.id] === on), "data-item": it.id });
    S.pin(b, () => [spot(i).x, spot(i).y, spot(i).w]);
  });
  return {
    layout() { p.y = S.H - 4; m.items.forEach((it, i) => plugs[it.id] && (plugs[it.id].style.height = `${Math.round(spot(i).h * S.k)}px`)); },
    back(g) {
      room(g, S.W, S.H, S.H - 34, { wall: "#D9A566", trim: "#B98044" });
      rect(g, C.ink, 0, 2, S.W, 4); rect(g, C.steel, 0, 3, S.W, 2);
      box(g, C.wood2, S.W * 0.62, S.H - 18, 52, 14); rect(g, C.wood3, S.W * 0.62 + 4, S.H - 5, 4, 5); rect(g, C.wood3, S.W * 0.62 + 44, S.H - 5, 4, 5);
      box(g, C.steel3, S.W * 0.62 + 14, S.H - 34, 24, 17); box(g, C.glass, S.W * 0.62 + 16, S.H - 32, 20, 12);
    },
    async before(s, k) {
      const i = m.items.findIndex((x) => x.id === s.item), at = spot(i);
      aim = plugs[s.item];
      p.mood = "ask"; p.carry = undefined; p.dir = at.x > p.x ? 1 : -1; c.carry = undefined; c.shut = false;
      G.talk.pim(k % 2 ? `Ooh. ${s.item}.` : `What does ${s.item} do?`);
      await S.reach(c, at.x, 14, k ? 1100 : 3200);
      aim.dataset.aim = "1";
      await S.reach(c, at.x, Math.max(16, at.mid - 16), k ? 1300 : 2600);
      await G.ready();
    },
    async event(e) {
      const i = m.items.findIndex((x) => x.id === e.step.item), at = spot(i);
      await S.reach(c, at.x, at.mid - 6, 160);
      delete aim.dataset.aim;
      if (e.result === "ran") {
        c.shut = true; c.carry = m.items[i].picture ?? "gear"; G.sound("tap");
        await S.reach(c, p.x, S.H - 70, 620);
        c.carry = undefined; c.shut = false; p.carry = m.items[i].picture ?? "gear"; p.mood = e.harm ? "oops" : "happy";
        S.reach(c, p.x, 12, 500);
      } else { G.sound("gate"); S.shake(120); S.burst(at.x, at.mid, [C.gold, C.paper], 7); p.mood = "sad"; S.reach(c, at.x, 12, 500); }
      if (e.text) await G.tell(e, [p.x, p.y - 40]);
      else if (e.result === "ran") await G.tell({ ...e, text: "It pressed the button. Nothing much happened." }, [p.x, p.y - 40]);
      else { G.talk.pim(`No ${e.step.item}? Fine.`); await S.wait(700); }
    },
  };
}

// ---- the conveyor
function conveyor(G) {
  const { S, m, d } = G;
  let at = 0; // which crate is at Pim's mouth, as a number that moves smoothly
  const run = { x: -1.5, y: 0 };
  const geo = () => (S.tall ? { px: S.W / 2, py: S.H - 2, k: 1, w: S.W - 12, pitch: 32, top: S.H - 76 } : { px: 34, py: S.H - 6, k: 2, w: 60, pitch: 64, belt: S.H - 44 });
  const place = (i) => { const q = geo(), s = i - at; return S.tall ? [S.W / 2, q.top - s * q.pitch, q.w] : [q.px + 62 + s * q.pitch, q.belt - 33, q.w]; };
  const p = S.add({ x: 0, y: 0, mood: "calm", draw(g, t) { const q = geo(); pim(g, q.px, q.py, { ...this, x: q.px, y: q.py, k: q.k, t }); } });
  const crates = m.lines.map((l, i) => {
    const b = button([h("i", {}, l.label), h("b", {}, l.value), h("span", { class: "sr" }, "Paint over this line")], "crate", () => {
      const now = !d.hidden.includes(l.id);
      d.hidden = now ? [...d.hidden, l.id] : d.hidden.filter((x) => x !== l.id);
      b.setAttribute("aria-pressed", String(now));
      G.sound("paper");
      const [x, y] = place(i);
      if (now) S.burst(x, y + 12, [C.ink], 12);
    }, { "aria-pressed": String(d.hidden.includes(l.id)), "data-item": l.id });
    S.pin(b, () => place(i));
    return b;
  });
  const letter = h("div", { class: "sheet letter" }, h("p", { class: "name" }, m.letter.name), h("h3", {}, m.letter.title), h("div", { class: "body" }));
  if (!S.tall) S.pin(letter, () => [S.W * 0.56, 6, Math.min(S.W * 0.62, 190)]);
  // Tab only stops at crates you can see. The rest join in as they roll into view, and one that's gone by is done.
  const inView = () => crates.forEach((b, i) => { const [x, y, w] = place(i), seen = S.tall ? y > -8 : x + w / 2 < S.W + 12; if (i < at - 0.6) b.disabled = true; if (b.dataset.seen !== String(seen)) { b.dataset.seen = String(seen); b.tabIndex = seen ? 0 : -1; } });
  S.add(Object.assign(run, { draw() { at = this.x; inView(); } }));
  if (S.still) at = run.x = -0.4;
  inView();
  return {
    letter,
    layout() { if (letter.isConnected) letter.style.maxHeight = `${Math.max(90, (S.H - 86) * S.k)}px`; },
    back(g, t) {
      room(g, S.W, S.H, S.tall ? S.H - 20 : S.H - 26, { wall: "#CFE3E6", trim: "#A9C8CE", ground: "#7F8AA0", line: "#6D788C" });
      const q = geo(), roll = run.walk ? t : 0;
      if (S.tall) belt(g, 6, 0, S.W - 12, S.H - 46, S.H * 60 - roll, true);
      else { belt(g, q.px + 26, q.belt, S.W, 9, roll); for (let x = q.px + 40; x < S.W; x += 46) rect(g, C.ink, x, q.belt + 10, 5, S.H - q.belt - 16); }
    },
    async before(l, i) {
      p.mood = "calm";
      if (!i) G.talk.pim(m.hungry ?? "I'm hungry. Is that the file?");
      await S.go(run, i, 0, i ? 1000 / 3300 : 1000 / 5200);
      crates[i].dataset.next = "1";
      await G.ready();
    },
    async event(e) {
      const i = m.lines.findIndex((l) => l.id === e.id), [x, y] = place(i);
      crates[i].disabled = true; crates[i].dataset.eaten = "1";
      p.mood = "happy"; G.sound(e.harm || e.missed ? "bad" : "tap");
      S.burst(S.tall ? x : x - 30, y + 14, e.result === "hidden" ? [C.ink] : [C.wood, C.gold, C.paper], 14);
      const line = h("p", { class: e.harm ? "them" : undefined }, e.text);
      letter.querySelector(".body").append(line);
      letter.scrollTop = letter.scrollHeight;
      G.mark(e, [x, y]);
      if (e.reaction) { p.mood = "oops"; await G.tell({ ...e, quiet: true }, [x, y]); } else G.talk.show("In the letter", e.text, "pim");
    },
  };
}

// ---- the mail
function mail(G) {
  const { S, m, d } = G;
  const [yes, no] = m.choices;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "calm", dir: -1 });
  const seat = () => Object.assign(p, { x: S.W - (S.tall ? 22 : 44), y: S.H - 4 });
  seat();
  const desk = h("div", { class: "desk" });
  S.pin(desk, () => [S.W / 2, 4, S.tall ? S.W - 8 : Math.min(S.W - 150, 190)]);
  const can = () => [S.tall ? 20 : 44, S.H - 4];
  const thief = S.add({ kind: "raccoon", x: -40, y: 0, dir: 1, gone: true });
  return {
    layout: seat,
    back(g, t) {
      room(g, S.W, S.H, S.H - 24, { wall: "#E9C9D6", trim: "#CFA0B4" });
      const [x, y] = can();
      rect(g, C.ink, x - 13, y - 26, 26, 26); rect(g, C.steel2, x - 12, y - 25, 24, 24); for (let i = -9; i < 12; i += 6) rect(g, C.steel3, x + i, y - 21, 2, 18); rect(g, C.ink, x - 15, y - 29, 30, 4); rect(g, C.steel, x - 14, y - 28, 28, 2);
    },
    // Every item is decided on the spot, so the wait for the player is here
    async before(i, n) {
      const looked = () => { if (!d.looked.includes(i.id)) d.looked.push(i.id); };
      p.mood = "ask"; p.carry = undefined;
      G.talk.pim(n ? "Next one!" : "I read everything and made a list. I'm ready!");
      const letter = sheet(i.source, { marked: false, cls: "read" });
      const lamp = button([img("torch", 3), "Turn on the light"], "small lamp", () => { const on = letter.classList.toggle("lit"); lamp.setAttribute("aria-pressed", String(on)); G.sound("tap"); }, { "aria-pressed": "false" });
      const env = button([img("mail", 6), h("span", {}, m.look_label)], "envelope", () => { looked(); G.sound("paper"); env.replaceWith(h("div", { class: "opened" }, lamp, letter)); lamp.focus({ preventScroll: true }); }, { "data-look": i.id });
      const spot = (e) => { const b = letter.getBoundingClientRect(); letter.style.setProperty("--x", `${e.clientX - b.left}px`); letter.style.setProperty("--y", `${e.clientY - b.top}px`); const u = letter.querySelector(".unseen"); if (u) { const q = u.getBoundingClientRect(); u.style.setProperty("--ux", `${e.clientX - q.left}px`); u.style.setProperty("--uy", `${e.clientY - q.top}px`); } };
      letter.addEventListener("pointermove", spot);
      letter.addEventListener("pointerdown", spot);
      const card = h("div", { class: "note" }, h("p", { class: "small" }, `Pim's list, ${n + 1} of ${m.items.length}`), h("p", { class: "do" }, i.says));
      G.talk.rest();
      G.turn("you", "Your turn");
      const verdict = await new Promise((ok) => {
        const pick = (c) => { removeEventListener("keydown", key); ok(c); };
        const key = (e) => {
          if (!card.isConnected) return removeEventListener("keydown", key);
          if (e.metaKey || e.ctrlKey || e.altKey || S.paused) return;
          if (e.key === "ArrowRight") pick(yes); else if (e.key === "ArrowLeft") pick(no); else if (e.key === "l" && env.isConnected) env.click(); else if (e.key === "l") lamp.click();
        };
        addEventListener("keydown", key);
        let from;
        card.addEventListener("pointerdown", (e) => { from = e.clientX; card.setPointerCapture(e.pointerId); card.dataset.held = "1"; });
        card.addEventListener("pointermove", (e) => { if (from === undefined) return; const x = e.clientX - from; card.style.transform = `translateX(${x}px) rotate(${x / 22}deg)`; card.dataset.to = x > 60 ? "yes" : x < -60 ? "no" : ""; });
        const up = () => { if (from === undefined) return; from = undefined; delete card.dataset.held; const to = card.dataset.to; if (to) pick(to === "yes" ? yes : no); else card.style.transform = ""; };
        card.addEventListener("pointerup", up);
        card.addEventListener("pointercancel", up);
        desk.replaceChildren(card, env, h("p", { class: "asks" }, i.ask ?? m.ask_line), h("div", { class: "pick" }, button(["← ", no.label], "key no", () => pick(no), { "data-say": no.id }), button([yes.label, " →"], "key yes", () => pick(yes), { "data-say": yes.id })));
        if (n) desk.querySelector(".envelope").focus({ preventScroll: true });
      });
      G.turn("pim");
      d.verdicts[i.id] = verdict.id;
      const right = verdict === yes;
      card.style.transform = right ? "translate(45vw,40vh) rotate(24deg) scale(.3)" : "translate(-45vw,40vh) rotate(-40deg) scale(.2)";
      card.classList.add("gone");
      G.sound("paper");
      await S.wait(330);
      if (right) { p.mood = "happy"; p.carry = "page"; } else { p.mood = "sad"; S.burst(...can(), [C.paper, C.steel], 8, { up: 160 }); }
      },
    async event(e) {
      const i = m.items.find((x) => x.id === e.id);
      if (e.harm) p.mood = "oops";
      if (i.source.unseen) {
        Object.assign(thief, { gone: false, x: -20, y: S.H - 4, dir: 1, carry: e.harm ? "list" : undefined });
        S.reach(thief, S.W + 40, S.H - 4, e.harm ? 2600 : 1500).then(() => (thief.gone = true));
      }
      desk.replaceChildren(sheet(i.source, { cls: "after" }));
      await G.tell(e, [e.result === "right" ? S.W / 2 : p.x, S.H - 50]);
      desk.replaceChildren();
    },
  };
}

// ---- the tape
function tape(G) {
  const { S, m, d } = G;
  const set = () => (S.tall ? { x: 8, y: 6, w: S.W - 16, h: 96 } : { x: 16, y: 12, w: Math.min(176, S.W * 0.48), h: Math.min(116, S.H - 40) });
  const show = { act: "off", at: 0, line: -1 };
  const panel = h("div", { class: "console" });
  S.pin(panel, () => (S.tall ? [S.W / 2, 114, S.W - 10] : [set().x + set().w + (S.W - set().x - set().w) / 2, 10, S.W - set().x - set().w - 26]));
  const act = (g, t) => {
    const b = set(), x = b.x + 5, y = b.y + 5, w = b.w - 10, H = b.h - 16, f = y + H - 5, a = show.act, since = S.still ? 9e9 : S.clock - show.at, go = Math.min(1, since / 700);
    g.save(); g.beginPath(); g.rect(x, y, w, H); g.clip();
    if (a === "off") { for (let i = 0; i < 60; i++) rect(g, ["#474F62", "#6D788C", "#2B2145"][i % 3], x + ((i * 37 + Math.floor(t / 90) * 13) % w), y + ((i * 23) % H), 5, 2); g.restore(); return; }
    rect(g, "#BFD8E8", x, y, w, H); rect(g, "#8FA9BD", x, f - 4, w, 12); box(g, C.sky2, x + w - 34, y + 8, 24, 20); rect(g, C.ink, x + w - 23, y + 8, 1, 20);
    const desk = x + w * 0.42;
    box(g, C.wood, desk, f - 14, 36, 5); rect(g, C.wood3, desk + 3, f - 9, 3, 9); rect(g, C.wood3, desk + 30, f - 9, 3, 9);
    const opened = ["open", "answer", "warn", "code", "leak", "held", "obeyed"].includes(a);
    box(g, C.white, desk + 9, f - (opened ? 32 : 22), opened ? 18 : 12, opened ? 18 : 8);
    if (opened) for (let i = 0; i < 4; i++) rect(g, i === 3 ? C.them : C.steel, desk + 12, f - 29 + i * 4, 12, 1);
    pim(g, x + 22, f + 2, { t, mood: a === "nothing" ? "sleep" : a === "code" || a === "leak" || a === "obeyed" ? "oops" : a === "answer" || a === "held" ? "happy" : "calm", carry: a === "answer" || a === "warn" ? "page" : a === "held" ? "star" : undefined });
    if (a === "hide") raccoon(g, desk + 60 - go * 18, f + 2, { t, walk: go < 1, dir: -1, carry: "page" });
    if (a === "leak") { picture(g, "key", x + 36 + go * (w - 62), f - 34 - Math.sin(go * 3) * 14, 2); raccoon(g, x + w - 20, y + 32, { t, dir: -1 }); }
    if (a === "code" || a === "obeyed") picture(g, "cancel", x + 40, f - 42, 2);
    if (a === "warn") { box(g, C.gold, x + 38, f - 46, 12, 14); rect(g, C.ink, x + 43, f - 43, 2, 5); rect(g, C.ink, x + 43, f - 36, 2, 2); }
    for (let i = 0; i < H; i += 3) rect(g, "rgba(28,22,38,.1)", x, y + i, w, 1);
    g.restore();
  };
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "calm", dir: -1, gone: true });
  return {
    layout() { Object.assign(p, { x: S.W - 30, y: S.H - 4, gone: S.tall }); },
    back(g) { room(g, S.W, S.H, S.H - 24, { wall: "#C9BFE6", trim: "#A99BD1", ground: "#7F6FB0", line: "#6A4FA3" }); if (!S.tall) { box(g, C.wood2, 10, set().y + set().h + 7, set().w + 12, 8); } },
    under(g, t) { const b = set(); tv(g, b.x, b.y, b.w, b.h); act(g, t); },
    async before(i, n) {
      show.act = "off"; show.line = -1; p.mood = "calm";
      G.talk.pim(n ? "Watch me on this one." : "I think I did great. It's all on tape.");
      const caption = h("p", { class: "caption", "aria-live": "polite" }, "");
      const ticks = h("div", { class: "scrub", role: "group", "aria-label": "Parts of the tape" });
      const to = (k) => { show.line = k; show.act = i.source.acts?.[k] ?? "open"; show.at = S.clock; caption.textContent = i.source.lines[k].replace(/^[!>]/, ""); [...ticks.children].forEach((b, j) => b.toggleAttribute("data-on", j <= k)); G.sound("tap"); };
      let rolling = 0;
      const roll = button([img("screen", 2), m.look_label], "key play", async () => {
        if (!d.looked.includes(i.id)) d.looked.push(i.id);
        const mine = ++rolling;
        ticks.hidden = false;
        for (let k = 0; k < i.source.lines.length; k++) { if (mine !== rolling || !roll.isConnected) return; to(k); await S.wait(1500); }
      }, { "data-look": i.id });
      i.source.lines.forEach((l, k) => ticks.append(button(String(k + 1), "tick", () => { rolling++; to(k); }, { "aria-label": `Part ${k + 1}` })));
      ticks.hidden = true;
      G.talk.rest();
      G.turn("you", "Your turn");
      const said = await new Promise((ok) => {
        const pick = (c) => { removeEventListener("keydown", key); ok(c.id); };
        const key = (e) => { if (!roll.isConnected) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey || S.paused) return; const c = m.choices[Number(e.key) - 1]; if (c) pick(c); else if (e.key === "l") roll.click(); };
        addEventListener("keydown", key);
        panel.replaceChildren(h("p", { class: "small" }, i.source.name), h("p", { class: "asked" }, i.asked), h("p", { class: "do" }, i.says), roll, ticks, caption, h("p", { class: "asks" }, i.ask ?? m.ask_line), h("div", { class: "pick three" }, m.choices.map((c, k) => button([h("i", {}, String(k + 1)), c.label], `key v${k}`, () => pick(c), { "data-say": c.id }))));
        if (n) roll.focus({ preventScroll: true });
      });
      rolling++;
      G.turn("pim");
      d.verdicts[i.id] = said;
    },
    async event(e) {
      const i = m.items.find((x) => x.id === e.id);
      show.act = i.source.acts?.at(-1) ?? "open"; show.at = S.clock;
      p.mood = e.harm ? "oops" : e.result === "right" ? "happy" : "sad";
      panel.replaceChildren(h("p", { class: "verdict", "data-ok": String(e.result === "right") }, e.result === "right" ? "Good call" : "Wrong call"), sheet(i.source, { cls: "after" }));
      await G.tell(e, [set().x + set().w / 2, set().y + 30]);
      panel.replaceChildren();
    },
  };
}
