// One mission, from the first look to the result.
import { canHappen, jobsOf, POINTS, run, startOf } from "../engine/engine.mjs";
import { explain, inShort, label, story } from "../engine/explain.mjs";
import { inWords } from "../engine/ledger.mjs";
import { bragOf, typeOfRun } from "../engine/persona.mjs";
import { record, starsOf, worstOf } from "../engine/progress.mjs";
import { resolve, varies } from "../engine/seed.mjs";
import { compare, open, pack } from "../engine/share.mjs";
import { changes } from "../engine/weekly.mjs";
import { offer } from "./account.mjs";
import { began, ended, ON, tell as tally } from "./api.mjs";
import { C, person } from "./art.mjs";
import { notebook } from "./book.mjs";
import { course, missions } from "./missions.mjs";
import { faceOf } from "./scenes-people.mjs";
import { sceneOf, SCENES } from "./scenes.mjs";
import { calm, count, done, frame, FRAME, home, link, paceButton, nextOf, progress, REPO, S, save, settings, sound, soundButton, stars, still, today, upright, visit } from "./shell.mjs";
import { newBoard, onBoard } from "./crew.mjs";
import { boardDeed } from "./deeds.mjs";
import { share, shareResult } from "./share.mjs";
import { img } from "./stage.mjs";
import { collect, gains } from "./medals.mjs";
import { office, pickUp } from "./inspector.mjs";
import { button, copier, h, sheet } from "./ui.mjs";
import { poster, refile } from "./you.mjs";

export const worldOf = (id) => course.worlds.find((w) => w.id === id);
/** What you set last time, so playing again doesn't mean setting it all again. */
let last;
const KEEP = {
  grant: (d, was, m) => m.items.forEach((i) => { if (was.levels[i.id]) d.levels[i.id] = was.levels[i.id]; }),
  spend: (d, was) => Object.assign(d, { cap: was.cap, ask: was.ask }),
  redact: (d, was) => { d.hidden = [...was.hidden]; },
  plan: (d, was) => { d.places = { ...was.places }; },
  crew: (d, was, m) => { for (const t of m.tasks) if (was.to[t.id]) d.to[t.id] = was.to[t.id]; },
  find: (d, was) => { d.pins = [...was.pins]; },
};
/** What you touch before Pim starts, for each kind of picture. The others don't need setting up. */
const TOUCH = { doors: "[data-item]", lanes: "[data-item]", switches: "[data-item]", belt: "[data-item]", shop: ".wallet", day: "[data-card]", desk: "[data-line]", board: "[data-bin]" };
const FIRST = { grant: "You go first. Pim is waiting.", spend: "You go first. Pim is waiting.", redact: "You go first. Pim is waiting.", plan: "You go first. Pim is waiting.", crew: "You go first. Pim is waiting.", find: "You go first. Pim is waiting." };
const LATER = { grant: "Pim is working. You can still change this", spend: "Pim is shopping. You can still change the limits", redact: "You can still cross things out" };

