// The way in: a crossroads with three places, and a map for each of them.
import { dare, daily, starsOf, streakOf, summary } from "../engine/progress.mjs";
import { standing } from "../engine/exam.mjs";
import { weekly } from "../engine/weekly.mjs";
import { box, bush, C, meadow, picture, rect, shed, tree, van } from "./art.mjs";
import { notebook } from "./book.mjs";
import { course, missions, workshop } from "./missions.mjs";
import { news } from "./api.mjs";
import { done, frame, home, link, nextOf, progress, S, settingsButton, sound, soundButton, stars, starsIn, still, today, visit, xp } from "./shell.mjs";
import { img } from "./stage.mjs";
import { button, h } from "./ui.mjs";

const inWorld = (w) => missions.filter((m) => m.world === w.id);
const got = (ms) => ms.filter(done).length;
const played = (ms) => ms.filter((m) => progress.missions[m.id]).length;
const bookButton = () => button([img("book", 2), h("span", {}, "Notebook")], "tool", () => notebook(), { "aria-label": "Notebook" });
const trophies = () => played(missions) > 0 && link([img("star", 2), h("span", {}, "Trophies")], "/play/done/", "tool", { "aria-label": "Trophies" });

/** Pim walks somewhere, then the page changes. */
function walkers(p, step) {
  let going = false;
  return (a, i, path) => a.addEventListener("click", async (e) => {
    if (still() || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (going) return;
    going = true;
    sound("step");
    const s = step(i);
    await S.go(p, s.x, s.y, 300);
    visit(path);
  }, { capture: true });
}

// ---- the three houses
const HOUSES = {
  home(g, x, y, lit, sway) {
    rect(g, "rgba(28,22,38,.16)", x - 34, y - 1, 72, 4);
    box(g, "#FBE3B8", x - 32, y - 30, 64, 30); for (let i = 0; i < 18; i++) { rect(g, C.ink, x - 18 - i - 1, y - 48 + i, 36 + i * 2 + 2, 2); rect(g, i % 4 === 3 ? "#B83A32" : C.red, x - 18 - i, y - 48 + i, 36 + i * 2, 1); }
    box(g, C.paper, x + 12, y - 58, 9, 14); rect(g, C.red, x + 11, y - 59, 11, 3); if (!sway) rect(g, C.white, x + 15, y - 66, 5, 4); else rect(g, C.white, x + 17, y - 69, 6, 4);
    box(g, C.teal, x - 6, y - 19, 12, 19); rect(g, C.gold, x + 2, y - 10, 2, 2);
    for (const a of [-25, 13]) { box(g, lit ? C.gold : C.glass, x + a, y - 22, 12, 11); rect(g, C.ink, x + a + 5, y - 22, 2, 11); }
    for (let i = 0; i < 6; i++) { rect(g, C.ink, x - 52 + i * 4, y - 9, 3, 9); rect(g, C.white, x - 51 + i * 4, y - 8, 1, 8); } rect(g, C.white, x - 52, y - 6, 22, 1);
    rect(g, C.ink, x + 42, y - 12, 2, 12); box(g, C.you, x + 38, y - 18, 11, 7);
  },
  work(g, x, y, lit) {
    shed(g, x + 26, y - 4, { w: 30, h: 20, roof: C.them, wall: C.wood, lit });
    shed(g, x - 8, y, { w: 54, h: 30, roof: C.you, wall: "#F3D9A4", lit });
    rect(g, C.ink, x - 30, y - 34, 44, 9); rect(g, C.paper, x - 29, y - 33, 42, 7); picture(g, "tag", x - 27, y - 34); rect(g, C.ink, x - 15, y - 31, 24, 1); rect(g, C.ink, x - 15, y - 29, 18, 1);
  },
  lab(g, x, y, lit, sway) {
    rect(g, "rgba(28,22,38,.16)", x - 34, y - 1, 72, 4);
    box(g, "#B9A6E3", x - 32, y - 34, 64, 34); for (let i = 5; i < 62; i += 7) rect(g, "rgba(28,22,38,.12)", x - 32 + i, y - 33, 1, 32);
    rect(g, C.ink, x - 36, y - 40, 72, 7); rect(g, "#6A4FA3", x - 35, y - 39, 70, 5);
    rect(g, C.ink, x + 20, y - 62, 2, 22); rect(g, sway ? C.red : "#8C2A23", x + 18, y - 65, 6, 5); rect(g, C.ink, x + 14, y - 54, 14, 2);
    box(g, C.dark, x - 26, y - 21, 14, 21); picture(g, "gear", x - 24, y - 19);
    box(g, "#1F3B2D", x - 4, y - 27, 30, 18); for (let i = 0; i < 4; i++) rect(g, C.green, x - 1, y - 24 + i * 3, lit ? 6 + ((i * 7 + sway * 5) % 18) : 4, 1);
  },
};

export function crossroads() {
  const beat = dare(location.hash), all = played(missions), day = daily(today(), missions), job = missions.find((m) => m.id === day.mission), run = streakOf(progress.days, today()), fresh = progress.days[today()];
  const { talk } = frame(`${course.title} | Over My Dead Bot`, { cls: "map cross", tall: true, bar: [h("a", { href: "/", class: "home" }, "over my dead bot"), h("span", { class: "grow" }), all > 0 && h("span", { class: "count", "aria-label": `${starsIn(missions)} of ${missions.length * 3} stars` }, img("star", 2), `${starsIn(missions)}/${missions.length * 3}`), all > 0 && h("span", { class: "count", id: "xp" }, `${xp()} XP`), trophies(), all > 0 && bookButton(), settingsButton(), soundButton()] });
  const mine = S;
  const at = (i) => (S.tall ? { x: [S.W * 0.3, S.W * 0.68, S.W * 0.32][i], y: 118 + i * 96 } : { x: S.W * [0.19, 0.5, 0.81][i], y: S.H * [0.6, 0.57, 0.6][i] });
  const step = (i) => ({ x: at(i).x + (S.tall ? (i === 1 ? -44 : 48) : 0), y: at(i).y + (S.tall ? 8 : 12) });
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: "happy", hat: progress.hat });
  const rest = () => (S.tall ? { x: S.W * 0.84, y: 122 } : { x: S.W * 0.664, y: S.H * 0.6 });
  const walk = walkers(p, step);
  S.pin(h("div", { class: "title" }, h("h1", { tabindex: "-1" }, course.title), beat !== undefined && h("p", { class: "dare" }, `Someone scored ${beat}. Your turn.`)), () => [S.W / 2, S.tall ? 6 : S.H * 0.05]);
  course.worlds.forEach((w, i) => {
    const ms = inWorld(w), n = played(ms);
    const a = link([h("span", { class: "nm" }, w.name), h("span", { class: "says" }, w.says), h("span", { class: "new" }, n ? [`${got(ms)}/${ms.length} jobs `, img("star", 2), String(starsIn(ms))] : i ? `${ms.length} jobs` : "Start here")], `/play/${w.id}/`, "place world", { "data-world": w.id, "data-next": !n && !i && !all ? "1" : undefined });
    walk(a, i, `/play/${w.id}/`);
    S.pin(a, () => { const q = at(i); return S.tall ? [q.x + (i === 1 ? -4 : 4), q.y + 5, 118] : [q.x, q.y + 5, Math.min(118, S.W / 3 - 10)]; });
  });
  // Smaller things to do, along the bottom
  const papers = Object.values(standing(course, missions, progress)).filter((s) => s.passed).length;
  const extra = [
    link([h("span", { class: "nm" }, img("calendar", 2), "Job of the day"), h("span", { class: "new" }, fresh !== undefined ? `Done: ${fresh}${run > 1 ? `, ${run} days in a row` : ""}` : job.title)], "/play/today/", "place small today"),
    link([h("span", { class: "nm" }, "Job of the week")], "/play/weekly/", "place small week", { title: missions.find((m) => m.id === weekly(missions).mission).title }),
    link([h("span", { class: "nm" }, img("moon", 2), "Night shift"), progress.night > 0 && h("span", { class: "new" }, `Best: ${progress.night}`)], "/play/night/", "place small night"),
    link([h("span", { class: "nm" }, img("gear", 2), workshop.title), progress.workshop.length > 0 && h("span", { class: "new" }, `${progress.workshop.length}/${workshop.endings.length} endings`)], "/play/workshop/", "place small shop"),
    link([h("span", { class: "nm" }, img("page", 2), "The inspector"), h("span", { class: "new" }, papers ? `${papers} of ${course.papers.length} stamped` : "Get certified")], "/play/inspector/", "place small desk"),
  ];
  extra.forEach((a, i) => S.pin(a, () => (S.tall ? [i < 4 ? S.W * [0.27, 0.73][i % 2] : S.W / 2, 372 + Math.floor(i / 2) * 27, 88] : [S.W * [0.13, 0.33, 0.5, 0.67, 0.87][i], S.H - 21, [84, 50, 50, 50, 84][i]])));
  let poke = 0;
  S.scene = {
    layout() { Object.assign(p, rest()); },
    back(g, t) {
      const hz = S.tall ? 62 : Math.round(S.H * 0.4), sway = still() ? 0 : Math.floor(t / 900) % 2;
      meadow(g, S.W, S.H, hz, t, { calm: still() });
      const dots = [], hub = S.tall ? { x: S.W / 2, y: 0 } : { x: S.W / 2, y: S.H * 0.8 };
      const line = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4); for (let j = 0; j <= n; j++) dots.push([a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n]); };
      if (S.tall) { line(rest(), step(0)); line(step(0), step(1)); line(step(1), step(2)); line(step(2), { x: S.W / 2, y: S.H }); } else { for (let i = 0; i < 3; i++) line(step(i), hub); line(hub, { x: S.W / 2, y: S.H + 6 }); }
      for (const [x, y] of dots) rect(g, C.path2, x - 9, y - 4, 18, 10);
      for (const [x, y] of dots) rect(g, C.path, x - 8, y - 4, 16, 8);
      if (S.tall) { tree(g, S.W - 14, 210, 1, sway); tree(g, 14, 262, 1, sway); bush(g, S.W - 20, 330); } else { tree(g, S.W * 0.02, hz + 10, 1, sway); tree(g, S.W * 0.335, hz + 6, 1, sway); tree(g, S.W * 0.665, hz + 6, 1, 1 - sway); tree(g, S.W * 0.985, hz + 12, 1, sway); bush(g, S.W * 0.36, S.H * 0.95); bush(g, S.W * 0.64, S.H * 0.97); }
      course.worlds.forEach((w, i) => HOUSES[w.id](g, at(i).x, at(i).y, played(inWorld(w)) > 0 || !i, sway));
    },
    tap(x, y) {
      if (Math.hypot(x - p.x, y - (p.y - 18)) < 20) { poke = (poke + 1) % course.pokes.length; p.mood = ["happy", "oops", "ask"][poke % 3]; sound("tap"); return talk.pim(course.pokes[poke], p.mood); }
      const i = course.worlds.findIndex((_, k) => Math.abs(at(k).x - x) < 36 && y < at(k).y && y > at(k).y - 50);
      if (i >= 0) return S.layer.querySelector(`[data-world="${course.worlds[i].id}"]`).click();
      if (!still() && y > (S.tall ? 66 : S.H * 0.45)) S.go(p, x, y, 120);
    },
  };
  S.fit();
  // The shortest way in: the next job, wherever you were
  const at0 = course.worlds.find((w) => { const ms = inWorld(w), n = got(ms); return played(ms) && n < ms.length; }) ?? course.worlds.find((w) => got(inWorld(w)) < inWorld(w).length);
  const next = at0 && nextOf(inWorld(at0)), retry = next && progress.missions[next.id];
  if (!all) talk.show("Meet Pim", "I'm Pim, your AI assistant! I do what I'm told. By anyone. Press Play, or pick a place.", "pim", "happy");
  else if (next) talk.pim(retry ? `${next.title.replace(/[^?!.]$/, "$&.")} Let's try that one again!` : `Next: ${next.title.replace(/[^?!.]$/, "$&.")} Coming?`, "happy");
  else talk.pim(`${starsIn(missions)} of ${missions.length * 3} stars. Everybody's still here, too.`, "happy");
  news().then((t) => t && S === mine && talk.pim(t, "happy")).catch(() => {});
  let on = talk.on;
  const main = (label, path) => { const a = link([label, h("i", { "aria-hidden": "true" }, "→")], path, "key go big"); on.replaceWith(a); on = a; };
  main(all ? (retry ? "Try again" : next ? "Next job" : "Job of the day") : "Play", next ? `/play/${next.id}/` : "/play/today/");
  return { talk, main };
}

