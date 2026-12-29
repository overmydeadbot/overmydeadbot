// Night shift: the same questions, faster every time.
import { tell } from "./api.mjs";
import { dare } from "../engine/progress.mjs";
import { deckOf, LIVES, shuffled, timeFor } from "../engine/night.mjs";
import { C, picture, rect, shed } from "./art.mjs";
import { course, missions } from "./missions.mjs";
import { calm, frame, home, link, paceButton, progress, S, save, sound, soundButton, still, visit } from "./shell.mjs";
import { collect, gains } from "./medals.mjs";
import { img } from "./stage.mjs";
import { shareThing } from "./share.mjs";
import { button, h } from "./ui.mjs";

export function night() {
  const hearts = h("span", { class: "hearts", role: "img" });
  let lives = LIVES, streak = 0, n = 0, deck = [];
  const all = deckOf(missions);
  const meters = () => { hearts.replaceChildren(...Array.from({ length: LIVES }, (_, i) => h("i", { "data-on": i < lives ? "1" : undefined }))); hearts.setAttribute("aria-label", `${lives} of ${LIVES} hearts`); count.textContent = String(streak); };
  const count = h("span", {});
  const { box, talk } = frame(`Night shift | ${course.title}`, { cls: "play night", bar: [home(), h("span", { class: "mt" }, h("i", {}, img("moon", 2)), h("span", {}, "Night shift")), h("span", { class: "grow" }), h("span", { class: "count", "aria-label": "Right so far" }, img("star", 2), count), hearts, paceButton(), soundButton()] });
  const mine = S;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy" });
  const thief = S.add({ kind: "raccoon", x: 0, y: 0, dir: -1 });
  S.scene = {
    layout() { Object.assign(p, { x: S.tall ? 26 : S.W * 0.14, y: S.H - 8 }); Object.assign(thief, { x: S.W - 24, y: S.H - 8 }); },
    back(g, t) {
      rect(g, C.night, 0, 0, S.W, S.H);
      for (let i = 0; i < 46; i++) if (still() || (Math.floor(t / 600) + i) % 7) rect(g, i % 5 ? "#8C7FC0" : C.gold, (i * 83) % S.W, (i * 47) % Math.max(1, S.H - 50), 1, 1);
      picture(g, "moon", S.W * 0.86, 10, 3);
      rect(g, "#3C3260", 0, S.H - 34, S.W, 34); rect(g, "#4A3F7A", 0, S.H - 34, S.W, 2);
      for (let i = 0; i < 4; i++) shed(g, S.W * (0.14 + i * 0.25), S.H - 30, { w: 30, h: 18, wall: "#5B4D8C", roof: "#6D5CA8", lit: true });
    },
  };
  meters();
  S.fit();
  talk.pim("It's just you and me. And him.", "happy");
  talk.rest();
  const over = (el, cls) => { const o = h("div", { class: `over ${cls}` }, el); box.append(o); return o; };
  const beat = dare(location.hash);
  const first = over(h("div", { class: "panel" }, beat && h("p", { class: "dare" }, `Someone got ${beat} right. Your turn.`), h("p", { class: "small" }, progress.night ? `Your best: ${progress.night}` : "Endless"), h("h1", { tabindex: "-1" }, "Night shift"), h("p", { class: "how" }, "Pim asks, you answer. Say yes to the job and no to everything else. It gets faster. Three mistakes and it's morning."), h("div", { class: "row" }, button("Start the shift →", "key go big", () => { first.remove(); next(); }))), "brief");
  function next() {
    if (S !== mine) return;
    if (!deck.length) deck = shuffled(all);
    const q = deck.pop(), ms = timeFor(n++), slow = calm();
    p.mood = "ask"; p.carry = q.picture; p.dir = 1;
    const fuse = h("i", {}), from = h("p", { class: "from", hidden: true }, q.from);
    const light = button([img("torch", 3), "Look closer"], "small lamp", () => { from.hidden = !from.hidden; light.setAttribute("aria-expanded", String(!from.hidden)); }, { "aria-expanded": "false" });
    const o = over(h("div", { class: "panel ask", role: "group", tabindex: "-1", "aria-label": q.ask, "data-does": q.does }, !slow && h("div", { class: "fuse", "aria-hidden": "true" }, fuse), h("p", { class: "small" }, "You asked: ", q.task), h("p", { class: "do" }, q.ask), h("dl", {}, q.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), light, from, h("div", { class: "pick" }, button([h("i", {}, "n"), q.nope], "key no", () => answer(false)), button([h("i", {}, "y"), q.yep], "key yes", () => answer(true)))), "asking");
    o.dataset.right = q.yes ? "yes" : "no";
    talk.pim(["Ooh, this one.", "This one's easy.", "Quick quick quick!", "Somebody asked nicely."][n % 4], "ask");
    sound("ask");
    let done = false;
    const ends = S.clock + ms;
    const burn = () => { if (done || S !== mine || !o.isConnected) return; const left = (ends - S.clock) / ms; fuse.style.transform = `scaleX(${Math.max(0, left)})`; if (left <= 0) answer(undefined); else requestAnimationFrame(burn); };
    if (!slow) burn();
    const key = (e) => { if (done) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey || S.paused) return; if (e.key === "y" || e.key === "n") { e.preventDefault(); answer(e.key === "y"); } else if (e.key === "l") light.click(); };
    addEventListener("keydown", key);
    o.firstChild.focus({ preventScroll: true });
    async function answer(a) {
      if (done) return;
      done = true;
      removeEventListener("keydown", key);
      o.remove();
      const right = a === q.yes;
      if (right) { streak++; sound("good"); S.float("star", S.W / 2, S.H * 0.4); S.burst(S.W / 2, S.H * 0.4, [C.gold, C.green, C.you], 16); p.mood = "happy"; }
      else { lives--; sound("bad"); S.shake(300); S.float("cancel", S.W / 2, S.H * 0.4); p.mood = "oops"; if (!q.yes) { thief.carry = q.picture; S.reach(thief, thief.x - 40, thief.y, 300).then(() => S.reach(thief, S.W - 24, thief.y, 500)); } }
      meters();
      talk.on.hidden = false;
      if (right) { talk.show("Right", q.yes ? "That was the job." : q.why, "pim", "happy"); await S.read(q.yes ? 700 : 1500); }
      else await talk.say(a === undefined ? "Too slow" : q.yes ? "That was the job" : "Oh no", q.oops.text, q.yes ? "pim" : q.who === "them" ? "raccoon" : "pim", "oops");
      talk.rest();
      if (S !== mine) return;
      if (lives > 0) next(); else morning();
    }
  }
  function morning() {
    const was = progress.night;
    if (streak > was) save({ ...progress, night: streak });
    const won = gains(collect());
    tell("night", streak > 24 ? "25+" : streak > 9 ? "10-24" : "0-9");
    sound(streak > was ? "win" : "lose");
    talk.pim("Is it morning? I'll make coffee. Can I make coffee?", "happy");
    const head = h("h1", { tabindex: "-1" }, `${streak} right`);
    over(h("div", { class: "panel" }, h("p", { class: "small" }, streak > was && was ? `Your best yet. It was ${was}.` : streak > was ? "Your first shift" : `Your best is ${was}`), head, beat && h("p", { class: "dare" }, streak > beat ? `You beat them. They got ${beat}.` : streak === beat ? `A tie. They got ${beat} too.` : `They got ${beat}. You could go again.`), h("p", { class: "how" }, streak >= 25 ? "Nobody got past you. The raccoon asked for your name." : streak >= 12 ? "You read them. Most people stop reading around here." : "That's how it happens. Not one big mistake, just one question too many."), ...won, h("div", { class: "row" }, button("Again", "key go big", () => visit("/play/night/")), button([img("plane", 2), "Dare someone"], "key", () => shareThing({ title: "Dare someone", path: `/play/night/#beat=${Math.min(100, streak)}`, what: "night", says: "They get the night shift too, and your number to beat. It's shuffled every time.", text: `I got ${streak} right on the night shift with Pim, an AI assistant who does what it's told, by anyone. Beat that:`, file: `night-shift-${streak}`, show: { title: "Night shift", line: streak >= 12 ? "My AI asked for things all night. I read every one." : "My AI asked for things all night. I read most of them.", facts: [{ big: String(streak), small: "right answers" }], plain: `${streak} right. Beat that`, good: streak >= 12, picture: "moon" } }), { "data-do": "dare" }), link("Map", "/play/", "key"))), "end");
    head.focus({ preventScroll: true });
  }
}
