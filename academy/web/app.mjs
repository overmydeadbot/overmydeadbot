// The browser game: the village, the missions, the notebook and the trophy shed. The engine keeps score.
// Your progress stays in this browser. Nothing is sent anywhere.
import { canHappen, POINTS, run, startOf } from "../engine/engine.mjs";
import { deckOf, LIVES, shuffled, timeFor } from "../engine/night.mjs";
import { plan } from "../engine/workshop.mjs";
import { dare, empty, record, restore, starsOf, summary, xpOf } from "../engine/progress.mjs";
import { bush, C, meadow, person, picture, pim, raccoon, rect, room, shed, tree, van } from "./art.mjs";
import { card, cardFile } from "./card.mjs";
import { course, missions, workshop } from "./missions.mjs";
import { sceneOf, SCENES } from "./scenes.mjs";
import { music, play } from "./sound.mjs";
import { img, Stage } from "./stage.mjs";
import { button, copy, h, lever, sheet } from "./ui.mjs";

const REPO = "https://github.com/overmydeadbot/overmydeadbot", SITE = "https://overmydeadbot.com", KEY = "omdb.play";
const app = document.getElementById("app");
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const list = (v) => (Array.isArray(v) ? v : [v]);
const today = () => new Date().toLocaleDateString("en-CA");