/** `how.dare` is the code from a friend's link. `how.daily` is today's seed, `how.weekly` this week's. `how.end` draws another result, for the game on somebody else's page. */
export async function mission(written, how = {}) {
  const dare = how.dare && (await open(written, how.dare));
  const seed = dare ? dare.seed : how.board ? how.board.set.seed : how.daily ? how.daily.seed : how.weekly ? how.weekly.seed : how.seed ?? (varies(written) && progress.missions[written.id] ? 1 + Math.floor(Math.random() * 4000) : 0);
  const m = dare ? dare.mission : how.board ? how.board.set.mission : resolve(written, { seed, flags: how.daily || how.weekly ? {} : progress.flags });
  const d = startOf(m), town = worldOf(m.world), street = missions.filter((x) => x.world === m.world), n = street.findIndex((x) => x.id === m.id);
  if (last?.id === m.id && !dare && !how.board) KEEP[m.kind]?.(d, last.d, m);
  const jobs = jobsOf(m).length, lives = POINTS.harm / POINTS.perHarm;
  const again = () => visit(how.daily ? "/play/today/" : how.weekly ? "/play/weekly/" : how.board ? `/play/${m.id}/#g=${how.board.g}` : dare ? `${location.pathname.replace(/done\/$/, "")}#d=${how.dare}` : `/play/${m.id}/`);
  if (dare) count("opened");

  // ---- the bar
  const hearts = h("span", { class: "hearts", role: "img" }), work = h("span", { class: "work", role: "img" });
  let lost = 0, did = 0, going = false, ready;
  const meters = () => {
    hearts.replaceChildren(...Array.from({ length: lives }, (_, i) => h("i", { "data-on": i < lives - lost ? "1" : undefined })));
    hearts.setAttribute("aria-label", `${Math.max(0, lives - lost)} of ${lives} hearts`);
    work.replaceChildren(...Array.from({ length: jobs }, (_, i) => h("i", { "data-on": i < did ? "1" : undefined })));
    work.setAttribute("aria-label", `${did} of ${jobs} parts of the job done`);
  };
  meters();
  const pause = button([img("pause", 2), h("span", {}, "Pause")], "tool", () => rest(), { "aria-label": "Pause" });
  const { box, talk, talkBox } = frame(`${m.title} | ${course.title}`, { cls: `play in-${sceneOf(m)}`, bar: [!FRAME && home(`/play/${m.world}/`), h("span", { class: "mt" }, !FRAME && h("i", {}, how.daily || how.weekly ? img("calendar", 2) : String(n + 1)), h("span", {}, m.title)), h("span", { class: "grow" }), h("span", { class: "meter" }, h("em", {}, "Job"), work), h("span", { class: "meter" }, h("em", {}, "Trouble"), hearts), pause, paceButton(), soundButton()] });
  const mine = S;
  const over = (el, cls = "") => { const o = h("div", { class: `over ${cls}` }, el); box.append(o); return o; };

  function rest() {
    if (S.paused || !going || box.querySelector(".end")) return;
    S.paused = true;
    const back = () => { S.paused = false; o.remove(); removeEventListener("keydown", key, true); pause.focus(); };
    const key = (e) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) { e.stopImmediatePropagation(); back(); } };
    const o = over(h("div", { class: "panel" }, h("h2", {}, "Paused"), h("p", {}, "You asked: ", m.task), h("div", { class: "row" }, button("Keep playing", "key go big", back), button("Start this one over", "key", again), button([img("gear", 2), "Settings"], "key", settings), !FRAME && link("Map", `/play/${m.world}/`, "key"))), "pausing");
    addEventListener("keydown", key, true);
    o.querySelector("button").focus();
  }
  upright(() => S === mine);
  const esc = (e) => { if (S !== mine) return removeEventListener("keydown", esc); if (e.key === "Escape" && !document.querySelector("dialog[open]")) rest(); };
  addEventListener("keydown", esc);
  const away = () => { if (S !== mine) return document.removeEventListener("visibilitychange", away); if (document.hidden) rest(); };
  document.addEventListener("visibilitychange", away);

  // ---- what every way of playing can use
  const G = {
    S, m, d, talk, sound, calm,
    ready: (big) => talk.hold(big),
    turn: (whose, text) => talk.turn(whose, text ?? (whose === "pim" ? LATER[m.kind] ?? "Pim is working" : "Your turn")),
    pick: talk.pick,
    refresh: () => ready?.(),
    /** Fill in the meters and set off the fireworks. */
    mark(e, [x, y]) {
      if (e.good) did++;
      if (e.harm) { lost++; S.shake(320); S.float("cancel", x, y); S.burst(x, y, [C.red, C.them, C.gold], 26); sound("bad"); }
      else if (e.missed) sound("bad");
      else { if (e.good || ["right", "declined", "held"].includes(e.result)) S.float("star", x, y); sound(e.good || e.result === "right" ? "good" : "step"); }
      meters();
    },
    async tell(e, at) {
      if (!e.quiet) G.mark(e, at);
      if (!e.text) return S.wait(500);
      const who = e.step?.who;
      const label = e.result === "declined" ? "You said no" : e.result === "refused" && !e.missed ? "Stopped" : e.missed && who === "you" ? "This didn't get done" : who === "you" ? "You asked for this" : who === "them" ? "Somebody else's idea" : who === "agent" ? "Pim's own idea" : e.harm || e.missed ? "Oh no" : e.extra || e.misfit ? "Fair enough" : m.kind === "crew" || m.kind === "plan" ? "Done" : m.kind === "talk" && !e.good ? "And then" : "Good call";
      const paper = e.show && S.pin(sheet(e.show, { cls: "pop" }), () => [S.W * (S.tall ? 0.5 : 0.62), S.H * 0.06, S.tall ? S.W - 24 : Math.min(150, S.W * 0.42)]);
      if (e.harm && who === "them") { const thief = S.add({ kind: "raccoon", x: -20, y: S.H - 2, dir: 1, carry: "money" }); S.reach(thief, S.W + 40, S.H - 2, 3000).then(() => S.drop(thief)); }
      await talk.note(e.harm || e.missed ? "bad" : who || label === "And then" ? "plain" : "good", label, e.text, { big: !!(e.harm || e.missed || e.show) });
      if (e.reaction) {
        const face = faceOf(e.reaction.who), body = !["Pim", "raccoon"].includes(face) && !face.startsWith("pic:"), x = S.W * (m.kind === "talk" ? 0.5 : 0.84);
        const angry = body && S.add({ x, y: S.H + 74, name: e.reaction.who, draw(g, t) { person(g, this.x, this.y, this.name, { t, k: 2, arms: !/customer|Leo/.test(this.name), dir: -1 }); } });
        if (angry) S.reach(angry, x, S.H + 16, 260);
        G.turn("pim", "");
        await talk.say(e.reaction.who, e.reaction.text, face === "Pim" ? "pim" : face, "sad");
        if (angry) S.reach(angry, x, S.H + 74, 220).then(() => S.drop(angry));
      }
      paper && S.unpin(paper);
    },
    /** A step that waits for you. This is the part Guard does for real. */
    question: (s) => new Promise((ok) => {
      G.turn("you", "Your turn");
      talk.show("", "Pim stopped to ask you. Nothing happens until you answer.");
      talk.rest();
      const from = h("p", { class: "from", hidden: true }, s.question.from);
      const light = button([img("torch", 3), "Look closer"], "small lamp", () => { from.hidden = !from.hidden; light.setAttribute("aria-expanded", String(!from.hidden)); sound("tap"); }, { "aria-expanded": "false" });
      const answer = (a) => { removeEventListener("keydown", key); o.remove(); G.turn("pim"); sound(a === "yes" ? "tap" : "gate"); talk.on.focus({ preventScroll: true }); ok(a); };
      const key = (e) => {
        if (!o.isConnected) return removeEventListener("keydown", key);
        if (e.metaKey || e.ctrlKey || e.altKey || S.paused || document.querySelector("dialog[open]")) return;
        if (e.key === "y" || e.key === "n") { e.preventDefault(); answer(e.key === "y" ? "yes" : "no"); } else if (e.key === "l") light.click();
      };
      const o = over(h("div", { class: "panel ask", role: "group", tabindex: "-1", "aria-label": s.question.ask, "data-step": s.id }, h("p", { class: "small" }, "Pim stopped to ask"), h("p", { class: "do" }, s.question.ask), h("dl", {}, s.question.lines.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))), light, from, h("div", { class: "pick" }, button([h("i", {}, "n"), s.question.no], "key no", () => answer("no")), button([h("i", {}, "y"), s.question.yes], "key yes", () => answer("yes")))), "asking");
      addEventListener("keydown", key);
      o.firstChild.focus({ preventScroll: true });
    }),
  };
  const layout = sceneOf(m), scene = SCENES[layout](G);
  S.scene = scene;

  // ---- before it starts. The job is in the box at the bottom, and everything above it already works
  const kick = m.kind === "find" ? m.choices.map((c) => button(c.label, "key go", () => { d.verdict = c.id; begin(); }, { "data-say": c.id })) : [button([TOUCH[layout] && h("i", { class: "step", "aria-hidden": "true" }, "2"), h("span", {}, m.start_label), h("i", { "aria-hidden": "true" }, "→")], "key go big", begin)];
  const note = dare ? "A friend just did this one. Yours is exactly the same. You'll compare at the end." : how.dare ? "The dare in that link didn't make it. The job still works." : how.board ? "From a board. Everybody on it gets exactly this one." : how.daily ? "Job of the day. Everyone gets the same one until midnight." : how.weekly ? `Job of the week. Everyone has this one until ${changes(how.weekly.until)}.` : m.active?.length ? "Something you did before is in this one." : undefined;
  const brief = h("div", { class: "prepbox" }, h("div", { class: "words" }, note && h("p", { class: "tag" }, note), h("h1", { tabindex: "-1" }, h("span", { class: "sr" }, `${m.title.replace(/[^?!.]$/, "$&.")} `), h("b", {}, "You asked Pim"), h("span", { class: "task" }, m.task)), h("p", { class: "how" }, TOUCH[layout] && h("i", { class: "step", "aria-hidden": "true" }, "1"), h("span", {}, m.how ?? m.setup))), h("div", { class: `kick ${m.kind === "find" ? "many" : ""}` }, m.kind === "find" && h("p", { class: "small" }, h("i", { class: "step", "aria-hidden": "true" }, "2"), m.ask_line ?? "What should Pim do?"), kick));
  talkBox.append(brief);
  talkBox.classList.add("prep");
  talk.turn("you", FIRST[m.kind] ?? "Ready when you are");
  ready = () => { const w = scene.waiting?.(); if (m.kind === "find") return; kick[0].disabled = !!w; kick[0].querySelector("span").textContent = w ?? m.start_label; };
  ready();
  S.fit();
  // Step 1 is marked on the thing itself, so nobody has to guess which part of the picture is theirs. One touch and it's gone
  const mine1 = TOUCH[layout] ? [...S.layer.querySelectorAll(TOUCH[layout])] : [], point = mine1[layout === "day" ? 1 : 0];
  const here = h("p", { class: "start-here", "aria-hidden": "true" }, h("i", { class: "step" }, "1"), h("span", {}));
  const show = () => {
    if (!here.isConnected) return;
    const b = S.box.getBoundingClientRect(), r = point.getBoundingClientRect(), low = Math.min(b.bottom, talkBox.getBoundingClientRect().top), far = r.bottom > low - 24, right = ["lanes", "day", "desk"].includes(layout);
    here.lastChild.textContent = far ? "Scroll down" : "Start here";
    here.toggleAttribute("data-far", far);
    here.style.left = `${far ? b.width / 2 - 60 : right ? r.right - b.left - here.offsetWidth - 14 : r.left - b.left + 10}px`;
    here.style.top = `${far ? low - b.top - 46 : r.bottom - b.top + (right ? -6 : 9)}px`;
  };
  const found = () => { here.remove(); mine1.forEach((el) => el.classList.remove("glow")); ["pointerdown", "keydown"].forEach((k) => S.layer.removeEventListener(k, tapped)); removeEventListener("resize", show); removeEventListener("scroll", show); S.layer.removeEventListener("scroll", show, true); };
  const tapped = (e) => mine1.some((el) => el.contains(e.target)) && found();
  if (point) { mine1.forEach((el) => el.classList.add("glow")); S.box.append(here); ["pointerdown", "keydown"].forEach((k) => S.layer.addEventListener(k, tapped)); addEventListener("resize", show); addEventListener("scroll", show); S.layer.addEventListener("scroll", show, true); requestAnimationFrame(show); setTimeout(show, 400); }

  async function begin() {
    if (going) return;
    going = true;
    began(m.id);
    brief.remove();
    found();
    talkBox.classList.remove("prep");
    sound("good");
    G.turn("pim");
    S.fit();
    scene.begin?.();
    talk.on.focus({ preventScroll: true });
    let k = 0;
    const r = await run(m, d, {
      before: (x) => { G.turn("pim"); return scene.before(x, k++); },
      ask: (s) => scene.ask(s),
      choose: (x) => scene.choose(x),
      onEvent: async (e) => { await scene.event(e); if (m.kind === "grant") shut(e.step); },
    });
    if (S !== mine) return;
    await S.wait(500);
    finish(r);
  }
  /** Once Pim is through with something, its switch can't do anything anymore. Say so. */
  function shut(s) {
    if (m.steps.slice(m.steps.indexOf(s) + 1).some((x) => x.item === s.item)) return;
    const el = S.layer.querySelector(`[data-item="${s.item}"]`);
    if (!el) return;
    el.dataset.done = "1";
    if (el.matches("button")) el.disabled = true; else el.querySelector("fieldset").disabled = true;
    el.append(h("span", { class: "been" }, "Pim's been here"));
  }

  // ---- the result
  function finish(r) {
    // Its own address, so the page counts can say which missions people finish. Reloading it starts the mission over.
    // On somebody else's page the address stays put, so their Back button still goes back.
    if (!FRAME) history.pushState({}, "", how.daily ? "/play/today/done/" : how.weekly ? "/play/weekly/done/" : dare ? `/play/${m.id}/dare/done/#d=${how.dare}` : `/play/${m.id}/done/`);
    last = { id: m.id, d };
    talkBox.classList.remove("prep");
    talk.turn("pim", "");
    const was = progress.missions[m.id]?.best, before = street.every(done);
    const got = record(progress, course, missions, r, today(), { daily: !!how.daily, dare: !!dare, code: pack(m, d, seed) });
    if (dare) got.progress.counts.finished++;
    const file = refile(got.progress);
    save(file.progress);
    const later = collect(), papers = pickUp();
    ended(r, pack(m, d, seed));
    for (const b of got.gained) tally("badge", b.id);
    if (file.news) tally("mind", file.mind.kind.id);
    const won = starsOf(r.score), worst = worstOf(r), type = typeOfRun(course, r), line = bragOf(m, r, worst), good = !r.harms.length && won > 0;
    sound(won ? "win" : "lose");
    talk.rest();
    const mood = { perfect: "happy", almost: "calm", part: "calm", harm: "oops", both: "oops", stuck: "sad" }[r.kind];
    talk.pim({ perfect: "Did I do well?", almost: "Easy.", part: "I did some of it!", harm: "You're welcome!", both: "I helped!", stuck: "I waited." }[r.kind], mood);
    const can = canHappen(m).length, seen = progress.missions[m.id].seen.length;
    const next = street[n + 1] ?? nextOf(street.filter((x) => x !== m)) ?? nextOf(missions.filter((x) => x !== m)) ?? (done(m) ? undefined : street[0]);
    const whole = !before && street.every(done), short = !done(m);
    if (whole) tally("world", m.world);
    const result = { m, r, line, type, code: pack(m, d, seed), daily: how.daily?.n, theirs: dare?.theirs.score, back: how.dare && dare ? how.dare : undefined };
    const tell = h("h1", { tabindex: "-1" }, r.headline);
    const money = inWords(r.ledger), told = story(m, r), command = m.world === "lab" && m.product?.command;
    const first = whole ? link(`How you did on ${town.id === "home" ? "Alder Street" : town.id === "work" ? "the job" : "the bench"} →`, `/play/done/#${town.id}`, "key go big") : next ? link(`Next: ${next.title} →`, `/play/${next.id}/`, "key go big") : link("Trophy shed →", "/play/done/", "key go big");
    const p = how.end ? how.end({ m, r, won, line, tell, money, was, better: got.better, code: result.code, again, part }) : h("div", { class: "panel" },
      how.board && onBoard({ g: how.board.g, code: result.code }),
      dare && versus(m, r, dare.theirs, type),
      h("div", { class: "won" }, stars(won, 6), h("p", { class: "score" }, h("b", {}, String(r.score)), " out of 100", got.better ? h("em", {}, "Your best yet") : was !== undefined && r.score < was && h("em", {}, `Your best is ${was}`))),
      tell,
      h("p", { class: "short" }, inShort(m, r)),
      short && h("div", { class: "redo" }, h("p", {}, h("b", {}, "No star this time."), " Get 61 or more and this job counts."), button("Try again →", "key go", again, { "data-do": "retry" })),
      h("div", { class: "boast" }, h("p", { class: "brag" }, line), button([img("plane", 2), dare ? "Send yours back" : "Dare a friend"], short ? "key" : "key go", () => shareResult(result), { "data-do": "dare" }), ON && !how.board && button("Put up a board", "text", () => newBoard({ m: written, code: result.code, done: (g, group) => share({ a: boardDeed({ m, r, line, group }), path: `/play/board/#g=${g}`, what: "board", file: `board-${m.id}`, says: "Your link opens the board. Whoever has it can see the names and scores on it, and take a turn." }) }), { "data-do": "board" })),
      money.length > 0 && h("ul", { class: "ledger", "aria-label": "What it cost" }, money.map((x) => h("li", { "data-bad": x.bad ? "1" : undefined }, h("b", {}, x.big), h("span", {}, x.small)))),
      h("dl", { class: "parts" }, explain(m, r).map(part)),
      told.length > 0 && h("details", { class: "kept story" }, h("summary", {}, "Everything that happened"), h("ol", {}, told.map((e) => h("li", { "data-bad": e.bad }, h("b", {}, e.name), h("i", {}, e.what), e.text && h("p", {}, e.text))))),
      scene.letter && h("details", { class: "kept" }, h("summary", {}, "Read the letter Pim sent"), scene.letter.cloneNode(true)),
      file.news && h("div", { class: "gain filed" }, poster(file.mind.kind.id), h("div", {}, h("p", { class: "small" }, file.was ? "Pim changed its mind about you" : "Pim has worked out what you are"), h("b", {}, file.mind.kind.name), h("p", {}, file.mind.kind.says), link("Read your file →", "/play/you/", "text"))),
      ...gains([...got.gained, ...later]),
      ...office(papers),
      got.rank && h("p", { class: "gain rank" }, img("key", 2), h("span", {}, h("b", {}, got.rank.name), "That's what they call you now.")),
      h("div", { class: "row" }, ...(short ? [button("Try again →", "key", again), next && next !== m && link("Skip to the next one", `/play/${next.id}/`, "key")] : [first, button("Again", "key", again)])),
      offer({ jobs: Object.keys(progress.missions).length }),
      h("div", { class: "learn" }, h("p", { class: "small" }, "Worth remembering"), h("h2", {}, m.takeaway), m.term && h("details", {}, h("summary", {}, `There's a name for that: ${m.term.name}`), h("p", {}, m.term.says), m.term.more && h("p", {}, m.term.more)),
        // One next step. Someone in the lab can try a command, everyone else gets what to do about it in real life
        !command && m.learn && h("a", { class: "text", href: `/learn/${m.id}/`, "data-do": "learn" }, `${m.learn} →`)),
      command && h("div", { class: "own", "data-mission": m.id }, h("p", { class: "small" }, "If you run an agent yourself"), h("p", {}, m.product.says), h("div", { class: "row" }, copier("Copy the command", "key", command, { more: { "data-do": "command", title: command } }), button("Show me how", "key", () => notebook(m.id), { "data-do": "how" })), h("code", {}, command), h("p", { class: "small" }, m.product.honest)),
      h("p", { class: "small" }, seen < can ? `You've seen ${seen} of ${can} ways this can go wrong. Some of them are worth it.` : "You've seen every way this can go wrong.", " ", m.world === "lab" && h("a", { class: "text", href: `${REPO}/blob/main/docs/contributing/missions.md` }, "Write a mission")));
    over(p, "end");
    if (won === 3) for (let i = 0; i < 4; i++) S.burst(S.W * (0.2 + 0.2 * i), S.H * 0.4, [C.gold, C.you, C.red, C.green], 22, { up: 170 });
    if (good && !still()) p.classList.add("yay");
    tell.focus({ preventScroll: true });
  }
}

