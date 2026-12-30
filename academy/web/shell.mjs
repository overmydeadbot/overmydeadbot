// What every screen shares: your progress, the bar on top, the stage, the talking box and the settings.
// Your progress stays in this browser. The copy on GitHub sends nothing anywhere. The website's copy adds what api.mjs says it adds.
import { empty, LINK, PACES, cleanName, isDone, restore, starsOf, xpOf } from "../engine/progress.mjs";
import { dress as dressed, look } from "../engine/club.mjs";
import { account } from "./account.mjs";
import { left, ON, setCounting, signedIn, sync } from "./api.mjs";
import { pim, person, picture, raccoon, rect } from "./art.mjs";
import { course, missions } from "./missions.mjs";
import { music, play } from "./sound.mjs";
import { img, Stage } from "./stage.mjs";
import { button, choice, h } from "./ui.mjs";

export const REPO = "https://github.com/overmydeadbot/overmydeadbot", SITE = "https://overmydeadbot.com", KEY = "omdb.play";
const app = document.getElementById("app");
/** On somebody else's page (embed.mjs): one job, no town around it, and the address never changes. */
export const FRAME = document.documentElement.hasAttribute("data-embed");
// A save of its own for each job there, because that copy only knows one job and would throw the others away
const SAVED = FRAME ? `omdb.embed.${missions[0].id}` : KEY;
const asked = matchMedia("(prefers-reduced-motion:reduce)");
export const today = () => new Date().toLocaleDateString("en-CA");

// ---- progress
const store = {
  get: () => { try { return localStorage.getItem(SAVED); } catch { return null; } },
  set: (p) => { try { localStorage.setItem(SAVED, JSON.stringify(p)); } catch { /* private window: it just won't be remembered */ } },
  clear: () => { try { localStorage.removeItem(SAVED); } catch { /* same */ } },
};
export let progress = restore(store.get(), missions);
if (FRAME) progress.sound = false; // every visit starts quiet there, whatever it was last time
// Going back to a page the browser kept: what you did in the meantime counts, and isn't written over
addEventListener("pageshow", (e) => { const kept = e.persisted && store.get(); if (kept) { progress = restore(kept, missions); if (FRAME) progress.sound = false; } });
export const save = (p) => { store.set((progress = p)); dress(); };
/** One more of something, for your own eyes. These numbers never leave this browser. */
export const count = (k) => save({ ...progress, counts: { ...progress.counts, [k]: progress.counts[k] + 1 } });
export function erase() { const { sound, pace, still, big, name, hat, counting, club } = progress; store.clear(); progress = { ...empty(), sound, pace, still, big, name, hat, counting, ...(club ? { club } : {}) }; if (signedIn()) save(progress), sync(true).catch(() => {}); }
export const still = () => asked.matches || progress.still;
/** You set the speed: nothing is on a clock, and Pim waits when it matters. */
export const calm = () => still() || progress.pace === "mine" || progress.pace === "step";
export const sound = (name) => progress.sound && play(name);
export const starsIn = (ms) => ms.reduce((n, m) => n + starsOf(progress.missions[m.id]?.best ?? 0), 0);
/** Done means at least one star. What you've never tried comes before what you could try again. */
export const done = (m) => isDone(progress, m.id);
export const nextOf = (ms) => ms.find((m) => !progress.missions[m.id]) ?? ms.find((m) => !done(m));
export const stars = (n, size = 2) => h("span", { class: "stars", role: "img", "aria-label": `${n} of 3 stars` }, [0, 1, 2].map((i) => { const s = img("star", size); if (i >= n) s.classList.add("dim"); return s; }));
export const xp = () => xpOf(progress, course);
function dress() { document.documentElement.classList.toggle("big", progress.big); document.documentElement.classList.toggle("still", progress.still); }
dress();
// A short link serves the page it leads to, and says so in its head. From here on it's the long address
{ const go = document.querySelector("meta[name=go]")?.content; if (go?.startsWith("/play/")) history.replaceState({}, "", go); }
// Which link brought you here, the first time. It's a random number, and it stays in this browser unless you turn counting on
{ const r = new URLSearchParams(location.hash.slice(1)).get("r"); if (LINK.test(r ?? "") && !progress.from && !Object.keys(progress.missions).length) save({ ...progress, from: r }); }