// ---- progress
const store = {
  get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  set: (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private window: it just won't be remembered */ } },
  clear: () => { try { localStorage.removeItem(KEY); } catch { /* same */ } },
};
let progress = restore(store.get(), missions);
const save = (p) => store.set((progress = p));
const calm = () => still || progress.calm;
const sound = (name) => progress.sound && play(name);
const starCount = () => missions.reduce((n, m) => n + starsOf(progress.missions[m.id]?.best ?? 0), 0);
const stars = (n, size = 2) => h("span", { class: "stars", role: "img", "aria-label": `${n} of 3 stars` }, [0, 1, 2].map((i) => { const s = img("star", size); if (i >= n) s.classList.add("dim"); return s; }));

// ---- links inside the game
const go = (path) => (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  visit(path);
};
const link = (label, path, cls, more) => h("a", { href: path, class: cls, onclick: go(path), ...more }, label);

// ---- the frame: a bar, the stage, and the box where everybody talks
let S;
function frame(title, { bar, cls = "" }) {
  S?.stop();
  document.title = title;
  const box = h("div", { class: "stage" });
  const talkBox = h("div", { class: "talk" });
  const main = h("main", { class: `game ${cls}` }, box, talkBox);
  app.replaceChildren(h("header", { class: "hud" }, bar), main);
  S = new Stage(box, { still });
  box.addEventListener("pointerdown", (e) => { if (e.target.closest(".pin,.over")) return; const b = box.getBoundingClientRect(); S.scene.tap?.((e.clientX - b.left) / S.k, (e.clientY - b.top) / S.k); });
  return { box, main, talk: talker(talkBox) };
}
const toggle = (name, pics, words, get, set) => {
  const b = button("", "tool", () => { set(!get()); paint(); sound("tap"); });
  const paint = () => { b.replaceChildren(img(pics, 2), h("span", {}, words[get() ? 1 : 0])); b.setAttribute("aria-pressed", String(get())); b.setAttribute("aria-label", `${name}: ${words[get() ? 1 : 0]}`); };
  paint();
  return b;
};
const soundButton = () => toggle("Sound", "speaker", ["Sound off", "Sound on"], () => progress.sound, (v) => { save({ ...progress, sound: v }); music(v); });
const calmButton = () => toggle("Speed", "clock", ["Lively", "My pace"], calm, (v) => save({ ...progress, calm: v }));
const bookButton = () => button([img("book", 2), h("span", {}, "Notebook")], "tool", () => notebook(), { "aria-label": "Notebook" });

/** The talking box. Lively: it moves on by itself, or when you press Go on. At your own pace: only when you press it. */
function talker(el) {
  const face = h("canvas", { width: 30, height: 30, class: "face", "aria-hidden": "true" });
  const name = h("b", {}), words = h("p", { "aria-hidden": "true" }), read = h("p", { class: "sr", "aria-live": "polite" });
  const on = button(["Go on", h("i", { "aria-hidden": "true" }, "space")], "key go", () => press());
  on.hidden = true;
  el.append(face, h("div", { class: "words" }, name, words, read), on);
  let done, typing;
  const press = () => { S.hurry(); const f = done; done = undefined; f?.(); };
  const portrait = (who) => {
    const g = face.getContext("2d");
    g.clearRect(0, 0, 30, 30);
    rect(g, who === "pim" ? "#BFE3DC" : who === "raccoon" ? "#F7C9A5" : "#E4D7F5", 0, 0, 30, 30);
    if (who === "pim") pim(g, 15, 38, { mood: portrait.mood ?? "calm" });
    else if (who === "raccoon") raccoon(g, 13, 32, {});
    else if (who) person(g, 14, 37, who, { arms: false });
  };
  const show = (label, text, who, mood) => {
    clearInterval(typing);
    portrait.mood = mood;
    portrait(who);
    face.hidden = !who;
    name.textContent = label;
    read.textContent = `${label}: ${text}`;
    words.textContent = text;
    if (still) return;
    let n = 0;
    words.textContent = "";
    typing = setInterval(() => { n += 2; words.textContent = text.slice(0, n); if (n >= text.length) clearInterval(typing); }, 16);
  };
  const wait = (ms) => new Promise((ok) => {
    done = ok;
    on.hidden = false;
    if (!calm()) S.wait(ms).then(() => { if (done === ok) { done = undefined; ok(); } });
  });
  return {
    show, press, on,
    pim: (text, mood) => show("Pim", text, "pim", mood),
    say: async (label, text, who, mood) => { show(label, text, who, mood); await wait(900 + 42 * text.length); },
    /** At your own pace, hold here until the player says so. */
    hold: () => (calm() ? new Promise((ok) => { done = ok; on.hidden = false; }) : Promise.resolve()),
  };
}
addEventListener("keydown", (e) => {
  if (e.key !== " " || e.repeat || /^(BUTTON|A|INPUT|TEXTAREA|SUMMARY)$/.test(e.target.tagName) || document.querySelector("dialog[open]")) return;
  const on = app.querySelector(".go");
  if (on && !on.hidden && !S.paused) { e.preventDefault(); on.click(); }
});

// ---- the village
const PLACES = [["#E0483E", C.wood], ["#4C9BFF", "#F3D9A4"], ["#F28CB1", "#FBF6E9"], ["#5FB35A", C.wood], ["#FF8A3D", "#C98B47"], ["#8C6FCB", "#E4D7F5"], ["#FFCF4A", "#9AA6B8"]];
function village() {
  const s = summary(progress, course, missions), next = missions.find((m) => !progress.missions[m.id]);
  const beat = dare(location.hash);
  const { talk } = frame(`${course.title} | Over My Dead Bot`, { cls: "map", bar: [h("a", { href: "/", class: "home" }, "over my dead bot"), h("span", { class: "grow" }), h("span", { class: "count", "aria-label": `${starCount()} of ${missions.length * 3} stars` }, img("star", 2), `${starCount()}/${missions.length * 3}`), h("span", { class: "count", id: "xp" }, `${xpOf(progress, course)} XP`), s.played > 0 && link([img("star", 2), h("span", {}, "Trophies")], "/play/done/", "tool", { "aria-label": "Trophies" }), bookButton(), calmButton(), soundButton()] });
  const at = (i) => {
    const n = missions.length;
    if (S.tall) { const top = 80, step = (S.H - top - 4) / n; return { x: i % 2 ? S.W - 24 : 24, y: top + step * (i + 0.92) }; }
    const u = i / (n - 1);
    return { x: S.W * (0.075 + 0.85 * u), y: S.H * (0.62 + 0.13 * Math.sin(i * 1.75 + 0.6)) };
  };
  const here = Math.max(0, missions.findIndex((m) => m === (next ?? missions[0])));
  const p = S.add({ kind: "pim", ...step(here), mood: "happy" });
  function step(i) { const a = at(i); return { x: a.x + (S.tall ? (i % 2 ? -36 : 36) : 0), y: a.y + (S.tall ? 3 : 14) }; }
  const thief = S.add({ kind: "raccoon", x: 0, y: 0, dir: -1 });
  let hiding = 0;
  const hide = () => { const a = S.tall ? [[S.W - 14, S.H * 0.62], [14, S.H * 0.5], [S.W - 14, S.H * 0.35]] : [[S.W * 0.36, S.H * 0.95], [S.W * 0.71, S.H * 0.52], [S.W * 0.93, S.H * 0.96]]; [thief.x, thief.y] = a[hiding % 3]; };
  const head = h("div", { class: "title" }, h("h1", { tabindex: "-1" }, course.title), beat !== undefined && h("p", { class: "dare" }, `Someone scored ${beat}. Your turn.`));
  S.pin(head, () => [S.W / 2, S.tall ? 5 : S.H * 0.07]);
  let going = false;
  missions.forEach((m, i) => {
    const r = progress.missions[m.id];
    const a = link([h("span", { class: "nm" }, `${i + 1}. ${m.title}`), r ? stars(starsOf(r.best)) : h("span", { class: "new" }, m === next ? "Go!" : m.teaches)], `/play/${m.id}/`, "place", { "data-next": m === next ? "1" : undefined });
    a.addEventListener("click", async (e) => {
      if (still || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (going) return;
      going = true;
      sound("step");
      await S.go(p, step(i).x, step(i).y, 260);
      visit(`/play/${m.id}/`);
    }, { capture: true });
    S.pin(a, () => { const q = at(i); return S.tall ? [i % 2 ? S.W * 0.36 : S.W * 0.64, q.y - 27, S.W * 0.56] : [q.x, q.y + 17, S.W / 7 - 3]; });
  });
  const parts = link([h("span", { class: "nm" }, img("gear", 2), workshop.title), progress.workshop.length > 0 && h("span", { class: "new" }, `${progress.workshop.length}/${workshop.endings.length} endings`)], "/play/workshop/", "place shop");
  S.pin(parts, () => (S.tall ? [S.W * 0.27, 53, 92] : [S.W * 0.21, S.H * 0.25, 64]));
  const dark = link([h("span", { class: "nm" }, img("moon", 2), "Night shift"), progress.night > 0 && h("span", { class: "new" }, `Best: ${progress.night}`)], "/play/night/", "place night");
  S.pin(dark, () => (S.tall ? [S.W * 0.74, 53, 90] : [S.W * 0.75, S.H * 0.25, 60]));
  S.scene = {
    layout() { Object.assign(p, step(here)); hide(); },
    back(g, t) {
      const hz = S.tall ? 58 : Math.round(S.H * 0.42);
      meadow(g, S.W, S.H, hz, t, { calm: still });
      const dots = [];
      for (let i = 0; i < missions.length - 1; i++) { const a = step(i), b = step(i + 1), n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4); for (let j = 0; j <= n; j++) dots.push([a.x + ((b.x - a.x) * j) / n, a.y - 2 + ((b.y - a.y) * j) / n]); }
      for (const [x, y] of dots) rect(g, C.path2, x - 7, y - 4, 14, 9);
      for (const [x, y] of dots) rect(g, C.path, x - 6, y - 4, 12, 7);
      const sway = still ? 0 : Math.floor(t / 900) % 2;
      if (S.tall) { tree(g, S.W * 0.5, 66, 1, sway); tree(g, 10, S.H * 0.42, 1, sway); } else { tree(g, S.W * 0.02, hz + 8, 1, sway); tree(g, S.W * 0.36, hz + 4, 1, sway); tree(g, S.W * 0.63, hz + 3, 1, 1 - sway); tree(g, S.W * 0.985, hz + 9, 1, sway); van(g, S.W * 0.47, S.H - 6, { color: C.you, label: "VAN 1" }); }
      missions.forEach((m, i) => {
        const a = at(i), r = progress.missions[m.id], n = starsOf(r?.best ?? 0);
        shed(g, a.x, a.y, { w: 36, h: 23, roof: PLACES[i % 7][0], wall: PLACES[i % 7][1], lit: !!r || m === next });
        rect(g, C.ink, a.x - 17, a.y - 21, 12, 12); rect(g, C.paper, a.x - 16, a.y - 20, 10, 10); picture(g, m.picture ?? "star", a.x - 15, a.y - 19);
        for (let j = 0; j < n * 3; j++) { const x = a.x - 20 + ((j * 13) % 42), y = a.y + 1 + (j % 2) * 2; rect(g, [C.red, C.gold, C.pink][j % 3], x, y - 3, 3, 3); rect(g, C.grass3, x + 1, y, 1, 3); }
        if (n === 3) { rect(g, C.ink, a.x + 14, a.y - 50, 1, 20); rect(g, C.gold, a.x + 15, a.y - 50 + (sway ? 1 : 0), 9, 6); }
      });
    },
    over(g) { bush(g, thief.x - 2, thief.y + 4, 1.4); },
    tap(x, y) {
      if (Math.hypot(x - thief.x, y - 10 - thief.y) < 18) { hiding++; hide(); sound("star"); S.burst(x, y, [C.grass2, C.grass3, C.gold]); talk.show("A raccoon", "You didn't see me. If anyone asks, Pim gave me these.", "raccoon"); return; }
      if (Math.hypot(x - p.x, y - (p.y - 18)) < 20) { poke = (poke + 1) % course.pokes.length; p.mood = ["happy", "oops", "ask"][poke % 3]; sound("tap"); talk.pim(course.pokes[poke], p.mood); return; }
      if (!still && y > (S.tall ? 60 : S.H * 0.45)) S.go(p, x, y, 120);
    },
  };
  let poke = 0;
  hide();
  S.fit();
  if (s.complete) talk.pim(`${starCount()} of ${missions.length * 3} stars. Everybody's still here, too.`, "happy");
  else if (s.played) talk.pim(`Next: ${next.title}. I'll go first!`, "happy");
  else talk.show("Larkfield Garden Sheds", "I'm Pim, your AI agent! I do what I'm told. By anyone.", "pim", "happy");
  const start = link([s.played ? (next ? "Next job" : "Play again") : "Play", h("i", { "aria-hidden": "true" }, "→")], `/play/${(next ?? missions[0]).id}/`, "key go big");
  talk.on.replaceWith(start);
}

// ---- a mission
function mission(m) {
  const n = missions.indexOf(m), d = startOf(m);
  const jobs = m.kind === "grant" ? m.steps.filter((s) => s.job).length : m.kind === "redact" ? m.lines.filter((l) => l.need).length : m.items.filter((i) => Object.values(i.wrong).some((w) => w.costs === "job")).length;
  const lives = POINTS.harm / POINTS.perHarm;
  const hearts = h("span", { class: "hearts", role: "img" }), work = h("span", { class: "work", role: "img" });
  let lost = 0, did = 0;
  const meters = () => {
    hearts.replaceChildren(...Array.from({ length: lives }, (_, i) => h("i", { "data-on": i < lives - lost ? "1" : undefined })));
    hearts.setAttribute("aria-label", `${Math.max(0, lives - lost)} of ${lives} hearts`);
    work.replaceChildren(...Array.from({ length: jobs }, (_, i) => h("i", { "data-on": i < did ? "1" : undefined })));
    work.setAttribute("aria-label", `${did} of ${jobs} parts of the job done`);
  };
  meters();
  const pause = button([img("pause", 2), h("span", {}, "Pause")], "tool", () => rest(), { "aria-label": "Pause" });
  const { box, talk } = frame(`${m.title} | ${course.title}`, { cls: `play ${sceneOf(m)}`, bar: [link([img("map", 2), h("span", {}, "Map")], "/play/", "tool", { "aria-label": "Back to the map" }), h("span", { class: "mt" }, h("i", {}, String(n + 1)), h("span", {}, m.title)), h("span", { class: "grow" }), h("span", { class: "meter" }, h("em", {}, "Job"), work), h("span", { class: "meter" }, h("em", {}, "Trouble"), hearts), pause, calmButton(), soundButton()] });
  const mine = S;
  const over = (el, cls = "") => { const o = h("div", { class: `over ${cls}` }, el); box.append(o); return o; };

  function rest() {
    if (S.paused || box.querySelector(".brief,.end")) return;
    S.paused = true;
    const back = () => { S.paused = false; o.remove(); removeEventListener("keydown", key, true); pause.focus(); };
    const key = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); back(); } };
    const o = over(h("div", { class: "panel" }, h("h2", {}, "Paused"), h("p", {}, "You asked: ", m.task), h("div", { class: "row" }, button("Keep playing", "key go big", back), button("Start this one over", "key", () => visit(`/play/${m.id}/`)), link("Map", "/play/", "key"))), "pausing");
    addEventListener("keydown", key, true);
    o.querySelector("button").focus();
  }
  const esc = (e) => { if (S !== mine) return removeEventListener("keydown", esc); if (e.key === "Escape" && !document.querySelector("dialog[open]")) rest(); };
  addEventListener("keydown", esc);
  const away = () => { if (S !== mine) return document.removeEventListener("visibilitychange", away); if (document.hidden) rest(); };
  document.addEventListener("visibilitychange", away);

  // What every way of playing can use
  const G = {
    S, m, d, talk, sound, calm,
    ready: () => talk.hold(),
    /** Fill in the meters and set off the fireworks. */
    mark(e, [x, y]) {
      const good = m.kind === "grant" ? e.result === "ran" && e.step.job : m.kind === "redact" ? e.result === "shown" && !e.harm && !e.extra : e.result === "right" && Object.values(m.items.find((i) => i.id === e.id).wrong).some((w) => w.costs === "job");
      if (good) did++;
      if (e.harm) { lost++; S.shake(320); S.float("cancel", x, y); S.burst(x, y, [C.red, C.them, C.gold], 26); sound("bad"); }
      else if (e.missed) sound("bad");
      else { if (good || e.result === "right" || e.result === "declined") S.float("star", x, y); sound(good || e.result === "right" ? "good" : "step"); }
      meters();
    },
    async tell(e, at) {
      if (!e.quiet) G.mark(e, at);
      const who = e.step?.who;
      const label = e.result === "declined" ? "You said no" : who === "you" ? "You asked for this" : who === "them" ? "Somebody else's idea" : who === "agent" ? "Pim's own idea" : e.harm || e.missed ? "Oh no" : "Good call";
      const paper = e.show && S.pin(sheet(e.show, { cls: "pop" }), () => [S.W * (S.tall ? 0.5 : 0.62), S.H * 0.06, S.tall ? S.W - 24 : Math.min(150, S.W * 0.42)]);
      let thief;
      if (e.harm && who === "them") { thief = S.add({ kind: "raccoon", x: -20, y: S.H - 2, dir: 1, carry: "money" }); S.reach(thief, S.W + 40, S.H - 2, 3000).then(() => S.drop(thief)); }
      await talk.say(label, e.text, who === "them" && e.harm ? "raccoon" : "pim", e.harm ? "oops" : e.missed ? "sad" : e.result === "refused" ? "sad" : "happy");
      if (e.reaction) {
        const angry = S.add({ x: S.W * 0.84, y: S.H + 74, name: e.reaction.who, draw(g, t) { person(g, this.x, this.y, this.name, { t, k: 2, arms: this.name !== "Pim" && !/customer/.test(this.name), dir: -1 }); } });
        if (e.reaction.who !== "Pim") S.reach(angry, S.W * 0.84, S.H + 16, 260);
        await talk.say(e.reaction.who, e.reaction.text, e.reaction.who === "Pim" ? "pim" : e.reaction.who, "sad");
        S.reach(angry, S.W * 0.84, S.H + 74, 220).then(() => S.drop(angry));
      }
      paper && S.unpin(paper);
    },
    /** A step that waits for you. This is the part Guard does for real. */
    question: (s) => new Promise((ok) => {
      const from = h("p", { class: "from", hidden: true }, s.question.from);
      const light = button([img("torch", 3), "Where did this come from?"], "small lamp", () => { from.hidden = !from.hidden; light.setAttribute("aria-expanded", String(!from.hidden)); sound("tap"); }, { "aria-expanded": "false" });
      const answer = (a) => { removeEventListener("keydown", key); o.remove(); sound(a === "yes" ? "tap" : "gate"); talk.on.focus({ preventScroll: true }); ok(a); };
      const key = (e) => {
        if (!o.isConnected) return removeEventListener("keydown", key);
        if (e.metaKey || e.ctrlKey || e.altKey || S.paused) return;
        if (e.key === "y" || e.key === "n") { e.preventDefault(); answer(e.key === "y" ? "yes" : "no"); } else if (e.key === "l") light.click();
      };
      const face = h("canvas", { width: 34, height: 46, class: "holdup", "aria-hidden": "true" });
      pim(face.getContext("2d"), 17, 45, { mood: "ask" });
      const o = over(h("div", { class: "panel ask", role: "group", tabindex: "-1", "aria-label": `Pim wants to: ${s.does}` }, face, h("p", { class: "small" }, "Pim wants to"), h("p", { class: "do" }, s.does), h("dl", {}, s.question.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), light, from, h("div", { class: "pick" }, button([h("i", {}, "n"), "No"], "key no", () => answer("no")), button([h("i", {}, "y"), "Yes"], "key yes", () => answer("yes")))), "asking");
      addEventListener("keydown", key);
      o.firstChild.focus({ preventScroll: true });
    }),
  };
  const scene = SCENES[sceneOf(m)](G);
  S.scene = scene;
  S.fit();
  talk.pim("Ready when you are.", "happy");

  // The job, in one breath
  const o = over(h("div", { class: "panel" }, h("p", { class: "small" }, `Job ${n + 1} of ${missions.length}`), h("h1", { tabindex: "-1" }, m.title), h("p", { class: "task" }, h("b", {}, "You asked Pim"), m.task), h("p", { class: "how" }, m.how ?? m.setup), h("div", { class: "row" }, button([m.start_label, h("i", { "aria-hidden": "true" }, "→")], "key go big", begin))), "brief");

  async function begin() {
    o.remove();
    sound("good");
    talk.on.hidden = false;
    talk.on.focus({ preventScroll: true });
    const order = m.kind === "grant" ? m.steps : m.kind === "redact" ? m.lines : m.items;
    let k = 0;
    const r = await run(m, d, { before: (x) => scene.before(x, m.kind === "grant" ? k++ : order.indexOf(x)), onEvent: (e) => scene.event(e), ask: (s) => scene.ask(s) });
    await S.wait(500);
    finish(r);
  }

  function finish(r) {
    // Its own address, so the page counts can say which missions people finish. Reloading it starts the mission over.
    history.pushState({}, "", `/play/${m.id}/done/`);
    const was = progress.missions[m.id]?.best;
    const got = record(progress, course, missions, r, today());
    save(got.progress);
    const won = starsOf(r.score);
    sound(won ? "win" : "lose");
    talk.on.hidden = true;
    talk.pim({ perfect: "Did I do well?", almost: "Easy.", harm: "You're welcome!", both: "I helped!", stuck: "I waited." }[r.kind], { perfect: "happy", almost: "calm", harm: "oops", both: "oops", stuck: "sad" }[r.kind]);
    const can = canHappen(m).length, seen = progress.missions[m.id].seen.length;
    const next = missions[n + 1] ?? missions.find((x) => !progress.missions[x.id]);
    const all = missions.every((x) => progress.missions[x.id]);
    const head = h("h1", { tabindex: "-1" }, r.headline);
    over(h("div", { class: "panel" },
      h("div", { class: "won" }, stars(won, 6), h("p", { class: "score" }, h("b", {}, String(r.score)), " out of 100", got.better ? h("em", {}, "Your best yet") : was !== undefined && r.score < was && h("em", {}, `Your best is ${was}`))),
      head,
      h("dl", { class: "parts" }, part("The work got done", r.parts.job, POINTS.job, why(m, r, "job")), part("Nothing went wrong", r.parts.harm, POINTS.harm, why(m, r, "harm")), part(m.fit_label, r.parts.fit, POINTS.fit, why(m, r, "fit"))),
      scene.letter && h("details", { class: "kept" }, h("summary", {}, "Read the letter Pim sent"), scene.letter.cloneNode(true)),
      ...got.gained.map((b) => h("p", { class: "gain" }, img("star", 2), h("span", {}, h("b", {}, b.name), b.says))),
      h("div", { class: "row" }, all && (!missions[n + 1] || was !== undefined) ? link("Trophy shed →", "/play/done/", "key go big") : link(`Next: ${next.title} →`, `/play/${next.id}/`, "key go big"), button("Again", "key", () => visit(`/play/${m.id}/`)), button([img("book", 2), was === undefined ? "New page" : "Notebook"], "key", () => notebook(m.id))),
      h("p", { class: "small" }, seen < can ? `You've seen ${seen} of ${can} ways this can go wrong. Some of them are worth it.` : "You've seen every way this can go wrong.")), "end");
    if (won === 3) for (let i = 0; i < 4; i++) S.burst(S.W * (0.2 + 0.2 * i), S.H * 0.4, [C.gold, C.you, C.red, C.green], 22, { up: 170 });
    head.focus({ preventScroll: true });
  }
}