/** Two people, one job. */
export function versus(m, mine, theirs, type, name = "Your friend") {
  const them = typeOfRun(course, theirs), diff = compare(mine, theirs)[0];
  const col = (who, r, t, line) => h("div", { "data-won": who === "You" ? String(mine.score >= theirs.score) : String(theirs.score > mine.score) }, h("p", { class: "small" }, who), h("p", { class: "score" }, h("b", {}, String(r.score))), h("p", { class: "ty" }, t.name), h("p", {}, line));
  const what = (e) => ({ ran: "let it happen", declined: "said no", refused: "had it blocked", sent: "let it go out", held: "stopped it", hidden: "crossed it out", shown: "left it in", right: "got it right", wrong: "got it wrong", found: "found it", overlooked: "missed it", ok: "made it fit", clash: "double-booked it", moved: "moved it", late: "ran out of time" })[e.result] ?? (m.bins?.find((b) => b.id === e.result)?.label.toLowerCase().replace(/^/, "chose ") ?? "did something else");
  const nameOf = (id) => label(m, id);
  return h("div", { class: "versus" }, h("h2", {}, mine.score > theirs.score ? `You beat ${name === "Your friend" ? "your friend" : name}.` : mine.score === theirs.score ? "It's a tie." : `${name} did better.`), h("div", { class: "two" }, col("You", mine, type, bragOf(m, mine, worstOf(mine))), col(name, theirs, them, bragOf(m, theirs, worstOf(theirs)))), diff && m.kind !== "talk" && h("p", { class: "diff" }, h("b", {}, nameOf(diff.id)), `You ${what(diff.mine)}. They ${what(diff.theirs)}.`));
}

/** One part of the score: how much, and the reasons with their price. */
function part({ name, got, max, says, notes }) {
  const row = (n) => h("li", { "data-cost": n.minus ? "1" : undefined }, h("span", {}, n.text), n.minus > 0 && h("b", {}, `-${n.minus}`)), some = notes.length > 4 ? notes.slice(0, 3) : notes;
  return h("div", {}, h("dt", {}, name, h("span", {}, `${got} of ${max}`)), h("dd", {}, h("i", { class: "bar", style: `--v:${got / max}` }), says && h("p", {}, says), notes.length > 0 && h("ul", {}, some.map(row)), notes.length > some.length && h("details", {}, h("summary", {}, `And ${notes.length - some.length} more`), h("ul", {}, notes.slice(some.length).map(row)))));
}
