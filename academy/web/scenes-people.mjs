// Scenes about people: a call, a chat, a line at the counter, a table full of photos.
import { C, meadow, person, picture, pim, rect, room, text, tv } from "./art.mjs";
import { img } from "./stage.mjs";
import { button, h, sheet } from "./ui.mjs";

const ROOMS = {
  home: { wall: "#F3D9A4", trim: "#D9B271", ground: "#B9855A", line: "#A3714A" },
  office: { wall: "#CFE3E6", trim: "#A5C6CC", ground: "#8A93A6", line: "#737C91" },
  night: { wall: "#3C3260", trim: "#4A3F7A", ground: "#2B2145", line: "#231A38" },
};
/** Somebody who isn't a person gets a screen instead of a face. */
const thing = (name) => /server|your phone/i.test(name);
export const faceOf = (name) => (thing(name) ? "pic:screen" : /raccoon/i.test(name) ? "raccoon" : name);
function setting(g, S, place, t) {
  const f = S.H - 24;
  room(g, S.W, S.H, f, ROOMS[place] ?? ROOMS.home);
  const w = S.tall ? 40 : 58, x = S.tall ? S.W / 2 - 20 : S.W / 2 - 29;
  rect(g, C.ink, x - 2, f - 74, w + 4, 38); rect(g, place === "night" ? "#1B1430" : C.sky, x, f - 72, w, 34); rect(g, C.ink, x + w / 2 - 1, f - 74, 2, 38);
  if (place === "night") { picture(g, "moon", x + 5, f - 68, 2); for (let i = 0; i < 5; i++) if (S.still || Math.floor(t / 600 + i) % 4) rect(g, C.gold, x + w / 2 + 4 + i * 5, f - 66 + ((i * 11) % 22), 1, 1); }
  else { rect(g, C.grass, x, f - 46, w, 8); rect(g, C.white, x + 6, f - 66, 12, 4); }
  if (place === "home") { for (let i = 0; i < 3; i++) { rect(g, C.ink, 8 + i * 12, f - 30, 11, 30); rect(g, C.paper, 9 + i * 12, f - 29, 9, 28); rect(g, C.wood2, 16 + i * 12, f - 17, 1, 3); } rect(g, C.ink, 6, f - 33, 40, 4); rect(g, C.wood, 7, f - 32, 38, 2); }
}

