// Showing somebody. Nothing leaves this computer until you press a button that says so.
import { inWords } from "../engine/ledger.mjs";
import { starsOf } from "../engine/progress.mjs";
import { dareSlug } from "../engine/share.mjs";
import { tell as tally } from "./api.mjs";
import { canMove, card, cardFile, moving, SIZES } from "./card.mjs";
import { count, progress, save, sheetOver, sound, today } from "./shell.mjs";
import { button, choice, copier, copy, h } from "./ui.mjs";

/** These open with the words and the link already in. You still have to post it yourself. `small` is only for phones. */
const PLACES = {
  LinkedIn: (t, u) => `https://www.linkedin.com/feed/?shareActive=true&text=${t}%20${u}`,
  X: (t, u) => `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
  WhatsApp: (t, u) => `https://wa.me/?text=${t}%20${u}`,
  Facebook: (_, u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`,
  Reddit: (t, u) => `https://www.reddit.com/submit?title=${t}&url=${u}`,
  Threads: (t, u) => `https://www.threads.net/intent/post?text=${t}%20${u}`,
  Bluesky: (t, u) => `https://bsky.app/intent/compose?text=${t}%20${u}`,
  Telegram: (t, u) => `https://t.me/share/url?url=${u}&text=${t}`,
  Mastodon: (t, u) => `https://share.joinmastodon.org/#text=${t}%20${u}`,
  Teams: (t, u) => `https://teams.microsoft.com/share?href=${u}&msgText=${t}`,
  Email: (t, u) => `mailto:?subject=${encodeURIComponent("Your turn")}&body=${t}%20${u}`,
  "Text message": (t, u) => `sms:?&body=${t}%20${u}`,
};
/** These have no way in from a web page, so it's the picture and the words, and then you paste. */
const PASTE = {
  Instagram: { size: "tall", says: "Start a story, pick the picture, and add a link sticker. Your link is copied." , only: "link" },
  TikTok: { size: "tall", says: "Start a photo post and pick the picture. The words are copied." },
  Snapchat: { size: "tall", says: "Pick the picture from your camera roll and attach the link. It's copied.", only: "link" },
  Discord: { says: "Paste it in a channel. Discord draws the picture from the link." },
  Slack: { says: "Paste it in a channel. Slack draws the picture from the link." },
};
const base = () => location.origin;
/** A link gets a number of its own, picked at random. It says which link was opened, not who sent it or who opened it. */
export const linkCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");

/** After one mission. The link starts the same mission, with the same things in it. */
export function shareResult({ m, r, line, type, code, daily }) {
  share({
    title: "Dare a friend", url: `${base()}/play/${m.id}/dare/${dareSlug(m, r, line)}/#d=${code}`, what: m.id,
    says: "They get the same job, with the same things in it. At the end they see what you did.",
    text: `${line} ${daily ? `Job of the day ${daily}: ` : ""}${r.score} out of 100. Same job, your turn:`,
    file: `${m.id}-${r.score}`,
    show: { title: m.title, line, score: r.score, type, facts: inWords(r.ledger), good: !r.harms.length && starsOf(r.score) > 0, picture: m.picture, tag: daily ? `Job of the day ${daily}` : undefined },
  });
}
/** After a whole town, or all of them. */
export function shareTown({ title, line, sum, path }) {
  share({
    title: "Dare someone", url: `${base()}${path}#beat=${sum.score}`, what: "score",
    says: "The link has your score in it, and nothing about you.",
    text: `I got ${sum.score} out of 100 running an AI assistant that does what it's told, by anyone. ${line} Beat that:`,
    file: `can-you-trust-your-agent-${sum.score}`,
    show: { title, line, score: sum.score, type: sum.type, facts: inWords(sum.ledger), good: sum.score >= 75 },
  });
}
/** Anything else worth showing: a night shift, a badge, the kind of boss you are. */
export const shareThing = (x) => share({ ...x, url: `${base()}${x.path}` });

function share({ title, url: plain, what, says, text, file, show, draw: own, sizes = ["wide", "post", "square", "tall"] }) {
  const r0 = linkCode(), url = `${plain}${plain.includes("#") ? "&" : "#"}r=${r0}`;
  // The first time this link is really used, it's kept in this browser, so the game can tell you when it gets opened
  let kept = false;
  tally("share_open", what);
  const used = (k) => { count(k); if (!kept) { kept = true; save({ ...progress, sent: [...progress.sent, { r: r0, what, day: today() }].slice(-60) }); dispatchEvent(new CustomEvent("sent", { detail: { r: r0, what } })); } };
  const pic = h("canvas", { class: "card", role: "img", "aria-label": `${show.line} ${show.score !== undefined ? `${show.score} out of 100. ` : ""}${show.type?.name ?? ""}` });
  const words = h("textarea", { rows: "3", id: "share-words", spellcheck: "true" }), told = h("p", { class: "told", role: "status", hidden: true });
  const tell = (t) => { told.hidden = false; told.textContent = t; };
  words.value = text;
  const phone = matchMedia("(max-width:760px)").matches, touch = matchMedia("(pointer:coarse)").matches;
  let format = phone && sizes.includes("tall") ? "tall" : sizes[0], ready;
  const r = { ...show, hat: progress.hat, who: progress.name || undefined }, paint = own ?? card;
  const draw = async () => { paint(pic, r, format); pic.dataset.format = format; const b = await cardFile(pic); ready = new File([b], `${file}-${format}.png`, { type: "image/png" }); };
  document.fonts?.load('40px "Jersey 20"').then(draw, draw);
  draw();
  const keep = (blob, name) => { const a = h("a", { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); count("cards"); };
  const copied = (ok) => { used("copies"); if (ok) tally("share_done", "copy"); sound("tap"); if (!ok) { field.focus(); field.select(); tell("Your browser won't let a page copy. The link is selected, so copy it from there."); } };
  const send = navigator.share && button("Send it", "key go big", async () => {
    const all = { title: "Can You Trust Your Agent?", text: words.value, url }, files = ready && navigator.canShare?.({ files: [ready] }) ? { files: [ready] } : {};
    try { await navigator.share({ ...all, ...files }); used("shares"); tally("share_done", "native"); tell("Sent."); } catch (e) { if (e.name !== "AbortError") tell("That didn't work here. Copy it instead."); }
  }, { "data-do": "native" });
  // The link itself, so there's always one that can be copied by hand
  const field = h("input", { type: "text", readonly: true, value: url, "aria-label": "The link", onfocus: () => field.select() });
  const link = h("div", { class: "link" }, field, copier("Copy link", "key", url, { done: copied, more: { "data-do": "link" } }));
  const places = h("ul", { class: "places" }, Object.keys(PLACES).filter((n) => touch || n !== "Text message").map((n) => h("li", {}, h("a", { target: "_blank", rel: "noopener noreferrer", "data-to": n, onclick: () => { used("shares"); tally("share_go", n); if (n === "Facebook") copy(words.value).then((ok) => ok && tell("Facebook only takes the link. Your words are copied, so paste them in.")); } }, n))));
  const paste = h("ul", { class: "places" }, Object.entries(PASTE).map(([n, p]) => h("li", {}, button(n, "", async () => {
    const ok = await copy(p.only ? url : `${words.value} ${url}`);
    if (p.size && sizes.includes(p.size)) { format = p.size; pick(format); await draw(); keep(ready, ready.name); }
    used("copies");
    tally("share_go", n);
    tell(`${p.size ? "The picture is saved. " : ""}${ok ? p.says : p.says.replace(/ (Your link|The words|It's) .*$/, " Copy the link from the box above.")}`);
  }, { "data-to": n }))));
  const aim = () => places.querySelectorAll("a").forEach((a) => (a.href = PLACES[a.dataset.to](encodeURIComponent(words.value), encodeURIComponent(url))));
  words.addEventListener("input", aim);
  aim();
  const move = canMove() && !own && button("Save it moving", "key", async () => { move.disabled = true; tell("Recording Pim. Four seconds."); try { const b = await moving(r, format); const name = `${file}-${format}.${b.type.includes("mp4") ? "mp4" : "webm"}`; keep(b, name); tell(`Saved as ${name}.`); } catch { tell("This browser can't record it. The picture works."); } move.disabled = false; }, { "data-do": "moving" });
  const picked = choice("format", "Size of the picture", sizes.map((id) => ({ id, label: SIZES[id].label })), format, (v) => { format = v; draw(); });
  const pick = (v) => { picked.querySelector(`input[value="${v}"]`).checked = true; };
  sheetOver("book share", title, title, h("div", { class: "leaf" },
    h("div", { class: "frame" }, pic, h("div", { class: "row" }, picked), h("div", { class: "row" }, button("Save the picture", "key", () => { if (ready) { keep(ready, ready.name); tally("share_done", "picture"); tell(`Saved as ${ready.name}.`); } }, { "data-do": "save" }), move)),
    h("div", { class: "how-to" },
      h("p", {}, says),
      h("label", { for: "share-words", class: "small" }, "Your words. Change them if you like."), words,
      h("div", { class: "row" }, send, copier("Copy words and link", `key ${send ? "" : "go big"}`, () => `${words.value} ${url}`, { done: copied, more: { "data-do": "copy" } })),
      link, told,
      h("p", { class: "small" }, "Opens with your words in it. You press post."), places,
      h("p", { class: "small" }, "Copies it for you, and you paste it."), paste)));
}