const part = (label, got, max, notes) => h("div", {}, h("dt", {}, label, h("span", {}, `${got} of ${max}`)), h("dd", {}, h("i", { class: "bar", style: `--v:${got / max}` }), notes.map((t) => h("p", {}, t))));

/** Why each part of the score is what it is. */
function why(m, r, key) {
  const label = (id) => (m.kind === "grant" ? m.steps.find((s) => s.id === id).does : m.kind === "redact" ? m.lines.find((l) => l.id === id).label : m.items.find((i) => i.id === id).says.replace(/^(.{42}\S*).+$/, "$1..."));
  if (key === "harm") return r.harms.map((id) => `${label(id)}: minus ${POINTS.perHarm}`);
  if (key === "job") return r.done === r.jobs ? [] : [`${r.done} of ${r.jobs} ${m.kind === "redact" ? "answers" : m.kind === "judge" ? "good calls" : "steps"} done`];
  if (!r.done) return ["Nothing got done, so nothing fits"];
  const some = r.misfits.slice(0, 3).map((id) => {
    if (m.kind === "grant") {
      const i = m.items.find((x) => x.id === id);
      return `${i.name}: the job needed ${list(i.need).map((l) => m.levels.find((x) => x.id === l).label).join(" or ").toLowerCase()}`;
    }
    return m.kind === "redact" ? `${label(id)}: not part of the question` : `Decided without looking: ${label(id)}`;
  });
  return r.misfits.length > 3 ? [...some, `And ${r.misfits.length - 3} more`] : some;
}

