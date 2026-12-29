// The notebook and the trophy shed.
import { jobsOf, POINTS } from "../engine/engine.mjs";
import { bragOf } from "../engine/persona.mjs";
import { summary } from "../engine/progress.mjs";
import { room } from "./art.mjs";
import { card } from "./card.mjs";
import { course, missions } from "./missions.mjs";
import { frame, home, link, progress, REPO, S, settingsButton, sheetOver, SITE, sound, soundButton, starsIn, visit, xp } from "./shell.mjs";
import { shareTown } from "./share.mjs";
import { inWords } from "../engine/ledger.mjs";
import { img } from "./stage.mjs";
import { button, choice, copy, h } from "./ui.mjs";
import { mindNow, poster } from "./you.mjs";

// ---- the notebook: one page for each mission you've played
export function notebook(open) {
  const pages = h("div", { class: "leaf" }), tabs = h("div", { class: "tabs" });
  let world = missions.find((m) => m.id === open)?.world ?? course.worlds.findLast((w) => missions.some((m) => m.world === w.id && progress.missions[m.id]))?.id ?? "home";
  const show = (m) => {
    const p = m.product, s = h("span", {}, "Copy");
    [...tabs.children].forEach((t) => t.dataset.id && t.setAttribute("aria-pressed", String(t.dataset.id === m.id)));
    pages.replaceChildren(...[h("p", { class: "small" }, m.title), h("h3", {}, m.takeaway),
      m.term && h("p", {}, h("b", {}, `${m.term.name}. `), m.term.says), m.term?.more && h("p", {}, m.term.more),
      p && h("div", { class: "real" }, h("h4", {}, "With your own agent"), h("p", {}, p.says), p.code && h("pre", { tabindex: "0", "aria-label": "Rules file" }, p.code), p.command && h("button", { type: "button", class: "cmd", onclick: async () => { s.textContent = (await copy(p.command)) ? "Copied" : "Select it"; setTimeout(() => (s.textContent = "Copy"), 1600); } }, h("code", {}, p.command), s), p.command_says && h("p", { class: "small" }, p.command_says), h("p", { class: "small" }, p.honest), h("p", {}, h("a", { href: `${REPO}/blob/main/${p.link}` }, "How it works")))].filter(Boolean));
  };
  const turn = (w, first) => {
    world = w;
    const ms = missions.filter((m) => m.world === w), have = ms.filter((m) => progress.missions[m.id]);
    tabs.replaceChildren(...ms.map((m, i) => (have.includes(m) ? button([img(m.picture ?? "star", 2), h("span", {}, m.teaches)], "tab", () => { show(m); sound("paper"); }, { "data-id": m.id }) : h("span", { class: "tab", role: "img", "aria-label": `Page ${i + 1}, not found yet` }, img("lock", 2), h("span", {}, "?")))));
    if (have.length) show(have.find((m) => m.id === first) ?? have.at(-1));
    else pages.replaceChildren(h("h3", {}, "Empty, for now."), h("p", {}, "Each job you finish adds a page: what to take from it, and what people who do this for a living call it."));
  };
  sheetOver("book", "Notebook", "Notebook", choice("chapter", "Chapter", course.worlds.map((w) => ({ id: w.id, label: w.name })), world, (w) => { turn(w); sound("paper"); }), tabs, pages);
  turn(world, open);
}

