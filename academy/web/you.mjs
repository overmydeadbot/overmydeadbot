// Pim keeps a file on you. What kind of boss you are over many jobs, what gave you away, and what to try next.
import { starsOf } from "../engine/progress.mjs";
import { ENOUGH, mindOf, openMind, packMind, runsOf } from "../engine/mind.mjs";
import { boss, BH, BW } from "./bosses.mjs";
import { C, room } from "./art.mjs";
import { course, missions } from "./missions.mjs";
import { frame, home, link, progress, S, save, settingsButton, sound, soundButton, today, visit } from "./shell.mjs";
import { shareBoss } from "./share.mjs";
import { img } from "./stage.mjs";
import { button, h } from "./ui.mjs";

export const mindNow = (p = progress, ms = missions) => mindOf(course, runsOf(p, ms));
export const poster = (id, cls = "poster") => { const c = h("canvas", { class: cls, "aria-hidden": "true" }); boss(c, id); return c; };

/** After a job: put the file right. Says so when Pim changed its mind about you. */
export function refile(p) {
  const mind = mindNow(p), was = p.minds.at(-1), before = was && openMind(course, was.code)?.kind;
  if (!mind.kind) return { progress: p };
  const now = { day: today(), code: packMind(course, mind), jobs: mind.jobs }, same = before?.id === mind.kind.id;
  return { progress: { ...p, minds: [...(same ? p.minds.slice(0, -1) : p.minds), now].slice(-12) }, mind, was: before, news: !same };
}

export const shareMind = (mind) => shareBoss(mind, `/play/as/${mind.kind.id}/#m=${packMind(course, mind)}`);

const the = (k) => k.name.replace(/^The /, "");
/** One bar with the ends named, and a second marker when there's somebody or something to compare with. */
function gauge(t, now, other, whose) {
  const none = now.value === null;
  return h("div", { class: "gauge", "data-none": none ? "1" : undefined }, h("dt", {}, t.name, h("small", {}, t.about)), h("dd", {}, h("span", { class: "rail", role: "img", "aria-label": `${none ? "Nothing to go on yet" : `${now.value} of 100`}${other?.value != null ? `. ${whose}: ${other.value}` : ""}` }, !none && h("i", { class: "at", style: `--v:${now.value}%` }), other?.value != null && h("i", { class: "was", style: `--v:${other.value}%` })), h("p", {}, none ? "Nothing to go on yet." : t[now.value >= 62 ? "high" : now.value <= 38 ? "low" : "middle"])));
}