// ---- one town
const ROOFS = [["#E0483E", C.wood], ["#4C9BFF", "#F3D9A4"], ["#F28CB1", "#FBF6E9"], ["#5FB35A", C.wood], ["#FF8A3D", "#C98B47"], ["#8C6FCB", "#E4D7F5"], ["#FFCF4A", "#9AA6B8"]];
export function map(w) {
  const ms = inWorld(w), s = summary(progress, course, ms), next = nextOf(ms), retry = next && progress.missions[next.id], beat = dare(location.hash), top = Math.ceil(ms.length / 2);
  const dusk = w.id === "lab";
  const { talk, box: stage } = frame(`${w.name} | ${course.title}`, { cls: "map town", tall: true, bar: [home("/play/", "Crossroads"), h("span", { class: "mt" }, h("span", {}, w.name)), h("span", { class: "grow" }), h("span", { class: "count", "aria-label": `${starsIn(ms)} of ${ms.length * 3} stars` }, img("star", 2), `${starsIn(ms)}/${ms.length * 3}`), h("span", { class: "count", id: "xp" }, `${xp()} XP`), trophies(), bookButton(), settingsButton(), soundButton()] });
  const PITCH = 47;
  stage.style.setProperty("--need", `${(ms.length * PITCH + 84) * 2}px`);
  const at = (i) => {
    if (S.tall) return { x: i % 2 ? S.W - 26 : 26, y: 60 + (S.H - 70) * ((i + 0.72) / ms.length) };
    const row = i < top ? 0 : 1, n = row ? ms.length - top : top, k = row ? n - 1 - (i - top) : i;
    return { x: S.W * (0.085 + (0.83 * (k + (row && n < top ? 0.5 : 0))) / (top - 1)), y: S.H * (row ? 0.855 : 0.475) + (k % 2 ? 3 : 0) };
  };
  const step = (i) => { const a = at(i); return { x: a.x + (S.tall ? (i % 2 ? -34 : 34) : 25), y: a.y + 3 }; };
  const here = Math.max(0, ms.indexOf(next ?? ms[0]));
  const p = S.add({ kind: "pim", ...step(here), mood: "happy", hat: progress.hat });
  const thief = S.add({ kind: "raccoon", x: 0, y: 0, dir: -1 });
  let hiding = 0, poke = 0;
  const hide = () => { const a = at(0), mid = (i) => [(at(i).x + at(i + 1).x) / 2, a.y - 20]; [thief.x, thief.y] = S.tall ? [S.W * [0.56, 0.8, 0.68][hiding % 3], a.y - 30] : mid([2, 3, 1][hiding % 3]); };
  S.pin(h("div", { class: "title sign-post" }, h("h1", { tabindex: "-1" }, w.place), beat !== undefined && h("p", { class: "dare" }, `Someone scored ${beat} here. Your turn.`)), () => [S.W / 2, S.tall ? 8 : S.H * 0.04]);
  const walk = walkers(p, step);
  ms.forEach((m, i) => {
    const r = progress.missions[m.id];
    const a = link([h("span", { class: "nm" }, m.title), r && done(m) ? stars(starsOf(r.best)) : r ? h("span", { class: "new" }, "Try again") : h("span", { class: "new" }, m === next ? "Go!" : m.teaches)], `/play/${m.id}/`, "place", { "data-next": m === next ? "1" : undefined, "data-id": m.id });
    walk(a, i, `/play/${m.id}/`);
    S.pin(a, () => { const q = at(i); if (S.tall) return [i % 2 ? S.W * 0.33 : S.W * 0.67, q.y - 27, S.W * 0.54]; const wide = S.W / top - 4; return [Math.max(wide / 2 + 2, Math.min(S.W - wide / 2 - 2, q.x)), q.y + 4, wide]; });
  });
  // What earlier mistakes left lying around
  const left = course.leftovers.filter((l) => progress.flags[l.flag]).map((l) => ({ ...l, i: ms.findIndex((m) => l.flag.startsWith(`${m.id}/`)) })).filter((l) => l.i >= 0);
  const spot = (l) => { const a = at(l.i); return { x: a.x + (S.tall ? (l.i % 2 ? -26 : 14) : -34), y: a.y - 12 }; };
  S.scene = {
    layout() { Object.assign(p, step(here)); hide(); },
    back(g, t) {
      const hz = S.tall ? 40 : Math.round(S.H * 0.24), sway = still() ? 0 : Math.floor(t / 900) % 2;
      meadow(g, S.W, S.H, hz, t, { calm: still(), dusk });
      const dots = [];
      for (let i = 0; i < ms.length - 1; i++) { const a = step(i), b = step(i + 1), turn = !S.tall && i === top - 1 ? [{ x: S.W - 5, y: a.y }, { x: S.W - 5, y: b.y }] : []; let was = a; for (const q of [...turn, b]) { const n = Math.ceil(Math.hypot(q.x - was.x, q.y - was.y) / 4); for (let j = 0; j <= n; j++) dots.push([was.x + ((q.x - was.x) * j) / n, was.y - 2 + ((q.y - was.y) * j) / n]); was = q; } }
      for (const [x, y] of dots) rect(g, C.path2, x - 7, y - 4, 14, 9);
      for (const [x, y] of dots) rect(g, C.path, x - 6, y - 4, 12, 7);
      if (!S.tall) { tree(g, 6, hz + 6, 1, sway); tree(g, S.W * 0.98, hz + 5, 1, 1 - sway); if (w.id === "work") van(g, S.W - 27, S.H * 0.93, { color: C.you, label: "VAN 1" }); }
      ms.forEach((m, i) => {
        const a = at(i), r = progress.missions[m.id], n = starsOf(r?.best ?? 0), [roof, wall] = ROOFS[(i + (w.id === "work" ? 1 : w.id === "lab" ? 5 : 0)) % 7];
        shed(g, a.x, a.y, { w: 36, h: 23, roof, wall, lit: !!r || m === next });
        rect(g, C.ink, a.x - 17, a.y - 21, 12, 12); rect(g, C.paper, a.x - 16, a.y - 20, 10, 10); picture(g, m.picture ?? "star", a.x - 15, a.y - 19);
        for (let j = 0; j < n * 3; j++) { const x = a.x - 20 + ((j * 13) % 42), y = a.y + 1 + (j % 2) * 2; rect(g, [C.red, C.gold, C.pink][j % 3], x, y - 3, 3, 3); rect(g, C.grass3, x + 1, y, 1, 3); }
        if (n === 3) { rect(g, C.ink, a.x + 14, a.y - 50, 1, 20); rect(g, C.gold, a.x + 15, a.y - 50 + (sway ? 1 : 0), 9, 6); }
      });
      for (const l of left) { const q = spot(l); rect(g, "rgba(28,22,38,.2)", q.x - 1, q.y + 17, 20, 3); picture(g, l.picture, q.x, q.y, 2); }
    },
    over(g) { bush(g, thief.x - 2, thief.y + 4, 1.4); },
    tap(x, y) {
      const l = left.find((q) => { const a = spot(q); return x > a.x - 3 && x < a.x + 21 && y > a.y - 3 && y < a.y + 21; });
      if (l) { sound("tap"); return talk.pim(l.says, "happy"); }
      if (Math.hypot(x - thief.x, y - 10 - thief.y) < 18) { hiding++; hide(); sound("star"); S.burst(x, y, [C.grass2, C.grass3, C.gold]); return talk.show("A raccoon", "You didn't see me. If anyone asks, Pim gave me these.", "raccoon"); }
      if (Math.hypot(x - p.x, y - (p.y - 18)) < 20) { poke = (poke + 1) % course.pokes.length; p.mood = ["happy", "oops", "ask"][poke % 3]; sound("tap"); return talk.pim(course.pokes[poke], p.mood); }
      const i = ms.findIndex((_, k) => Math.abs(at(k).x - x) < 20 && y < at(k).y && y > at(k).y - 40);
      if (i >= 0) S.layer.querySelector(`[data-id="${ms[i].id}"]`).click();
    },
  };
  hide();
  S.fit();
  if (S.tall && here > 1) S.layer.querySelector("[data-next]")?.scrollIntoView({ block: "center" });
  if (!s.played) talk.pim(`${w.hello} Pick a job, or press Play.`, "happy");
  else if (next) talk.show("Pim", retry ? `${next.title.replace(/[^?!.]$/, "$&.")} No star there yet. Let's try again!` : `Next: ${next.title.replace(/[^?!.]$/, "$&.")} Coming?`, "pim", "happy");
  else talk.pim(w.done, "happy");
  talk.on.replaceWith(next ? link([retry ? "Try again" : s.played ? "Next job" : "Play", h("i", { "aria-hidden": "true" }, "→")], `/play/${next.id}/`, "key go big") : link("The inspector →", "/play/inspector/", "key go big"));
}