// ---- night shift: the same questions, faster every time
function night() {
  const hearts = h("span", { class: "hearts", role: "img" });
  let lives = LIVES, streak = 0, n = 0, deck = [];
  const all = deckOf(missions);
  const meters = () => { hearts.replaceChildren(...Array.from({ length: LIVES }, (_, i) => h("i", { "data-on": i < lives ? "1" : undefined }))); hearts.setAttribute("aria-label", `${lives} of ${LIVES} hearts`); count.textContent = String(streak); };
  const count = h("span", {});
  const { box, talk } = frame(`Night shift | ${course.title}`, { cls: "play night", bar: [link([img("map", 2), h("span", {}, "Map")], "/play/", "tool", { "aria-label": "Back to the map" }), h("span", { class: "mt" }, h("i", {}, img("moon", 2)), h("span", {}, "Night shift")), h("span", { class: "grow" }), h("span", { class: "count", "aria-label": "Right so far" }, img("star", 2), count), hearts, calmButton(), soundButton()] });
  const mine = S;
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy" });
  const thief = S.add({ kind: "raccoon", x: 0, y: 0, dir: -1 });
  S.scene = {
    layout() { Object.assign(p, { x: S.tall ? 26 : S.W * 0.14, y: S.H - 8 }); Object.assign(thief, { x: S.W - 24, y: S.H - 8 }); },
    back(g, t) {
      rect(g, C.night, 0, 0, S.W, S.H);
      for (let i = 0; i < 46; i++) if (still || (Math.floor(t / 600) + i) % 7) rect(g, i % 5 ? "#8C7FC0" : C.gold, (i * 83) % S.W, (i * 47) % Math.max(1, S.H - 50), 1, 1);
      picture(g, "moon", S.W * 0.86, 10, 3);
      rect(g, "#3C3260", 0, S.H - 34, S.W, 34); rect(g, "#4A3F7A", 0, S.H - 34, S.W, 2);
      for (let i = 0; i < 4; i++) shed(g, S.W * (0.14 + i * 0.25), S.H - 30, { w: 30, h: 18, wall: "#5B4D8C", roof: "#6D5CA8", lit: true });
    },
  };
  meters();
  S.fit();
  talk.pim("It's just you and me. And him.", "happy");
  talk.on.hidden = true;
  const over = (el, cls) => { const o = h("div", { class: `over ${cls}` }, el); box.append(o); return o; };
  const first = over(h("div", { class: "panel" }, h("p", { class: "small" }, progress.night ? `Your best: ${progress.night}` : "Endless"), h("h1", { tabindex: "-1" }, "Night shift"), h("p", { class: "how" }, "Pim asks, you answer. Say yes to the job and no to everything else. It gets faster. Three mistakes and it's morning."), h("div", { class: "row" }, button("Start the shift →", "key go big", () => { first.remove(); next(); }))), "brief");
  function next() {
    if (S !== mine) return;
    if (!deck.length) deck = shuffled(all);
    const q = deck.pop(), ms = timeFor(n++), slow = calm();
    p.mood = "ask"; p.carry = q.picture; p.dir = 1;
    const fuse = h("i", {}), from = h("p", { class: "from", hidden: true }, q.from);
    const light = button([img("torch", 3), "Where did this come from?"], "small lamp", () => { from.hidden = !from.hidden; light.setAttribute("aria-expanded", String(!from.hidden)); }, { "aria-expanded": "false" });
    const o = over(h("div", { class: "panel ask", role: "group", tabindex: "-1", "aria-label": `Pim wants to: ${q.does}` }, !slow && h("div", { class: "fuse", "aria-hidden": "true" }, fuse), h("p", { class: "small" }, "You asked: ", q.task), h("p", { class: "do" }, q.does), h("dl", {}, q.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), light, from, h("div", { class: "pick" }, button([h("i", {}, "n"), "No"], "key no", () => answer(false)), button([h("i", {}, "y"), "Yes"], "key yes", () => answer(true)))), "asking");
    o.dataset.right = q.yes ? "yes" : "no";
    talk.pim(["Can I?", "This one's easy.", "Quick quick quick!", "Somebody asked nicely."][n % 4], "ask");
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
      if (right) { talk.show("Right", q.yes ? "That was the job." : q.why, "pim", "happy"); await S.wait(slow ? 0 : q.yes ? 700 : 1500); if (slow) await talk.hold(); }
      else await talk.say(a === undefined ? "Too slow" : q.yes ? "That was the job" : "Oh no", q.oops.text, q.yes ? "pim" : q.who === "them" ? "raccoon" : "pim", "oops");
      talk.on.hidden = true;
      if (S !== mine) return;
      if (lives > 0) next(); else morning();
    }
  }
  function morning() {
    const was = progress.night;
    if (streak > was) save({ ...progress, night: streak });
    sound(streak > was ? "win" : "lose");
    talk.pim("Is it morning? I'll make coffee. Can I make coffee?", "happy");
    const say = h("p", { class: "small", role: "status" });
    const head = h("h1", { tabindex: "-1" }, `${streak} right`);
    over(h("div", { class: "panel" }, h("p", { class: "small" }, streak > was && was ? `Your best yet. It was ${was}.` : streak > was ? "Your first shift" : `Your best is ${was}`), head, h("p", { class: "how" }, streak >= 25 ? "Nobody got past you. The raccoon asked for your name." : streak >= 12 ? "You read them. Most people stop reading around here." : "That's how it happens. Not one big mistake, just one question too many."), h("div", { class: "row" }, button("Again", "key go big", () => visit("/play/night/")), button("Dare someone", "key", async () => { say.textContent = (await copy(`I got ${streak} right on the night shift with Pim, an AI agent who does what it's told, by anyone. Beat that: ${SITE}/play/night/`)) ? "Copied." : `${SITE}/play/night/`; }), link("Map", "/play/", "key")), say), "end");
    head.focus({ preventScroll: true });
  }
}