/** `theirs` is somebody's profile from a link, and `as` the kind that link was about. */
export function you({ theirs, as } = {}) {
  const mind = mindNow(), pal = theirs && openMind(course, theirs), kind = as && course.minds.find((k) => k.id === as), them = pal ?? (kind && { kind });
  const { box, talk } = frame(`${mind.kind ? mind.kind.name : "Pim's file on you"} | ${course.title}`, { cls: "trophies you", bar: [home("/play/", "Crossroads"), h("span", { class: "mt" }, h("span", {}, "Pim's file on you")), h("span", { class: "grow" }), link([img("star", 2), h("span", {}, "Trophies")], "/play/done/", "tool", { "aria-label": "Trophies" }), settingsButton(), soundButton()] });
  S.scene = { back(g) { room(g, S.W, S.H, S.H - 18); } };
  S.fit();
  talk.rest();
  const put = (...kids) => { const o = h("div", { class: "over case" }, ...kids); box.append(o); return o; };
  const next = missions.find((m) => !progress.missions[m.id]);
  const friend = them && h("div", { class: "dossier theirs" }, h("p", { class: "tabname" }, "Somebody else's file"), poster(them.kind.id), h("h2", {}, them.kind.name), h("p", { class: "how" }, them.kind.says));

  if (!mind.kind) {
    const left = mind.more;
    put(h("div", { class: "files" }, friend, h("div", { class: "dossier" }, h("p", { class: "tabname" }, "Your file"),
      h("div", { class: "blank", "aria-hidden": "true" }, "?"),
      h("h1", { tabindex: "-1" }, mind.jobs ? "Pim is still writing." : "Pim hasn't met you yet."),
      h("p", { class: "how" }, `${mind.jobs ? `${left} more ${left === 1 ? "job" : "jobs"}` : `Do ${ENOUGH} jobs`}, and Pim will know what kind of boss you are. It goes by what you do. There are no questions to fill in.`),
      h("div", { class: "row" }, link(next ? `Next: ${next.title} →` : "Job of the day →", next ? `/play/${next.id}/` : "/play/today/", "key go big")))));
    return talk.pim(them ? `That's somebody else. I'd like to know what you are.` : "I'm taking notes. They're mostly about you.", "ask");
  }

  const old = progress.minds.slice(0, -1).map((x) => ({ ...x, ...openMind(course, x.code) })).filter((x) => x.kind).reverse();
  let versus = pal, whose = "Them";
  const bars = h("dl", { class: "gauges" });
  const paint = () => bars.replaceChildren(...course.traits.map((t) => gauge(t, mind.traits[t.id], versus?.traits[t.id], whose)));
  paint();
  const suggest = mind.kind.next.map((id) => missions.find((m) => m.id === id)).filter(Boolean), pick = suggest.find((m) => !progress.missions[m.id]) ?? suggest.find((m) => starsOf(progress.missions[m.id].best) < 3) ?? next ?? suggest[0];
  const fresh = button("Start a new file", "key", () => { if (!fresh.dataset.sure) { fresh.dataset.sure = "1"; fresh.textContent = "Forget what I did? Press again"; return; } save({ ...progress, fresh: progress.n }); visit("/play/you/"); }, { "data-do": "fresh" });
  put(h("div", { class: "files" }, friend, h("div", { class: "dossier" },
    h("p", { class: "tabname" }, `Your file, after ${mind.jobs} jobs`),
    h("div", { class: "who" }, poster(mind.kind.id), h("div", {}, h("h1", { tabindex: "-1" }, mind.kind.name), h("p", { class: "how" }, mind.kind.says), mind.next && h("p", { class: "small" }, `With a bit of the ${the(mind.next)} in there.`), h("div", { class: "row" }, button([img("plane", 2), "Show somebody"], "key go big", () => shareMind(mind), { "data-do": "dare" }))) ),
    h("section", {}, h("h2", {}, "What gave you away"), h("ul", { class: "clues" }, mind.why.map((w) => h("li", {}, img(missions.find((m) => m.id === w.mission).picture ?? "star", 3), h("div", {}, h("b", {}, w.says), h("p", {}, "You can see it in ", link(w.title, `/play/${w.mission}/`, "text"))))))),
    h("div", { class: "pair" }, h("section", {}, h("h2", {}, "Good at"), h("ul", { class: "plain" }, mind.kind.good.map((x) => h("li", {}, img("star", 2), x)))), h("section", {}, h("h2", {}, "Watch out for"), h("ul", { class: "plain" }, mind.kind.watch.map((x) => h("li", {}, img("eye", 2), x))))),
    h("section", { class: "try" }, h("h2", {}, "Try this"), h("p", {}, mind.kind.advice), h("div", { class: "row" }, link(`${pick.title} →`, `/play/${pick.id}/`, "key go"))),
    h("section", {}, h("h2", {}, "Nine things Pim wrote down"), pal && h("p", { class: "small" }, "Yours is the block. The line is the other person."), bars),
    old.length > 0 && h("section", {}, h("h2", {}, "Who you were before"), h("ul", { class: "before" }, old.map((x) => { const b = button([poster(x.kind.id, "mini"), h("span", {}, h("b", {}, the(x.kind)), `${new Date(`${x.day}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${x.jobs} jobs`)], "past", () => { const on = b.getAttribute("aria-pressed") !== "true"; box.querySelectorAll(".past").forEach((p) => p.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", String(on)); versus = on ? x : pal; whose = on ? "Before" : "Them"; paint(); sound("paper"); if (on) bars.scrollIntoView({ block: "nearest" }); }, { "aria-pressed": "false" }); return h("li", {}, b); })), h("p", { class: "small" }, "Press one to see it next to who you are now.")),
    h("div", { class: "row" }, fresh, h("p", { class: "small fine" }, "A new file only counts what you do from now on. You keep your scores and your trophies.")),
    h("p", { class: "small fine" }, "Pim works this out from what you did in the game. It's for fun. It isn't a psychological test, and it doesn't say what you're like with a real one."))));
  talk.pim(them ? (them.kind.id === mind.kind.id ? "Two of you! I'm going to need a bigger house." : `You're ${mind.kind.name.replace(/^The/, "the")}. They're ${them.kind.name.replace(/^The/, "the")}. I'd work for either.`) : "I wrote it myself. Is it nice? I tried to make it nice.", "happy");
}