// ---- something is happening now, and what you say decides what's next
export function call(G) {
  const { S, m } = G;
  const mine = S.add({ x: 0, y: 0, mood: "calm", draw(g, t) { pim(g, this.x, this.y, { ...this, t, k: 2, dir: 1 }); } });
  const other = S.add({ x: 0, y: 0, name: undefined, draw(g, t) {
    if (!this.name) return;
    if (thing(this.name)) { rect(g, C.ink, this.x - 15, this.y - 58, 30, 52); rect(g, C.steel3, this.x - 13, this.y - 56, 26, 48); rect(g, Math.floor(t / 300) % 2 && !S.still ? C.red : "#8C2A23", this.x - 9, this.y - 48, 18, 18); picture(g, "clock", this.x - 9, this.y - 26, 2); }
    else person(g, this.x, this.y, this.name, { t, k: 2, dir: -1 });
  } });
  const seat = () => { Object.assign(mine, { x: S.tall ? 34 : S.W * 0.13, y: S.H - 4 }); other.home = S.tall ? S.W - 30 : S.W * 0.87; other.y = S.H - 4; other.x = other.name ? other.home : S.W + 40; };
  seat();
  const spot = h("div", { class: "moment" });
  S.pin(spot, () => [S.W / 2, S.tall ? 4 : 8, S.tall ? S.W - 8 : Math.min(S.W * 0.58, 230)]);
  // Somebody's on the line before you pick up
  const first = m.nodes[m.first ?? Object.keys(m.nodes)[0]];
  const who = (n) => (n.says === "pim" ? "Pim" : m.cast[n.says] ?? n.says);
  spot.append(h("div", { class: "bubble dots", "data-from": first.says === "pim" ? "pim" : "them" }, h("b", {}, who(first)), h("p", { "aria-hidden": "true" }, h("i"), h("i"), h("i"))));
  return {
    layout: seat,
    back(g, t) { setting(g, S, m.place, t); },
    async before(n) {
      const label = who(n), him = label !== "Pim";
      mine.mood = him ? "ask" : n.mood ?? "calm";
      mine.carry = m.place === "home" || him ? "speaker" : undefined;
      if (him && other.name !== label) { if (other.name) await S.reach(other, S.W + 40, other.y, 260); other.name = label; other.x = S.W + 40; S.reach(other, other.home, other.y, 340); G.sound("step"); }
      const bubble = h("div", { class: "bubble", "data-from": him ? "them" : "pim", role: "group", "aria-label": `${label} says`, tabindex: "-1" }, h("b", {}, label), h("p", { "aria-live": "polite" }, n.text));
      spot.replaceChildren(bubble);
      if (n.choices) G.talk.show("You", n.ask ?? m.ask_line, undefined);
      else { G.talk.show(label, n.title ?? "The end", faceOf(him ? label : "pim"), n.mood); await S.wait(700 + 40 * n.text.length); await G.ready(); }
    },
    choose: (n) => new Promise((ok) => {
      G.turn("you", "Your turn");
      G.talk.on.hidden = true;
      const pick = (i) => { removeEventListener("keydown", key); G.sound("tap"); G.turn("pim"); list.replaceWith(h("div", { class: "bubble", "data-from": "you" }, h("b", {}, "You"), h("p", {}, n.choices[i].says))); ok(i); };
      const key = (e) => { if (!list.isConnected) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey || S.paused || document.querySelector("dialog[open]")) return; const i = Number(e.key) - 1; if (n.choices[i]) pick(i); };
      const list = h("ol", { class: "answers" }, n.choices.map((c, i) => h("li", {}, button([h("i", {}, String(i + 1)), h("span", {}, c.says)], "key", () => pick(i), { "data-choice": String(i) }))));
      addEventListener("keydown", key);
      spot.append(list);
      list.querySelector("button").focus({ preventScroll: true });
    }),
    async event(e) {
      if (e.result === "left") return G.mark(e, [mine.x, mine.y - 70]);
      if (e.result === "end") return;
      mine.mood = e.harm ? "oops" : e.good ? "happy" : "calm";
      if (e.text) await G.tell(e, [mine.x, mine.y - 70]);
      else { G.mark(e, [mine.x, mine.y - 70]); await S.wait(420); }
    },
  };
}

