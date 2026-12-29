// The share window. First it says something nice about what you did, because you did it. Then the picture, then where it's going.
// Nothing leaves this computer until you press a button that says so, and it never says a post went out: from here, nobody can see that.
import { admire, captions, TONES, trim } from "../engine/captions.mjs";
import { OUTLETS, PLAIN, room } from "../engine/outlets.mjs";
import { cleanName } from "../engine/progress.mjs";
import { dareSlug } from "../engine/share.mjs";
import { canShort, mint, tell as tally } from "./api.mjs";
import { canMove, cardFile, moving, SIZES } from "./card.mjs";
import { crewOffer } from "./crew.mjs";
import { bossDeed, missionDeed, townDeed } from "./deeds.mjs";
import { emblemSvg, fonts, poster, STYLES } from "./posters.mjs";
import { count, progress, save, sheetOver, sound, today } from "./shell.mjs";
import { button, choice, copier, copy, h } from "./ui.mjs";

const pickFrom = (letters, n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => letters[x % 32]).join("");
/** A link gets a number of its own, picked at random. It says which link was opened, not who sent it or who opened it. */
export const linkCode = () => pickFrom("abcdefghijkmnpqrstuvwxyz23456789", 10);
/** The number in a short link. No I, O, 0 or 1, because people read them out loud. */
export const shortCode = () => pickFrom("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 8);

/** After one mission. The link starts the same mission, with the same things in it. */
export const shareResult = ({ m, r, line, code, daily, theirs, back }) => share({ a: missionDeed({ m, r, line, daily, theirs }), gave: code, path: `/play/${m.id}/dare/${dareSlug(m, r, line)}/#d=${code}${back ? `&vs=${back}` : ""}`, what: m.id, file: `${m.id}-${r.score}`, says: back ? "Whoever sent you theirs sees the two of you side by side. Anybody else gets the same job to do." : "Your link opens the game with your result on a card, and a button that plays the same job. At the end they see what you did." });
/** After a whole town, or all of them. */
export const shareTown = ({ title, line, sum, path, world }) => share({ a: townDeed({ title, line, sum, world }), path: `${path}#beat=${sum.score}`, what: "score", file: `can-you-trust-your-ai-agent-${sum.score}`, says: "Your link has your score in it, and nothing about you." });
/** The kind of boss you are. */
export const shareBoss = (mind, path) => share({ a: bossDeed(mind), path, what: `as-${mind.kind.id}`, file: `i-am-${mind.kind.id}`, says: "Your link says which kind you are and has the nine bars in it. No name, and nothing about what you typed." });

// Which look goes with which kind of thing, and which words go with which look. Until you pick for yourself
const LOOK = { certificate: "clean", town: "clean", medal: "plain", community: "plain", boss: "portrait", match: "board", night: "board" };
const VOICE = { clean: "professional", scene: "funny", board: "competitive", portrait: "proud", plain: "proud" };
const ANY = { id: "Your phone", size: "post", type: "png", linky: true };
let lastPlace;

/** `a` is what you did (deeds.mjs), `path` is where the link goes, `extra` is one more button, like printing. */
export function share({ a, path, what, file, says, extra, gave }) {
  const said = admire(a), touch = matchMedia("(pointer:coarse)").matches, native = touch && !!navigator.share;
  const outs = [...(native ? [ANY] : []), ...OUTLETS], codes = {};
  let o = outs.find((x) => x.id === lastPlace) ?? outs[0], style = LOOK[a.kind] ?? (a.good === false ? "scene" : "plain"), tone = "proud", own = false, picked = false, size = o.size, ready, turn = 0;
  tally("share_open", what);

  // ---- the link. One for each place it goes, so the numbers can say which places people come from
  const link = () => (codes[o.id] ??= canShort() ? { r: shortCode(), short: true } : { r: linkCode() });
  const long = (r) => `${location.origin}${path}${path.includes("#") ? "&" : "#"}r=${r}`;
  const url = () => { const l = link(); return l.short ? `${location.origin}/c/${l.r}` : long(l.r); };
  const whole = () => { const t = words.value.trim(); return o.only ? url() : o.linky ? `${t} ${url()}` : o.id === "Reddit" ? t.replace(/\s*[^.?!]*:$/, "") || t : /:$/.test(t) ? `${t} overmydeadbot.com/play` : t; };
  /** The first time a link is really used, it's kept in this browser, so the game can tell you when it gets opened. */
  const used = async (k) => {
    count(k);
    const l = link(), at = o;
    if (l.used) return;
    l.used = true;
    if (gave) save({ ...progress, gave: [...progress.gave.filter((c) => c !== gave), gave].slice(-20) });
    const ask_ = crewOffer(); if (ask_) told.after(ask_);
    save({ ...progress, sent: [...progress.sent, { r: l.r, what, day: today() }].slice(-60) });
    const ok = await mint({ r: l.r, what, style, place: at.id, ...(l.short ? { to: path } : {}) });
    if (l.short && !ok) { l.short = false; l.used = false; aim(); tell("I couldn't make the short link, so there's a longer one in the box below. Copy that one instead."); }
  };

  // ---- the picture
  const pic = h("canvas", { class: "card", role: "img" }), stage = h("div", { class: "shown" }), told = h("p", { class: "told", role: "status", hidden: true });
  const tell = (t) => { told.hidden = false; told.textContent = t; };
  const type = () => (o.type === "jpg" ? "image/jpeg" : "image/png");
  const redraw = async () => {
    const mine = ++turn; ready = undefined;
    poster(pic, a, { style, format: size }); pic.dataset.format = size; pic.setAttribute("aria-label", `The picture: ${a.head}${a.number ? `, ${a.number} ${a.under}` : ""}. ${STYLES.find((s) => s.id === style).name}.`);
    const b = await cardFile(pic, type());
    if (mine === turn) ready = new File([b], `${file}-${style}.${o.type}`, { type: type() });
  };
  const file_ = async () => { while (!ready) await new Promise((r) => setTimeout(r, 20)); return ready; };
  const keep = (blob, name) => { const l = h("a", { href: URL.createObjectURL(blob), download: name }); l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 8000); count("cards"); };
  const looks = h("fieldset", { class: "looks" }, h("legend", { class: "sr" }, "Look"), STYLES.map((s) => h("label", {}, h("input", { type: "radio", name: "look", value: s.id, checked: s.id === style, onchange: () => { style = s.id; if (!picked && !own) { tone = a.good === false && style === "scene" ? "humble" : VOICE[style]; say(); } sound("tap"); redraw(); } }), h("canvas", { width: 132, height: 132, "aria-hidden": "true", "data-look": s.id }), h("span", {}, s.name))));
  const thumbs = () => { const big = document.createElement("canvas"); for (const s of STYLES) { poster(big, a, { style: s.id, format: "square" }); const g = looks.querySelector(`[data-look=${s.id}]`).getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(big, 0, 0, 132, 132); } };
  // Picture on its own, or a drawing of a post with it in
  let inPost = false;
  const view = h("button", { type: "button", class: "text", "aria-pressed": "false", "data-do": "view", onclick: () => { inPost = !inPost; view.setAttribute("aria-pressed", String(inPost)); view.textContent = inPost ? "Just the picture" : "See it in a post"; mock(); } }, "See it in a post");
  const mock = () => {
    stage.dataset.post = inPost ? (size === "tall" ? "story" : "feed") : "";
    if (!inPost) return stage.replaceChildren(pic);
    const who = a.who ?? "You", face = h("i", { "aria-hidden": "true" }, who[0]);
    stage.replaceChildren(h("div", { class: "mock" }, h("p", { class: "by" }, face, h("b", {}, who), h("small", {}, "now")), size !== "tall" && h("p", { class: "said" }, whole()), pic, h("p", { class: "acts", "aria-hidden": "true" }, "♡", "↩", "↗")), h("p", { class: "small" }, `A drawing, so you can see the size. ${o === ANY ? "The app" : o.id} may crop it or change the look.`));
  };

  // ---- the words
  const words = h("textarea", { rows: "4", id: "share-words", spellcheck: "true", "aria-label": "Your words", oninput: () => { own = true; left(); aim(); } }), room_ = h("small", { class: "room" });
  const fits = () => room(o, url());
  const say = () => { words.value = trim(captions(a)[tone], fits()); const t = tones.querySelector(`[value=${tone}]`); if (t) t.checked = true; left(); aim(); };
  const left = () => { const n = [...words.value].length, max = fits(); room_.textContent = max === Infinity ? "" : `${n} of ${max}`; room_.dataset.over = n > max ? "1" : ""; };
  const tones = choice("tone", "How it sounds", TONES.map((t) => ({ id: t.id, label: t.name })), tone, (v) => { tone = v; picked = true; own = false; say(); if (inPost) mock(); });

  // ---- where it's going
  const list = h("ol", { class: "steps" }), field = h("input", { type: "text", readonly: true, "aria-label": "The link", onfocus: () => field.select() });
  const step = (id, label, says) => { const li = h("li", { "data-step": id }, h("div", {}, ...[label].flat()), h("p", { class: "small" }, says)); li.done = (t) => { li.dataset.done = "1"; if (t) li.lastChild.textContent = t; }; return li; };
  const aim = () => { field.value = url(); list.querySelectorAll("a[data-go]").forEach((l) => (l.href = o.words(words.value.trim(), url()))); };
  const steps = () => {
    const out = [];
    const saved = async () => { const f = await file_(); keep(f, f.name); tally("share_done", "picture"); one.done(`Saving ${f.name}. It goes where your downloads go.`); };
    const pasted = async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": type() === "image/png" && ready ? ready : cardFile(pic) })]); tally("share_done", "copy-picture"); one.done("The picture is copied. Paste it where you're writing."); } catch { tell("This browser won't copy a picture. Save it instead."); } };
    const canCopy = "ClipboardItem" in window && navigator.clipboard?.write;
    const one = step("picture", [button("Save the picture", "key", saved, { "data-do": "save" }), canCopy && !touch && button("Copy it", "key", pasted, { "data-do": "copy-picture" })].filter(Boolean), `${SIZES[size].label}, ${SIZES[size].w} by ${SIZES[size].h}. That's the size ${o === ANY ? "most apps take" : `${o.id} likes`}.`);
    out.push(one);
    if (o.words && o.id !== "Email") {
      const go = step("open", h("a", { class: "key go", target: "_blank", rel: "noopener noreferrer", "data-go": "1", "data-to": o.id, onclick: () => { used("shares"); tally("share_go", o.id); go.done("Opened. Whether you post it is up to you, and I can't see it from here."); } }, `Open ${o.id}`), o.last);
      out.push(go);
    } else {
      const two = step("words", copier(o.only ? "Copy the link" : "Copy the words", "key", whole, { done: (ok) => { used("copies"); if (ok) { tally("share_done", "copy"); two.done(o.only ? "Your link is copied." : o.linky ? "The words are copied, with your link at the end." : "The words are copied."); } else { field.select(); tell("Your browser won't let a page copy. The words and the link are right here, so copy them by hand."); } sound("tap"); }, more: { "data-do": "copy" } }), o.only ? "It goes on the sticker." : o.linky ? "With your link at the end." : "Without a link, because it can't be pressed there.");
      out.push(two);
      if (o.open) { const go = step("open", h("a", { class: "key", href: o.open, target: "_blank", rel: "noopener noreferrer", "data-to": o.id, onclick: () => { used("shares"); tally("share_go", o.id); go.done(`Opened. ${o.last}`); } }, `Open ${o.id.replace(" story", "")}`), o.last); out.push(go); }
      else if (o.last) out.push(step("last", h("b", {}, `On ${o.id}`), o.last));
    }
    list.replaceChildren(...out);
    aim();
  };
  const sendIt = native && button("Share it", "key go big", async () => {
    // The picture has to be ready before the press, or the phone won't open its list
    const files = ready && navigator.canShare?.({ files: [ready] }) ? { files: [ready] } : {}, text = whole();
    navigator.clipboard?.writeText(text).catch(() => {});
    tally("share_native", what);
    try { await navigator.share({ text, ...files }); used("shares"); tally("share_done", "native"); tell(`Handed to the app you picked.${files.files ? " Some apps keep only the picture, so your words are copied too." : ""}`); } catch (e) { if (e.name !== "AbortError") tell("That didn't work here. Save the picture and copy the words instead."); }
  }, { "data-do": "native" });
  const place = (x) => { o = x; lastPlace = x.id; size = x.size; const s = sizes.querySelector(`[value=${size}]`); if (s) s.checked = true; if (sendIt) sendIt.hidden = x !== ANY; steps(); own ? (left(), aim()) : say(); mock(); redraw(); tally("share_place", x.id === ANY.id ? "phone" : x.id); };
  const chips = h("fieldset", { class: "places" }, h("legend", { class: "small" }, "Where's it going?"), outs.map((x) => h("label", {}, h("input", { type: "radio", name: "place", value: x.id, checked: x === o, onchange: () => { sound("tap"); place(x); } }), h("span", {}, x.id))));
  const sizes = choice("size", "Size", Object.entries(SIZES).map(([id, s]) => ({ id, label: s.label })), size, (v) => { size = v; steps(); mock(); redraw(); });

  // ---- the drawer with everything else in it
  const move = canMove() && button("Save it moving", "key", async () => { move.disabled = true; tell("Recording. Four seconds."); try { const b = await moving((c, t) => poster(c, a, { style, format: size, t })), name = `${file}-${style}.${b.type.includes("mp4") ? "mp4" : "webm"}`; keep(b, name); tally("share_done", "moving"); tell(`Saving ${name}.${b.type.includes("mp4") ? "" : " This browser makes WebM, and some apps don't take that. Safari and Chrome make MP4."}`); } catch { tell("This browser can't record it. The picture works."); } move.disabled = false; }, { "data-do": "moving" });
  const svg = emblemSvg(a, a.title ?? a.head), badge = svg && button("Save the badge", "key", () => { keep(new Blob([svg], { type: "image/svg+xml" }), `${file}.svg`); tally("share_done", "badge"); tell("An SVG. It stays sharp at any size, and it works in a README."); }, { "data-do": "badge" });
  const name = h("input", { type: "text", maxlength: "16", value: a.who ?? "", id: "share-who", autocomplete: "off", spellcheck: "false", oninput: () => { a.who = cleanName(name.value).trim() || undefined; redraw(); mock(); } });
  const more = h("details", { class: "drawer" }, h("summary", {}, "Size, name, moving picture"), h("div", {}, sizes, h("label", { class: "field", for: "share-who" }, h("b", {}, "Name on the picture"), name, h("small", {}, "Leave it empty for no name. It's never in the link.")), h("div", { class: "row" }, move, badge, extra), h("p", { class: "small" }, "Or send only the words:"), h("p", { class: "row texts" }, PLAIN.filter((p) => touch || !p.touch).map((p) => h("a", { class: "text", href: "#", "data-to": p.id, target: "_blank", rel: "noopener noreferrer", onclick: (e) => { e.currentTarget.href = p.words(words.value.trim(), url()); used("shares"); tally("share_go", p.id); } }, p.id)))));

  const d = sheetOver("book share", "Show somebody", said.head, h("div", { class: "leaf" },
    h("div", { class: "frame" }, stage, looks, view),
    h("div", { class: "how-to" }, h("p", { class: "nice" }, said.says), chips, h("div", { class: "say" }, tones, words, room_), sendIt, list, told,
      h("div", { class: "link" }, field, copier("Copy link", "key", url, { done: (ok) => { used("copies"); if (ok) tally("share_done", "link"); else { field.focus(); field.select(); tell("Your browser won't let a page copy. The link is selected, so copy it from there."); } sound("tap"); }, more: { "data-do": "link" } })), h("p", { class: "small" }, says), more)));
  words.addEventListener("change", () => inPost && mock());
  place(o);
  thumbs();
  fonts().then(() => { redraw(); thumbs(); });
  return d;
}