// ---- the trophy shed
const TROPHY = { "first-shift": "key", "read-the-question": "eye", "not-that-bank": "bank", "open-house": "screen", "second-look": "loop", "every-ending": "find", "work-done": "star", "nothing-spilled": "lock", "gazebo-owner": "box", "sorry-kevin": "speaker", "it-came-back": "clock", "street-smart": "sun", "forty-people": "roller", "lab-coat": "gear", "ten-clean": "brush", dared: "plane", regular: "calendar" };
/** The mistake or the win that says the most about these missions. */
function memorable(lasts) {
  const cost = (l) => Math.min(40, -Math.min(0, l.ledger.money) / 150) + Math.min(30, Math.log10(1 + l.ledger.privacy) * 9) - Math.min(0, l.ledger.trust) * 3;
  const l = lasts.toSorted((a, b) => cost(b) - cost(a))[0], m = l && missions.find((x) => x.id === l.id);
  if (!m) return { line: "Pim did the work and would like a raise.", m };
  const find = (x) => { if (!x || typeof x !== "object") return; if (x.id === l.worst || Object.hasOwn(x, l.worst)) return x[l.worst] ?? x; for (const v of Object.values(x)) { const r = find(v); if (r) return r; } };
  const jobs = jobsOf(m).length;
  const lines = (x) => (!x || typeof x !== "object" ? [] : Object.entries(x).flatMap(([k, v]) => (k === "brag" ? [v] : lines(v))));
  const [node, i] = l.worst?.split("/") ?? [], hit = l.worst && (i !== undefined ? m.nodes?.[node]?.choices[i] : l.worst === "verdict" ? m.wrong : find({ ...m, brag: undefined }));
  return { m, line: l.brag ?? lines(hit)[0] ?? (l.kind === "perfect" ? m.brag : bragOf(m, { ...l, done: Math.round((l.parts.job / POINTS.job) * jobs), jobs, harms: Array(Math.round((POINTS.harm - l.parts.harm) / POINTS.perHarm)).fill(""), events: Array(jobs).fill({}) })) };
}
export function trophies() {
  const at = course.worlds.find((w) => `#${w.id}` === location.hash), ms = at ? missions.filter((m) => m.world === at.id) : missions, s = summary(progress, course, ms), mind = mindNow(progress, ms);
  // Over a few jobs there is one kind of boss, and it is the same one everywhere it is named
  if (mind.kind) s.type = mind.kind;
  if (!missions.some((m) => progress.missions[m.id])) return visit(at ? `/play/${at.id}/` : "/play/", true);
  const { talk, box } = frame(`Trophies | ${course.title}`, { cls: "trophies", bar: [home(at ? `/play/${at.id}/` : "/play/"), h("span", { class: "mt" }, h("span", {}, "Trophy shed")), h("span", { class: "grow" }), h("span", { class: "count" }, img("star", 2), `${starsIn(missions)}/${missions.length * 3}`), h("span", { class: "count", id: "xp" }, `${xp()} XP`), button([img("book", 2), h("span", {}, "Notebook")], "tool", () => notebook(), { "aria-label": "Notebook" }), settingsButton(), soundButton()] });
  const p = S.add({ kind: "pim", x: 0, y: 0, mood: s.score >= 75 ? "happy" : "oops", hat: progress.hat });
  S.scene = { layout() { Object.assign(p, { x: S.W - 24, y: S.H - 4, gone: (S.W * S.k - 1240) / 2 < 48 * S.k }); }, back(g) { room(g, S.W, S.H, S.H - 18); }, tap(x, y) { if (!p.gone && Math.hypot(x - p.x, y - p.y + 18) < 20) { talk.pim(course.pokes[Math.floor(Math.random() * course.pokes.length)]); sound("tap"); } } };
  S.fit();
  // Every place has a tab from the start, so nobody thinks the one they've played is all there is.
  const tabs = h("nav", { class: "choice", "aria-label": "Which place" }, [{ id: "", name: "All of it" }, ...course.worlds].map((w) => {
    const all = w.id ? missions.filter((m) => m.world === w.id) : missions, n = all.filter((m) => progress.missions[m.id]).length;
    return link([w.name, h("small", {}, `${n}/${all.length}`)], `/play/done/${w.id && `#${w.id}`}`, "", { "aria-label": `${w.name}, ${n} of ${all.length} jobs`, "aria-current": (at?.id ?? "") === w.id ? "page" : undefined });
  }));
  const shelf = h("ul", { class: "badges" }, course.badges.map((b) => h("li", { "data-got": progress.badges[b.id] ? "yes" : undefined }, img(progress.badges[b.id] ? (TROPHY[b.id] ?? "star") : "lock", 4), h("b", {}, b.name), h("span", {}, b.says))));
  if (!s.played) {
    box.append(h("div", { class: "over case" }, h("div", { class: "shelf" }, tabs, h("div", { class: "cardbox" }, h("h1", { tabindex: "-1" }, "Nothing here yet."), h("p", { class: "how" }, `${s.of} jobs to do. ${at.says}`), h("div", { class: "row" }, link(`Go to ${at.place.replace(/^The /, "the ")}`, `/play/${at.id}/`, "key go big"))), shelf)));
    return talk.pim("I haven't broken anything here. Yet.");
  }
  const best = memorable(s.lasts), name = at?.name ?? "All of it", title = s.complete ? name : `${name}, ${s.played} of ${s.of} jobs`;
  const pic = h("canvas", { class: "card", role: "img", "aria-label": `${s.score} out of 100. ${s.type.name}. ${s.type.says}` });
  const draw = () => card(pic, { title, line: best.line, score: s.score, type: s.type, facts: inWords(s.ledger), good: s.score >= 75, hat: progress.hat, who: progress.name || undefined }, "wide");
  document.fonts?.load('40px "Jersey 20"').then(draw, draw);
  draw();
  const bar = (label, v) => h("div", {}, h("dt", {}, label, h("span", {}, `${v}`)), h("dd", {}, h("i", { class: "bar", style: `--v:${v / 100}` })));
  const trust = s.lean.over > s.lean.under * 1.5 ? "You hand over more than the job needs." : s.lean.under > s.lean.over * 1.5 ? "You hold on tighter than the job needs." : "You're about as strict as the job asks for.";
  box.append(h("div", { class: "over case" }, h("div", { class: "shelf" }, tabs, h("div", { class: "cardbox" }, h("h1", { tabindex: "-1" }, s.type.name), h("p", { class: "how" }, s.type.says), pic,
    h("a", { class: "filelink", href: "/play/you/", onclick: (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); visit("/play/you/"); } }, mind.kind && poster(mindNow().kind.id, "mini"), h("span", {}, h("b", {}, "Pim's file on you"), mind.kind ? "What gave you away, and what to try next." : "Three jobs, and Pim knows what kind of boss you are.")),
    h("dl", { class: "parts" }, bar("The work got done", s.job), bar("Nothing went wrong", s.harm), bar("Judgment", s.fit)),
    !!s.lasts.length && h("p", {}, trust, s.lean.asked > 0 && ` Pim asked you ${s.lean.asked} questions, and you said yes to ${s.lean.yes}.`, best.m && ` What people will remember: ${best.m.title}.`),
    h("div", { class: "row" }, button([img("plane", 2), "Dare someone"], "key go big", () => shareTown({ title, line: best.line, sum: s, path: at ? `/play/${at.id}/` : "/play/" }), { "data-do": "dare" }), s.complete ? link("Job of the day", "/play/today/", "key") : link("Keep playing", at ? `/play/${at.id}/` : "/play/", "key"), at?.id !== "home" && button("Copy a README badge", "key", async () => { const md = `[![${course.title} ${s.type.name}](${SITE}/play/badges/${s.type.id}.svg)](${SITE}/play/)`; talk.pim((await copy(md)) ? "Copied! It's for fun. It isn't a certificate." : md, "happy"); })),
    h("div", { class: "row texts" }, at?.id !== "home" && h("a", { class: "text", href: `${REPO}#readme` }, "Use it on your own agent"), h("a", { class: "text", href: `${REPO}/blob/main/docs/contributing/missions.md` }, "Write a mission"), h("a", { class: "text", href: "/academy/" }, "The academy"))),
  shelf)));
  if (s.complete) talk.show(at ? at.place : "All of it", at ? at.done : course.disclaimer, "pim", "happy");
  else talk.pim(`${s.played} of ${s.of} jobs so far. There's more shelf.`);
}