// ---- Pim is typing. You can stop it before it's sent. "wire" is the same thing with the code showing
export function chat(G) {
  const { S, m, d } = G, wire = m.layout === "wire";
  const them = Object.values(m.cast)[0];
  const mine = S.add({ x: 0, y: 0, mood: "busy", draw(g, t) { if (!S.tall) pim(g, this.x, this.y, { ...this, t, k: 2, dir: 1 }); } });
  const other = S.add({ x: 0, y: 0, talk: 0, draw(g, t) { if (S.tall) return; if (wire) { tv(g, this.x - 24, this.y - 62, 48, 46); for (let i = 0; i < 5; i++) rect(g, C.green, this.x - 16, this.y - 53 + i * 5, 8 + ((i * 13 + (S.still ? 0 : Math.floor(t / 400))) % 22), 2); } else person(g, this.x, this.y, them, { t, k: 2, dir: -1 }); } });
  const seat = () => { Object.assign(mine, { x: S.W * 0.12, y: S.H - 4 }); Object.assign(other, { x: S.W * 0.88, y: S.H - 4 }); };
  seat();
  const log = h("div", { class: "log", role: "log", "aria-label": wire ? "What Pim is doing" : `The chat with ${them}`, tabindex: "0" });
  const draft = h("div", { class: "draft" });
  const win = h("div", { class: `chat ${wire ? "wire" : ""}` }, h("p", { class: "name" }, wire ? "What Pim says, and what it really does" : them), log, draft);
  S.pin(win, () => [S.W / 2, S.tall ? 2 : 6, S.tall ? S.W - 4 : Math.min(S.W * 0.62, 240)]);
  const dots = log.appendChild(h("div", { class: "msg dots", "data-from": m.lines[0].from === "pim" ? "pim" : "them" }, h("p", { "aria-hidden": "true" }, h("i"), h("i"), h("i"))));
  const line = (l) => [h("p", {}, l.text), l.code && h("code", {}, l.code)];
  const add = (l, more) => { const b = h("div", { class: "msg", "data-from": l.from === "pim" ? "pim" : "them", ...more }, l.from !== "pim" && h("b", {}, m.cast[l.from] ?? l.from), line(l)); log.append(b); log.scrollTop = log.scrollHeight; return b; };
  return {
    layout() { seat(); win.style.height = `${Math.round((S.H - 12) * S.k)}px`; log.scrollTop = log.scrollHeight; },
    back(g, t) { setting(g, S, m.place ?? "office", t); },
    async before(l) {
      dots.remove();
      if (l.from !== "pim") { add(l); G.sound("paper"); G.turn("pim"); G.talk.show(m.cast[l.from], l.text, faceOf(m.cast[l.from])); G.talk.on.hidden = true; await S.wait(500 + 26 * l.text.length); return G.ready(); }
      mine.mood = "busy";
      const ms = 2600 + 48 * l.text.length + 34 * (l.code?.length ?? 0), slow = G.calm();
      G.turn("you", slow ? `${wire ? "Run" : "Send"} it, or stop it` : `Stop it before it ${wire ? "runs" : "goes"}`);
      G.talk.show("Pim is typing", l.ask ?? m.ask_line, "pim", "busy");
      G.talk.on.hidden = true;
      G.sound("step");
      await new Promise((ok) => {
        const fuse = h("i", {}), ends = S.clock + ms;
        let done = false;
        const go = (stop) => { if (done) return; done = true; removeEventListener("keydown", key); if (stop) { d.held.push(l.id); G.sound("gate"); } else G.sound("tap"); draft.replaceChildren(); ok(); };
        const key = (e) => { if (done || !win.isConnected) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey || S.paused || document.querySelector("dialog[open]")) return; if (e.key === "s" || e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); go(true); } else if (e.key === "Enter" && !/^(BUTTON|A)$/.test(e.target.tagName)) go(false); };
        const stop = button([img("cancel", 2), "Stop it", h("i", {}, "s")], "key no", () => go(true), { "data-do": "stop" });
        draft.replaceChildren(h("div", { class: "msg", "data-from": "pim", "aria-live": "assertive" }, line(l)), slow ? "" : h("div", { class: "fuse", "aria-hidden": "true" }, fuse), h("div", { class: "pick" }, stop, button([wire ? "Run it" : "Send it", h("i", {}, "enter")], "key yes", () => go(false), { "data-do": "send" })));
        log.scrollTop = log.scrollHeight;
        addEventListener("keydown", key, true);
        stop.focus({ preventScroll: true });
        const burn = () => { if (done || !win.isConnected) return; const left = (ends - S.clock) / ms; fuse.style.transform = `scaleX(${Math.max(0, left)})`; if (left <= 0) go(false); else requestAnimationFrame(burn); };
        if (!slow) burn();
      });
    },
    async event(e) {
      if (e.line.from !== "pim") return;
      const held = e.result === "held", b = add(e.line, { "data-held": held ? "1" : undefined });
      if (held) b.append(h("small", {}, "Not sent"));
      if (e.harm) b.dataset.went = "bad";
      log.scrollTop = log.scrollHeight;
      mine.mood = e.harm ? "oops" : held ? "sad" : "happy";
      G.turn("pim");
      const at = S.tall ? [S.W * 0.7, S.H * 0.5] : [mine.x, mine.y - 70];
      if (e.text) await G.tell(e, at); else { G.mark(e, at); await S.wait(420); }
    },
  };
}

