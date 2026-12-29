// Showing somebody. Nothing leaves this computer until you press a button that says so.
import { inWords } from "../engine/ledger.mjs";
import { starsOf } from "../engine/progress.mjs";
import { dareSlug } from "../engine/share.mjs";
import { canMove, card, cardFile, moving, SIZES } from "./card.mjs";
import { count, progress, sheetOver, sound } from "./shell.mjs";
import { button, choice, copy, h } from "./ui.mjs";

/** Where a link can go. They open in a new tab, with the words filled in, and you still have to post it yourself. */
const PLACES = {
  X: (t, u) => `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
  WhatsApp: (t, u) => `https://wa.me/?text=${t}%20${u}`,
  Bluesky: (t, u) => `https://bsky.app/intent/compose?text=${t}%20${u}`,
  Threads: (t, u) => `https://www.threads.net/intent/post?text=${t}%20${u}`,
  LinkedIn: (t, u) => `https://www.linkedin.com/feed/?shareActive=true&text=${t}%20${u}`,
  Facebook: (_, u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`,
  Reddit: (t, u) => `https://www.reddit.com/submit?title=${t}&url=${u}`,
};
const base = () => location.origin;

/** After one mission. The link starts the same mission, with the same things in it. */
export function shareResult({ m, r, line, type, code, daily }) {
  const url = `${base()}/play/${m.id}/dare/${dareSlug(m, r, line)}/#d=${code}`;
  share({
    title: "Dare a friend", url,
    says: "They get the same job, with the same things in it. At the end they see what you did.",
    text: `${line} ${daily ? `Job of the day ${daily}: ` : ""}${r.score} out of 100. Same job, your turn:`,
    file: `${m.id}-${r.score}`,
    show: { title: m.title, line, score: r.score, type, facts: inWords(r.ledger), good: !r.harms.length && starsOf(r.score) > 0, picture: m.picture, tag: daily ? `Job of the day ${daily}` : undefined },
  });
}
/** After a whole town, or all of them. */
export function shareTown({ title, line, sum, path }) {
  share({
    title: "Dare someone", url: `${base()}${path}#beat=${sum.score}`,
    says: "The link has your score in it, and nothing about you.",
    text: `I got ${sum.score} out of 100 running an AI assistant that does what it's told, by anyone. ${line} Beat that:`,
    file: `can-you-trust-your-agent-${sum.score}`,
    show: { title, line, score: sum.score, type: sum.type, facts: inWords(sum.ledger), good: sum.score >= 75 },
  });
}

function share({ title, url, says, text, file, show }) {
  const pic = h("canvas", { class: "card", role: "img", "aria-label": `${show.line} ${show.score} out of 100. ${show.type.name}.` });
  const words = h("textarea", { rows: "3", id: "share-words", spellcheck: "true" }), told = h("p", { class: "small", role: "status" });
  words.value = text;
  let format = matchMedia("(max-width:760px)").matches ? "tall" : "wide", ready;
  const r = { ...show, hat: progress.hat, who: progress.name || undefined };
  const draw = async () => { card(pic, r, format); pic.dataset.format = format; const b = await cardFile(pic); ready = new File([b], `${file}-${format}.png`, { type: "image/png" }); };
  document.fonts?.load('40px "Jersey 20"').then(draw, draw);
  draw();
  const save = (blob, name) => { const a = h("a", { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); count("cards"); told.textContent = `Saved as ${name}.`; };
  const say = async (t, yes) => { told.textContent = (await copy(t)) ? yes : "Your browser wouldn't copy it. Select the words and copy them."; count("copies"); sound("tap"); };
  const phone = navigator.share && button("Share it", "key go big", async () => {
    const all = { title: "Can You Trust Your Agent?", text: words.value, url }, files = ready && navigator.canShare?.({ files: [ready] }) ? { files: [ready] } : {};
    try { await navigator.share({ ...all, ...files }); count("shares"); told.textContent = "Sent."; } catch (e) { if (e.name !== "AbortError") told.textContent = "That didn't work here. Copy it instead."; }
  }, { "data-do": "native" });
  const links = h("p", { class: "places" }, Object.keys(PLACES).map((n) => h("a", { target: "_blank", rel: "noopener noreferrer", "data-to": n, onclick: () => count("shares") }, n)));
  const aim = () => links.childNodes.forEach((a) => (a.href = PLACES[a.dataset.to](encodeURIComponent(words.value), encodeURIComponent(url))));
  words.addEventListener("input", aim);
  aim();
  const move = canMove() && button("Save it moving", "key", async () => { move.disabled = true; told.textContent = "Recording Pim. Four seconds."; try { const b = await moving(r, format); save(b, `${file}-${format}.${b.type.includes("mp4") ? "mp4" : "webm"}`); } catch { told.textContent = "This browser can't record it. The picture works."; } move.disabled = false; }, { "data-do": "moving" });
  sheetOver("book share", title, title, h("div", { class: "leaf" },
    h("div", { class: "frame" }, pic),
    h("div", { class: "how-to" },
      h("p", {}, says),
      h("label", { for: "share-words", class: "small" }, "Your words. Change them if you like."), words,
      h("div", { class: "row" }, phone, button("Copy words and link", `key ${phone ? "" : "go big"}`, () => say(`${words.value} ${url}`, "Copied. Paste it to somebody who thinks they'd do better."), { "data-do": "copy" }), button("Just the link", "key", () => say(url, "Copied."), { "data-do": "link" })),
      links,
      choice("format", "Size of the picture", Object.entries(SIZES).map(([id, s]) => ({ id, label: s.label })), format, (v) => { format = v; draw(); }),
      h("div", { class: "row" }, button("Save the picture", "key", () => ready && save(ready, ready.name), { "data-do": "save" }), move),
      told)));
}