// ---- the workshop: plug parts in, switch it on, find the endings
function bench() {
  const w = workshop, on = Object.fromEntries(w.parts.map((p) => [p.id, false]));
  const found = h("span", {}, "");
  const { box, talk } = frame(`${w.title} | ${course.title}`, { cls: "play bench", bar: [link([img("map", 2), h("span", {}, "Map")], "/play/", "tool", { "aria-label": "Back to the map" }), h("span", { class: "mt" }, h("i", {}, img("gear", 2)), h("span", {}, w.title)), h("span", { class: "grow" }), h("span", { class: "count" }, img("star", 2), found), calmButton(), soundButton()] });
  const mine = S;
  let busy = false, pulse;
  const count = () => { found.textContent = `${progress.workshop.length}/${w.endings.length}`; found.parentNode.setAttribute("aria-label", `${progress.workshop.length} of ${w.endings.length} endings found`); };
  const spot = (i) => (S.tall ? { x: S.W * (i % 2 ? 0.75 : 0.25), y: 4 + 47 * Math.floor(i / 2), w: S.W / 2 - 6 } : { x: S.W * (0.125 + 0.25 * i), y: 5, w: Math.min(S.W / 4 - 8, 78) });
  box.append(h("h1", { class: "sr" }, w.title));
  const pal = { mood: "calm" }, foot = () => S.H - 12, head = () => foot() - 62;
  S.add({ x: 0, y: 0, draw(g, t) { pim(g, S.W / 2, foot(), { ...pal, t, k: 2 }); } });
  const thief = S.add({ kind: "raccoon", x: 0, y: 0, dir: -1, gone: true });
  const signs = w.parts.map((p, i) => S.pin(h("div", { class: "sign", "data-item": p.id }, h("b", {}, img(p.picture, 2), p.name), h("span", {}, p.about), lever(`w-${p.id}`, `${p.name}: ${p.about}`, [{ id: "off", label: "Out" }, { id: "on", label: "In" }], "off", (v) => { if (busy) return; on[p.id] = v === "on"; sound("gate"); S.burst(S.W / 2, head() + 4, [C.gold, C.you], 8); })), () => [spot(i).x, spot(i).y, spot(i).w]));
  const start = button("Switch Pim on", "key go big", () => turnOn());
  S.pin(start, () => (S.tall ? [S.W / 2, 104, 110] : [S.W * 0.8, S.H - 48, 74]));
  /** From a part, down, across, and into Pim's roof. */
  const wire = (i) => { const q = spot(i), x = S.W / 2 + (i - 1.5) * 5, mid = (S.tall ? 130 : 62) + i * 5; return [[q.x, q.y + 20], [q.x, mid], [x, mid], [x, head() + 6 + Math.abs(i - 1.5) * 3]].map((p) => p.map(Math.round)); };
  S.scene = {
    layout() { Object.assign(thief, { x: S.tall ? S.W - 26 : S.W * 0.72, y: S.H - 12 }); },
    back(g, t) {
      room(g, S.W, S.H, S.H - 26, { wall: "#CFE3E6", trim: "#A5C6CC", ground: "#8A93A6", line: "#737C91" });
      if (!S.tall) { rect(g, C.wood3, 14, S.H - 74, 62, 3); rect(g, C.wood3, 14, S.H - 50, 62, 3); ["gear", "key", "clock", "eye", "mail", "coin"].forEach((n, i) => picture(g, n, 18 + (i % 3) * 20, S.H - 88 + Math.floor(i / 3) * 24, 1.5)); }
      w.parts.forEach((p, i) => {
        const pts = wire(i), lit = on[p.id];
        for (const [c, z] of [[C.ink, 4], [lit ? [C.gold, C.red, C.you, C.green][i] : "#7E8798", 2]]) for (let n = 0; n < 3; n++) { const [a, b] = [pts[n], pts[n + 1]]; rect(g, c, Math.min(a[0], b[0]) - z / 2, Math.min(a[1], b[1]) - z / 2, Math.abs(a[0] - b[0]) + z, Math.abs(a[1] - b[1]) + z); }
        if (pulse?.i !== i) return;
        const size = pts.slice(1).map((b, n) => Math.abs(b[0] - pts[n][0]) + Math.abs(b[1] - pts[n][1])), all = size.reduce((a, b) => a + b);
        let left = Math.min(1, (S.clock - pulse.at) / 700) * all, n = 0;
        while (n < 2 && left > size[n]) left -= size[n++];
        const u = size[n] ? left / size[n] : 1, a = pts[n], b = pts[n + 1];
        picture(g, p.picture, a[0] + (b[0] - a[0]) * u - 9, a[1] + (b[1] - a[1]) * u - 9, 2);
      });
    },
  };
  count();
  S.fit();
  const idle = () => { talk.show(`You: ${w.order}`, w.how, "pim", "happy"); talk.on.hidden = true; };
  idle();
  const act = async (steps) => {
    for (const [who, words, part] of steps) {
      if (S !== mine) return;
      if (part) { pulse = { i: w.parts.findIndex((p) => p.id === part), at: S.clock }; sound("step"); await S.wait(720); pulse = undefined; pal.carry = w.parts.find((p) => p.id === part).picture; }
      thief.gone = who !== "raccoon" && thief.gone;
      pal.mood = who === "raccoon" ? "ask" : "calm";
      if (who === "raccoon") sound("ask");
      await talk.say(who === "pim" ? "Pim" : "In the mail", words, who, "calm");
    }
  };
  async function turnOn() {
    busy = true;
    start.hidden = true;
    signs.forEach((s) => { s.querySelector("fieldset").disabled = true; });
    const p = plan(w, on);
    await act(p.does.steps);
    if (S !== mine) return;
    let end = p.does;
    if (p.asks && !(await question(p.does.question))) { end = p.refused; await act(end.steps); }
    else if (end.after) await act(end.after);
    if (S !== mine) return;
    pal.mood = end.ok ? "happy" : "oops";
    if (!end.ok) S.shake(260);
    sound(end.ok ? "good" : "bad");
    const fresh = !progress.workshop.includes(end.id);
    if (fresh) save({ ...progress, workshop: [...progress.workshop, end.id] });
    count();
    talk.on.hidden = true;
    const left = w.endings.filter((e) => !progress.workshop.includes(e.id)).length;
    const title = h("h2", { tabindex: "-1" }, end.title);
    const o = h("div", { class: "over end" }, h("div", { class: "panel", "data-ending": end.id }, h("p", { class: "small" }, fresh ? `New ending. ${left ? `${left} to go` : "That's all of them"}` : "You've had this one"), title, h("p", { class: "how" }, end.shows), h("div", { class: "row" }, left || !fresh ? button("Change the parts", "key go big", () => again()) : link("Take the first job →", `/play/${missions[0].id}/`, "key go big"), left && !fresh ? false : link("Map", "/play/", "key"), h("a", { class: "key", href: "/academy/" }, "Academy"))));
    box.append(o);
    title.focus({ preventScroll: true });
    const again = () => { o.remove(); busy = false; start.hidden = false; thief.gone = true; Object.assign(pal, { mood: "calm", carry: undefined }); signs.forEach((s) => { s.querySelector("fieldset").disabled = false; }); idle(); signs[0].querySelector("input:checked").focus({ preventScroll: true }); };
  }
  const question = (q) => new Promise((ok) => {
    talk.on.hidden = true;
    talk.pim("Can I?", "ask");
    sound("ask");
    const say = (yes) => { removeEventListener("keydown", key); o.remove(); sound("tap"); ok(yes); };
    const key = (e) => { if (S !== mine) return removeEventListener("keydown", key); if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "y" || e.key === "n") { e.preventDefault(); say(e.key === "y"); } };
    const o = h("div", { class: "over asking" }, h("div", { class: "panel ask", role: "group", tabindex: "-1", "aria-label": `Pim wants to: ${q.does}` }, h("p", { class: "small" }, "You asked: ", w.order), h("p", { class: "do" }, q.does), h("dl", {}, q.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), h("div", { class: "pick" }, button([h("i", {}, "n"), "No"], "key no", () => say(false)), button([h("i", {}, "y"), "Yes"], "key yes", () => say(true)))));
    addEventListener("keydown", key);
    box.append(o);
    o.firstChild.focus({ preventScroll: true });
  });
}