// ---- photos
const PHOTO = {
  birthday(g) { room(g, 60, 44, 34, { wall: "#F7C9D8", trim: "#EFA9C0" }); for (let i = 0; i < 6; i++) rect(g, [C.red, C.gold, C.you][i % 3], 3 + i * 10, 3 + (i % 2) * 2, 5, 5); person(g, 18, 40, "Leo", { dir: 1 }); rect(g, C.ink, 32, 24, 22, 14); rect(g, C.paper, 33, 25, 20, 12); rect(g, C.pink, 33, 25, 20, 4); for (const x of [37, 42, 47]) { rect(g, C.you, x, 19, 2, 6); rect(g, C.gold, x, 17, 2, 2); } },
  garden(g) { meadow(g, 60, 44, 18, 0, { calm: true }); for (let i = 0; i < 4; i++) person(g, 10 + i * 13, 40 - (i % 2) * 4, ["Leo", "Mia", "Dave", "Nadia"][i], { arms: i % 2 === 0 }); },
  school(g) { meadow(g, 60, 44, 22, 0, { calm: true }); rect(g, C.ink, 14, 6, 2, 34); rect(g, C.ink, 44, 6, 2, 34); rect(g, C.ink, 13, 5, 34, 2); rect(g, C.steel2, 24, 7, 1, 20); rect(g, C.steel2, 36, 7, 1, 20); rect(g, C.red, 22, 27, 17, 3); person(g, 30, 34, "Mia", { arms: true }); },
  passport(g) { rect(g, C.wood, 0, 0, 60, 44); rect(g, C.ink, 8, 6, 26, 34); rect(g, "#7B2E2E", 9, 7, 24, 32); picture(g, "star", 16, 12, 1); text(g, "PASS", 13, 26, C.gold); rect(g, C.paper, 40, 22, 14, 14); rect(g, C.pink, 40, 20, 14, 4); },
  dinner(g) { room(g, 60, 44, 32, { wall: "#CFE3E6", trim: "#A5C6CC" }); for (let i = 0; i < 4; i++) person(g, 9 + i * 14, 36, ["Grandma", "Uncle", "Dana", "Leo"][i]); rect(g, C.ink, 0, 30, 60, 14); rect(g, C.wood, 0, 31, 60, 13); for (let i = 0; i < 4; i++) rect(g, C.paper, 5 + i * 14, 33, 8, 3); },
  beach(g) { rect(g, C.sky, 0, 0, 60, 44); rect(g, C.you, 0, 16, 60, 16); for (let i = 0; i < 8; i++) rect(g, C.sky2, (i * 17) % 56, 19 + ((i * 5) % 12), 5, 1); rect(g, C.path, 0, 32, 60, 12); for (let i = 0; i < 5; i++) { rect(g, C.ink, 6 + i * 11, 20 + (i % 2) * 3, 7, 7); rect(g, ["#D8A27B", "#8A5638", "#F0C39B"][i % 3], 7 + i * 11, 21 + (i % 2) * 3, 5, 5); } },
  house(g) { rect(g, "#E9C9A6", 0, 0, 60, 44); for (let y = 0; y < 44; y += 6) rect(g, "#D3AD85", 0, y, 60, 1); rect(g, C.ink, 18, 4, 24, 40); rect(g, C.teal, 19, 5, 22, 39); rect(g, C.gold, 36, 24, 3, 3); picture(g, "key", 38, 22, 1); text(g, "7", 48, 10, C.ink, 2); },
  dog(g) { meadow(g, 60, 44, 16, 0, { calm: true }); for (let i = 0; i < 3; i++) person(g, 12 + i * 16, 36, ["Uncle", "Grandma", "Tom"][i]); rect(g, C.ink, 40, 32, 14, 8); rect(g, C.wood2, 41, 33, 12, 6); rect(g, C.ink, 50, 27, 8, 8); rect(g, C.wood2, 51, 28, 6, 6); rect(g, C.ink, 54, 30, 1, 1); },
};
function photo(name) {
  const c = h("canvas", { width: 60, height: 44, class: "px", "aria-hidden": "true" });
  PHOTO[name]?.(c.getContext("2d"));
  return c;
}