// ---- getting around
let show;
export const start = (route) => { show = route; addEventListener("popstate", () => { show(); focusHead(); }); addEventListener("hashchange", show); show(); };
const focusHead = () => { window.scrollTo(0, 0); app.querySelector("h1")?.focus({ preventScroll: true }); };
export function visit(path, replace) {
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const change = () => { if (!FRAME) history[replace ? "replaceState" : "pushState"]({}, "", path); show(); focusHead(); };
  if (still() || replace) return change();
  const iris = document.body.appendChild(h("div", { class: "iris" }));
  setTimeout(() => { change(); iris.classList.add("open"); setTimeout(() => iris.remove(), 420); }, 260);
}
const go = (path) => (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  visit(path);
};
export const link = (label, path, cls, more) => h("a", { href: path, class: cls, onclick: go(path), ...more }, label);
export const home = (path = "/play/", label = "Map") => link([img("map", 2), h("span", {}, label)], path, "tool", { "aria-label": path === "/play/" ? "Back to the crossroads" : "Back to the map" });

// ---- the frame: a bar, the stage, and the box where everybody talks
export let S;
export function frame(title, { bar, cls = "", tall }) {
  S?.stop();
  left();
  document.title = title;
  const box = h("div", { class: "stage" }), talkBox = h("div", { class: "talk" });
  const main = h("main", { class: `game ${cls}` }, tall ? h("div", { class: "scroll" }, box) : box, talkBox);
  app.replaceChildren(h("header", { class: "hud" }, bar), main);
  S = new Stage(box, { still: still(), rate: progress.pace === "slow" ? 0.5 : 1 });
  box.addEventListener("pointerdown", (e) => { if (e.target.closest(".pin,.over")) return; const b = box.getBoundingClientRect(); S.scene.tap?.((e.clientX - b.left) / S.k, (e.clientY - b.top) / S.k); });
  return { box, main, talkBox, talk: talker(talkBox) };
}

/** A phone on its side is too short to show who's talking. Say so once, wait, and carry on when it's turned or closed. */
const SIDEWAYS = matchMedia("(orientation: landscape) and (max-height: 480px) and (pointer: coarse)");
let told = false;
export function upright(here) {
  let d;
  const look = () => {
    if (!here()) return SIDEWAYS.removeEventListener("change", look);
    if (!SIDEWAYS.matches) return d?.close();
    if (told || document.querySelector("dialog[open]")) return;
    told = true;
    d = sheetOver("book turned", "Turn your phone upright", "Turn your phone upright", h("div", { class: "leaf" }, h("p", { class: "how" }, "There's more room that way, and you can see who's talking. Pim will wait. You can also close this and play it like it is.")));
  };
  SIDEWAYS.addEventListener("change", look);
  look();
}

// ---- the buttons in the bar
const PACE = { lively: "Lively", slow: "Slow", mine: "My pace", step: "Every step" };
const setPace = (pace) => { save({ ...progress, pace }); if (S) S.rate = pace === "slow" ? 0.5 : 1; };
const setSound = (v) => { save({ ...progress, sound: v }); music(v); if (v) play("tap"); };
/** A button that says what it's set to, and goes to the next one. */
function turner(name, pic, now, next) {
  const b = button("", "tool", () => { next(); paint(); sound("tap"); });
  const paint = () => { b.replaceChildren(img(pic, 2), h("span", {}, now())); b.setAttribute("aria-label", `${name}: ${now()}`); };
  addEventListener("set", paint);
  paint();
  return b;
}
export const soundButton = () => turner("Sound", "speaker", () => (progress.sound ? "Sound on" : "Sound off"), () => setSound(!progress.sound));
export const paceButton = () => turner("Speed", "clock", () => `Speed: ${PACE[progress.pace].toLowerCase()}`, () => setPace(PACES[(PACES.indexOf(progress.pace) + 1) % PACES.length]));
export const settingsButton = () => button([img("gear", 2), h("span", {}, "Settings")], "tool", settings, { "aria-label": "Settings" });