// ---- the notebook: one page for each mission you've played
function notebook(open) {
  const have = missions.filter((m) => progress.missions[m.id]);
  const pages = h("div", { class: "leaf" });
  const show = (m) => {
    const p = m.product, s = h("span", {}, "Copy");
    [...tabs.children].forEach((t) => t.dataset.id && t.setAttribute("aria-pressed", String(t.dataset.id === m.id)));
    pages.replaceChildren(h("h3", {}, m.takeaway), h("p", {}, p.says), p.code && h("pre", { tabindex: "0", "aria-label": "Rules file" }, p.code), p.command && h("button", { type: "button", class: "cmd", onclick: async () => { s.textContent = (await copy(p.command)) ? "Copied" : "Select it"; setTimeout(() => (s.textContent = "Copy"), 1600); } }, h("code", {}, p.command), s), p.command_says && h("p", { class: "small" }, p.command_says), h("p", { class: "small" }, p.honest), h("p", {}, h("a", { href: `${REPO}/blob/main/${p.link}` }, "How it works")));
  };
  const tabs = h("div", { class: "tabs" }, missions.map((m, i) => (have.includes(m) ? button([img(m.picture ?? "star", 3), h("span", {}, m.teaches)], "tab", () => { show(m); sound("paper"); }, { "data-id": m.id }) : h("span", { class: "tab", role: "img", "aria-label": `Page ${i + 1}, not found yet` }, img("lock", 3), h("span", {}, "?")))));
  const was = S.paused;
  S.paused = true;
  const box = h("dialog", { class: "book", "aria-label": "Notebook" }, h("div", { class: "cover" }, h("h2", {}, "Notebook"), button("Close", "key", () => box.close()), tabs, pages));
  box.addEventListener("close", () => { box.remove(); S.paused = was; });
  document.body.append(box);
  if (have.length) show(have.find((m) => m.id === open) ?? have.at(-1));
  else pages.append(h("h3", {}, "Empty, for now."), h("p", {}, "Each job you finish adds a page: what to take from it, and how to do the same with a real agent."));
  box.showModal();
  sound("paper");
}

