// Pim keeps a file on you. What kind of boss you are over many jobs, what gave you away, and what to try next.
import { starsOf } from "../engine/progress.mjs";
import { ENOUGH, mindOf, openMind, packMind, runsOf } from "../engine/mind.mjs";
import { boss, BH, BW } from "./bosses.mjs";
import { C, room } from "./art.mjs";
import { fit, frame as slab, SIZES, write } from "./card.mjs";
import { course, missions } from "./missions.mjs";
import { frame, home, link, progress, S, save, settingsButton, sound, soundButton, today, visit } from "./shell.mjs";
import { shareThing } from "./share.mjs";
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

/** The picture of you to send to somebody. */
export function bossCard(canvas, r, format = "wide") {
  const { w, h: H } = SIZES[format], c = canvas.getContext("2d"), wide = format === "wide", tall = format === "tall", pad = wide ? 40 : 64;
  if (canvas.width !== w || canvas.height !== H) { canvas.width = w; canvas.height = H; }
  c.fillStyle = "#F3D9A4"; c.fillRect(0, 0, w, H);
  for (let y = 24; y < H; y += 56) for (let x = 24 + ((y / 56) % 2 | 0) * 28; x < w; x += 56) { c.fillStyle = "#D9B271"; c.fillRect(x, y, 4, 4); }
  const art = document.createElement("canvas"); boss(art, r.kind.id); c.imageSmoothingEnabled = false;
  const pw = wide ? 540 : format === "post" ? 860 : w - pad * 2, ph = Math.round((pw * BH) / BW), px = wide ? w - pad - pw : (w - pw) / 2, py = wide ? 84 : tall ? 330 : format === "post" ? 128 : 128, use = format === "square" ? 560 : pw, uh = Math.round((use * BH) / BW), ux = format === "square" ? (w - use) / 2 : px;
  slab(c, ux, py, use, uh, C.ink, 8); c.drawImage(art, ux, py, use, uh);
  const tag = { size: wide ? 32 : 44, lines: ["Can You Trust Your Agent?"] }; c.font = `${tag.size}px "Jersey 20","Trebuchet MS",sans-serif`; const tw = c.measureText(tag.lines[0]).width + 28, ty = wide ? 30 : tall ? 170 : 40;
  c.fillStyle = C.ink; c.fillRect(pad - 6, ty - 4, tw, tag.size + 12); write(c, tag, pad + 8, ty, C.gold);
  const tx = pad, tz = wide ? w - pw - pad * 3 : w - pad * 2; let y = wide ? 104 : py + uh + (format === "square" ? 28 : 56);
  y = write(c, { size: wide ? 34 : 42, lines: [r.who ? `${r.who} is` : "Turns out I'm"] }, tx, y, "#5B5268") + 4;
  y = write(c, fit(c, r.kind.name.replace(/^The/, "the"), tz, wide ? 170 : 130, wide ? 84 : 104), tx, y) + (wide ? 14 : 18);
  y = write(c, fit(c, r.kind.says, tz, wide ? 130 : tall ? 170 : 104, wide ? 38 : 48, 26), tx, y, "#3B3348") + (wide ? 18 : 26);
  const floor = tall ? H - 230 : H - (wide ? 56 : 76), step = Math.min(tall ? 92 : 78, (floor - 20 - y) / r.bars.length);
  if (format === "tall" || format === "post") r.bars.forEach((b, i) => { const yy = y + i * step; write(c, { size: 38, lines: [b.name] }, tx, yy); slab(c, tx + tz * 0.52, yy + 6, tz * 0.48, 30, "#DDD4C4", 5); c.fillStyle = C.teal; c.fillRect(tx + tz * 0.52, yy + 6, tz * 0.48 * (b.value / 100), 30); });
  c.fillStyle = C.ink; const fh = wide ? 56 : tall ? 86 : 76, fy = tall ? H - 230 : H - fh; c.fillRect(0, fy, w, fh);
  write(c, { size: wide ? 36 : tall ? 54 : 46, lines: ["What would you be? overmydeadbot.com/play"] }, pad, fy + (wide ? 9 : 14), C.gold);
}
export function shareMind(mind) {
  const top = mind.why.map((x) => ({ name: course.traits.find((t) => t.id === x.trait).name, value: mind.traits[x.trait].value }));
  shareThing({
    title: "Show somebody", path: `/play/as/${mind.kind.id}/#m=${packMind(course, mind)}`, what: `as-${mind.kind.id}`,
    says: "The link says which kind you are and has the nine bars in it. No name, and nothing about what you typed or where you are.",
    text: `I let an AI assistant run my life for ${mind.jobs} jobs. Turns out I'm ${mind.kind.name.replace(/^The/, "the")}. ${mind.kind.says} What would you be?`,
    file: `i-am-${mind.kind.id}`, draw: (canvas, _, format) => bossCard(canvas, { kind: mind.kind, bars: top, who: progress.name || undefined }, format),
    sizes: ["wide", "post", "square", "tall"], show: { line: mind.kind.name, type: { name: mind.kind.says } },
  });
}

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