/** A window on top of the game. The game waits behind it. */
export function sheetOver(cls, label, title, ...kids) {
  const was = S.paused, mine = S;
  S.paused = true;
  const d = h("dialog", { class: cls, "aria-label": label }, h("div", { class: "cover" }, h("h2", {}, title), button("Close", "key", () => d.close()), ...kids));
  d.addEventListener("close", () => { d.remove(); if (S === mine) S.paused = was; });
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
  sound("paper");
  return d;
}
export const HATS = ["No hat", "Hard hat", "Party hat", "Chef hat", "Crown"];
export function settings() {
  const row = (name, says, control) => h("div", { class: "set" }, h("div", {}, h("b", {}, name), h("p", {}, says)), control);
  const pick = (id, label, options, value, on) => choice(id, label, options.map(([v, l]) => ({ id: v, label: l })), value, (v) => { on(v); dispatchEvent(new Event("set")); sound("tap"); });
  const yes = [["off", "Off"], ["on", "On"]], flag = (v) => (v ? "on" : "off");
  const name = h("input", { type: "text", maxlength: "16", value: progress.name, autocomplete: "off", spellcheck: "false", id: "who", oninput: (e) => { save({ ...progress, name: cleanName(e.target.value).trim() }); } });
  const wipe = button("Erase everything", "key", () => { if (wipe.dataset.sure) { erase(); return visit("/play/"); } wipe.dataset.sure = "1"; wipe.textContent = "All of it? Press again"; });
  sheetOver("book set-up", "Settings", "Settings", h("div", { class: "leaf" },
    row("Speed", "Slow gives you twice as long. With my pace there's no clock, and Pim waits for you when something goes wrong. Every step waits every time.", pick("pace", "Speed", Object.entries(PACE), progress.pace, setPace)),
    row("Sound", "Beeps, and a short tune.", pick("sound", "Sound", yes, flag(progress.sound), (v) => setSound(v === "on"))),
    row("Less motion", "No walking, shaking or confetti.", pick("still", "Less motion", yes, flag(progress.still), (v) => { save({ ...progress, still: v === "on" }); S.still = still(); })),
    row("Bigger words", "For small screens and tired eyes.", pick("big", "Bigger words", yes, flag(progress.big), (v) => { save({ ...progress, big: v === "on" }); S.fit(); })),
    !FRAME && row("Pim's hat", "It doesn't help. Pim thinks it helps.", pick("hat", "Pim's hat", HATS.map((l, i) => [String(i), l.replace(" hat", "")]), String(look(progress.hat).hat), (v) => save({ ...progress, hat: dressed({ ...look(progress.hat), hat: Number(v) }) }))),
    !FRAME && row(h("label", { for: "who" }, "Your name"), `For the pictures you make and your certificates. ${signedIn() ? "It goes with your account, and" : "It stays on this computer, and"} it's never in a link.`, name),
    ON && row("Your account", signedIn() ? "You're signed in. Your page, your downloads and signing out are in here." : "The same game on your phone and your computer. You don't need one.", button(signedIn() ? "Open it" : "Save with an email", "key", (e) => { e.target.closest("dialog").close(); account(); }, { "data-do": "account" })),
    ON && row("Count me", "Whether Pim may remember that this browser was here before. It never says who you are. With No, nothing you do is counted.", pick("count", "Count me", [["yes", "Yes"], ["", "Just the jobs"], ["no", "No"]], progress.counting, setCounting)),
    FRAME && row("Where your score is saved", "In this browser, if it lets a page inside a page save anything. It isn't sent anywhere.", h("span", {})),
    !FRAME && !signedIn() && row("Where your game is saved", "In this browser, on this device. It's here when you come back. It isn't on your other devices, and clearing your browser clears it too.", h("span", {})),
    row("Start over", FRAME ? "Your score on this job." : "Scores, badges and everything Pim has done to you.", wipe)));
}