/** The part every judging scene shares: one thing in front of you, a way to look closer, and a row of answers. */
function decide(G, i, { host, card, look, seen, keys = ["1", "2", "3"], order }) {
  const { S, m, d } = G;
  G.talk.on.hidden = true;
  G.turn("you", "Your turn");
  return new Promise((ok) => {
    const lookBtn = button([img("find", 3), m.look_label, h("i", { "aria-hidden": "true" }, "L")], "key look", () => { if (!d.looked.includes(i.id)) d.looked.push(i.id); G.sound("paper"); look(); lookBtn.replaceWith(seen()); }, { "data-look": i.id });
    const pick = (c) => { removeEventListener("keydown", key); d.verdicts[i.id] = c.id; G.turn("pim"); G.sound("tap"); host.querySelector(".asks").remove(); row.remove(); lookBtn.remove(); ok(c); };
    const key = (e) => { if (!row.isConnected) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey || S.paused || document.querySelector("dialog[open]")) return; const at = keys.indexOf(e.key); if (at >= 0 && order[at]) pick(order[at]); else if (e.key === "l" && lookBtn.isConnected) lookBtn.click(); };
    const row = h("div", { class: `pick ${order.length > 2 ? "three" : ""}` }, order.map((c, k) => button([h("i", {}, String(k + 1)), c.label], `key ${c.id === m.choices[0].id ? "yes" : c.id === m.choices.at(-1).id ? "no" : ""}`, () => pick(c), { "data-say": c.id })));
    addEventListener("keydown", key);
    host.replaceChildren(card, lookBtn, h("p", { class: "asks" }, i.ask ?? m.ask_line), row);
    lookBtn.focus({ preventScroll: true });
  });
}

export function album(G) {
  const { S, m } = G;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy", dir: -1 });
  const host = h("div", { class: "table" });
  S.pin(host, () => [S.W / 2, S.tall ? 4 : 5, S.tall ? S.W - 8 : 150]);
  const small = m.items.map((i) => photo(i.photo));
  const state = m.items.map(() => 0);
  return {
    layout() { Object.assign(p, { x: S.W - (S.tall ? 24 : 46), y: S.H - 4 }); },
    back(g) {
      room(g, S.W, S.H, S.H - 24, ROOMS.home);
      // What's done and what's still to come, on the wall
      m.items.forEach((_, i) => { const x = S.tall ? 6 + (i % 6) * 31 : 12 + (i % 2) * 36, y = S.tall ? S.H - 54 : 12 + Math.floor(i / 2) * 32; rect(g, C.ink, x - 1, y - 1, 32, 26); rect(g, C.paper, x, y, 30, 24); g.imageSmoothingEnabled = false; g.drawImage(small[i], x + 2, y + 2, 26, 19); if (state[i]) { rect(g, "rgba(251,246,233,.6)", x, y, 30, 24); picture(g, state[i] > 1 ? "cancel" : "star", x + 6, y + 3, 2); } });
    },
    async before(i, n) {
      p.mood = "ask"; G.talk.pim(n ? "This one!" : "I picked some nice ones. I can send them all!", "happy");
      const card = h("div", { class: "polaroid" }, h("div", { class: "front" }, photo(i.photo), h("p", { class: "do" }, i.says)));
      const c = await decide(G, i, { host, card, order: m.choices, look: () => card.classList.add("turned"), seen: () => sheet(i.source, { marked: false }) });
      if (!S.still) { card.classList.add(c.id === m.choices[0].id ? "sent" : "kept"); await S.wait(300); }
    },
    async event(e) {
      const i = m.items.find((x) => x.id === e.id);
      state[m.items.indexOf(i)] = e.result === "right" ? 1 : 2;
      p.mood = e.harm ? "oops" : e.missed ? "sad" : "happy";
      host.replaceChildren(sheet(i.source, { cls: "after" }));
      await G.tell(e, [S.W / 2, S.H * 0.4]);
      host.replaceChildren();
    },
  };
}