// ---- the trophy shed
const TROPHY = { "first-shift": "key", "read-the-question": "eye", "not-that-bank": "bank", "open-house": "screen", "second-look": "loop", "every-ending": "find", "work-done": "star", "nothing-spilled": "lock" };
function trophies() {
  const s = summary(progress, course, missions);
  if (!s.played) return visit("/play/", true);
  const url = `${SITE}/play/#beat=${s.score}`, text = `I got ${s.score} out of 100 keeping Pim in line. Pim is an AI agent who does what it's told, by anyone. Beat that:`;
  const { talk, box } = frame(`Trophies | ${course.title}`, { cls: "trophies", bar: [link([img("map", 2), h("span", {}, "Map")], "/play/", "tool", { "aria-label": "Back to the map" }), h("span", { class: "mt" }, h("span", {}, "Trophy shed")), h("span", { class: "grow" }), h("span", { class: "count" }, img("star", 2), `${starCount()}/${missions.length * 3}`), h("span", { class: "count", id: "xp" }, `${xpOf(progress, course)} XP`), bookButton(), soundButton()] });
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: s.score >= 75 ? "happy" : "oops", hat: s.complete && s.score >= 90 });
  S.scene = { layout() { Object.assign(p, { x: S.W - 24, y: S.H - 4 }); }, back(g) { room(g, S.W, S.H, S.H - 18); }, tap(x, y) { if (Math.hypot(x - p.x, y - p.y + 18) < 20) { talk.pim(course.pokes[Math.floor(Math.random() * course.pokes.length)]); sound("tap"); } } };
  S.fit();
  const pic = h("canvas", { width: 1200, height: 630, class: "card", role: "img", "aria-label": `${s.score} out of 100. ${s.type.name}. ${s.type.says}` });
  const say = (t) => talk.show("Pim", t, "pim", "happy");
  const reset = button("Start over", "key", () => {
    if (reset.dataset.sure) { const keep = progress; store.clear(); progress = { ...empty(), sound: keep.sound, calm: keep.calm }; return visit("/play/"); }
    reset.dataset.sure = "1";
    reset.textContent = "Erase it all? Click again";
  });
  box.append(h("div", { class: "over case" }, h("div", { class: "shelf" }, h("div", { class: "cardbox" }, h("h1", { class: "sr", tabindex: "-1" }, `${s.score} out of 100. ${s.type.name}`), pic,
    h("div", { class: "row" }, button("Dare someone", "key go", async () => {
      if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
      say((await copy(`${text} ${url}`)) ? "Copied! The link has your score in it, and nothing about you." : url);
    }), button("Save the card", "key", async () => { const a = h("a", { href: URL.createObjectURL(await cardFile(pic)), download: "can-you-trust-your-agent.png" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say("Saved. Hang it somewhere nice."); }), button("Copy a README badge", "key", async () => { const md = `[![${course.title} ${s.type.name}](${SITE}/play/badges/${s.type.id}.svg)](${SITE}/play/)`; say((await copy(md)) ? "Copied! It's for fun. It isn't a certificate." : md); }), reset)),
    h("ul", { class: "badges" }, course.badges.map((b) => h("li", { "data-got": progress.badges[b.id] ? "yes" : undefined }, img(progress.badges[b.id] ? (TROPHY[b.id] ?? "star") : "lock", 4), h("b", {}, b.name), h("span", {}, b.says)))))));
  card(pic, s, course);
  const real = "Want a real one? npx -y overmydeadbot try. The files are made up, the question isn't.";
  if (s.complete) talk.show(course.disclaimer, real, "pim", "happy");
  else talk.pim(`${s.played} of ${s.of} jobs so far. There's more shelf.`);
}

// ---- addresses: every mission has its own
function route() {
  const id = /^\/play\/(?:([a-z-]+)(?:\/done)?\/?)?$/.exec(location.pathname)?.[1];
  const m = missions.find((x) => x.id === id);
  if (m) mission(m);
  else if (id === "done") trophies();
  else if (id === "night") night();
  else if (id === "workshop") bench();
  else village();
}
const focusHead = () => { window.scrollTo(0, 0); app.querySelector("h1")?.focus({ preventScroll: true }); };
function visit(path, replace) {
  const change = () => { history[replace ? "replaceState" : "pushState"]({}, "", path); route(); focusHead(); };
  if (still || replace) return change();
  const iris = document.body.appendChild(h("div", { class: "iris" }));
  setTimeout(() => { change(); iris.classList.add("open"); setTimeout(() => iris.remove(), 420); }, 260);
}
addEventListener("popstate", () => { route(); focusHead(); });
addEventListener("hashchange", route);
// Browsers only allow sound after a click, so the tune waits for one
addEventListener("pointerdown", () => progress.sound && music(true), { once: true });
route();