/** The talking box. It moves on by itself, and stops for you when something matters or when you asked it to. */
export function talker(el) {
  const face = h("canvas", { width: 30, height: 30, class: "face", "aria-hidden": "true" });
  const name = h("b", {}), words = h("p", { "aria-hidden": "true" }), read = h("p", { class: "sr", "aria-live": "polite" });
  const on = button("", "key go", () => press());
  // One press instead of ten: everything goes by quickly until something goes wrong, or it's your turn
  const ahead = button("Skip ahead", "text ahead", () => { S.rush(true); press(); }, { hidden: true });
  const state = h("p", { class: "state", hidden: true });
  // Nobody is drawn twice: whoever is standing on the stage doesn't get a portrait down here as well
  const here = (who) => S.actors.some((a) => !a.gone && (who === "pim" ? a.kind === "pim" || a.pim : who === "raccoon" ? a.kind === "raccoon" : a.name === who));
  on.hidden = true;
  el.append(state, face, h("div", { class: "words" }, name, words, read), h("div", { class: "keys" }, on, ahead));
  let done, typing, said = 0;
  const press = () => { S.hurry(); const f = done; done = undefined; f?.(); };
  let mood = "calm";
  const portrait = (who) => {
    const g = face.getContext("2d");
    g.clearRect(0, 0, 30, 30);
    rect(g, who === "pim" ? "#BFE3DC" : who === "raccoon" ? "#F7C9A5" : "#E4D7F5", 0, 0, 30, 30);
    if (who === "pim") pim(g, 15, 38, { mood });
    else if (who === "raccoon") raccoon(g, 13, 32, {});
    else if (who?.startsWith("pic:")) picture(g, who.slice(4), 6, 6, 2);
    else if (who) person(g, 14, 37, who, { arms: false });
  };
  const show = (label, text, who, m = "calm") => {
    clearInterval(typing);
    mood = m;
    if (who && here(who)) who = undefined;
    portrait(who);
    face.hidden = !who;
    name.hidden = !label;
    name.textContent = label;
    read.textContent = label ? `${label}: ${text}` : text;
    words.textContent = text;
    if (still() || S.fast) return;
    let n = 0;
    words.textContent = "";
    typing = setInterval(() => { n += 2; words.textContent = text.slice(0, n); if (n >= text.length) clearInterval(typing); }, 16);
  };
  const wait = (ms, big) => new Promise((ok) => {
    const stop = progress.pace === "step" || (big && calm());
    if (big) S.rush(false);
    done = ok;
    on.hidden = false;
    on.classList.toggle("quiet", !stop);
    on.replaceChildren(stop ? "Go on" : "Skip", h("i", { "aria-hidden": "true" }, "space"));
    ahead.hidden = stop || S.fast || ++said < 2;
    if (!stop) S.read(ms * (calm() ? 1.25 : 1)).then(() => { if (done === ok) { done = undefined; ok(); } });
  });
  /** The little tab on the box: whose turn is it, or what just happened. "you" is gold, "pim" is quiet. */
  const turn = (whose, text) => { state.hidden = !text; state.textContent = text ?? ""; state.dataset.turn = whose; if (whose === "you") { S.rush(false); ahead.hidden = true; } };
  const rest = () => { on.hidden = ahead.hidden = true; S.rush(false); };
  return {
    show, press, on, el, turn, rest,
    /** Nobody says this. It's what happened, with a word for it on the tab: "good", "bad" or "plain". */
    note: async (kind, label, text, { pic, big = true } = {}) => { turn(kind, label); show("", text, pic); await wait(900 + 42 * text.length, big); },
    /** Your turn: the question and its answers, together in the box. `pick` answers it from somewhere else, like a card you throw. */
    pick(question, options, { cls = "", tab = "Your turn", focus } = {}) {
      rest();
      turn("you", tab);
      let end;
      const done = new Promise((ok) => { end = ok; });
      const pick = (i) => { if (!end) return; removeEventListener("keydown", key, true); form.remove(); el.classList.remove("choose"); turn("pim", ""); show("", ""); end(i); end = undefined; };
      const key = (e) => {
        if (!form.isConnected) return removeEventListener("keydown", key, true);
        if (e.metaKey || e.ctrlKey || e.altKey || S.paused || document.querySelector("dialog[open]") || (e.key === "Enter" && /^(BUTTON|A)$/.test(e.target.tagName))) return;
        const i = options.findIndex((o, k) => (o.keys ?? [String(k + 1)]).includes(e.key));
        if (i < 0) return;
        e.preventDefault(); e.stopImmediatePropagation();
        pick(i);
      };
      const list = options.map((o, i) => button(o.label, `key ${o.cls ?? ""}`, () => pick(i), o.more));
      const form = h("div", { class: `choosing ${cls}`, role: "group", "aria-label": question }, h("p", { class: "asks" }, question), h("div", { class: "pick", style: `--n:${options.length}` }, list));
      show("", question);
      el.append(form);
      el.classList.add("choose");
      addEventListener("keydown", key, true);
      if (focus) list[0].focus({ preventScroll: true });
      return { done, pick };
    },
    pim: (text, m) => show("Pim", text, "pim", m),
    /** `big` is for what matters: at your own pace, that's where it waits. */
    say: async (label, text, who, m, big = true) => { show(label, text, who, m); await wait(900 + 42 * text.length, big); },
    /** A breath before the next thing, so there's time to change your mind. */
    hold: (big) => (calm() ? wait(1100, big) : Promise.resolve()),
  };
}
addEventListener("keydown", (e) => {
  if (e.key !== " " || e.repeat || /^(BUTTON|A|INPUT|TEXTAREA|SUMMARY)$/.test(e.target.tagName) || document.querySelector("dialog[open]")) return;
  const on = app.querySelector(".talk .go");
  if (on && !on.hidden && !on.disabled && !S.paused) { e.preventDefault(); on.click(); }
});
// Browsers only allow sound after a click, so the tune waits for one
addEventListener("pointerdown", () => progress.sound && music(true), { once: true });