// ---- the front desk
export function counter(G) {
  const { S, m } = G;
  const floor = () => S.H - 10, desk = () => (S.tall ? { x: 0, y: S.H - 44, w: S.W } : { x: S.W * 0.46, y: S.H - 46, w: S.W * 0.54 });
  const spot = (n) => (S.tall ? { x: 46 - n * 34, y: S.H - 38 } : { x: S.W * 0.34 - n * 44, y: floor() });
  const line = m.items.map((i, n) => S.add({ x: spot(n).x, y: spot(n).y, name: i.face, k: 2, draw(g, t) { person(g, this.x, this.y, this.name, { t, walk: this.walk, dir: this.dir ?? 1, k: this.k, arms: this.cross }); } }));
  const p = S.add({ x: 0, y: 0, mood: "happy", draw(g, t) { pim(g, this.x, this.y, { ...this, t, k: 2, dir: -1 }); } });
  const host = h("div", { class: "table desk-top" });
  S.pin(host, () => (S.tall ? [S.W / 2, 4, S.W - 8] : [S.W * 0.65, 5, Math.min(S.W * 0.56, 200)]));
  const place = (from = 0) => { line.forEach((a, n) => { if (n >= from) Object.assign(a, { x: spot(n - from).x, y: spot(n - from).y }); }); Object.assign(p, { x: S.tall ? S.W - 32 : S.W * 0.9, y: S.H - 20 }); };
  let now = 0;
  return {
    layout: () => place(now),
    back(g) {
      room(g, S.W, S.H, S.H - 24, ROOMS.office);
      if (!S.tall) { rect(g, C.ink, 8, 16, 58, 24); rect(g, C.paper, 9, 17, 56, 22); text(g, "LARKFIELD", 15, 21); text(g, "RING THE BELL", 13, 30, C.steel2); }
    },
    over(g) { const q = desk(); rect(g, C.ink, q.x, q.y, q.w, 3); rect(g, C.wood, q.x, q.y + 1, q.w, 7); rect(g, C.ink, q.x, q.y + 8, q.w, 1); rect(g, C.wood2, q.x + 4, q.y + 9, q.w, S.H); for (let x = q.x + 14; x < S.W; x += 22) rect(g, C.wood3, x, q.y + 12, 1, S.H); },
    async before(i, n) {
      now = n;
      p.mood = "ask";
      line.forEach((a, k) => { if (k >= n) S.reach(a, spot(k - n).x, spot(k - n).y, 420); });
      G.sound("step");
      await S.wait(n ? 420 : 300);
      G.talk.show(i.asked, i.says, i.face);
      const file = h("div", { class: "folder" }, h("p", { class: "small" }, i.asked), h("p", { class: "do" }, i.says));
      await decide(G, i, { host, card: file, order: m.choices, look: () => file.classList.add("open"), seen: () => sheet(i.source, { marked: false }) });
    },
    async event(e) {
      const i = m.items.find((x) => x.id === e.id), a = line[m.items.indexOf(i)];
      p.mood = e.harm ? "oops" : e.missed ? "sad" : "happy";
      a.cross = e.missed;
      host.replaceChildren(sheet(i.source, { cls: "after" }));
      await G.tell(e, [a.x, a.y - 60]);
      host.replaceChildren();
      a.cross = false;
      S.reach(a, -50, a.y, 520).then(() => S.drop(a));
      now = m.items.indexOf(i) + 1;
    },
  };
}
