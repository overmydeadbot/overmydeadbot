// The game on somebody else's page: one job, the result, play it again or dare a friend. It's the same game, with less around it.
// It never looks at the page it's on. It doesn't read the address, the referrer or any message, and the only thing it says
// to that page is which height suits its width. That number is the same whatever the player does.
import { explain, inShort } from "../engine/explain.mjs";
import { dareSlug } from "../engine/share.mjs";
import { how, missions } from "./missions.mjs";
import { mission } from "./mission.mjs";
import { stars, start } from "./shell.mjs";
import { img } from "./stage.mjs";
import { button, copier, h } from "./ui.mjs";

const out = (label, href, cls) => h("a", { href, class: cls, target: "_blank", rel: "noopener noreferrer" }, label);

/** The result: the score, why, and what to do next. */
function end({ m, r, won, line, tell, money, was, better, code, again, part }) {
  // The same link the big game makes, so a friend gets the same job and sees both results
  const link = `${location.origin}/play/${m.id}/dare/${dareSlug(m, r, line)}/#d=${code}`;
  const field = h("input", { type: "text", readonly: true, value: link, "aria-label": "Your link", onfocus: () => field.select() }), told = h("p", { class: "small", role: "status" });
  const box = h("div", { class: "to-friend", id: "to-friend", hidden: true }, h("p", { class: "brag" }, line), h("p", {}, "Send a friend this link. They get exactly the same job, and at the end they see what you did."),
    h("div", { class: "link" }, field, copier("Copy the link", "key", link, { done: (ok) => { if (!ok) field.select(); told.textContent = ok ? "Your link is copied." : "This page won't let me copy. The link is selected, so copy it from there."; } })), told, out("See what they'll see", link, "text"));
  const dare = button([img("plane", 2), "Dare a friend"], "key", () => { box.hidden = !box.hidden; dare.setAttribute("aria-expanded", String(!box.hidden)); if (!box.hidden) field.focus(); }, { "aria-expanded": "false", "aria-controls": "to-friend", "data-do": "dare" });
  const other = () => { try { history.replaceState({}, "", `#${m.id}`); } catch { /* then it might be the same one again */ } location.reload(); };
  return h("div", { class: "panel" },
    h("div", { class: "won" }, stars(won, 6), h("p", { class: "score" }, h("b", {}, String(r.score)), " out of 100", better ? h("em", {}, "Your best yet") : was !== undefined && r.score < was && h("em", {}, `Your best is ${was}`))),
    tell,
    h("p", { class: "short" }, inShort(m, r)),
    h("div", { class: "row" }, button(won ? "Play again" : "Try again", "key go big", again, { "data-do": "again" }), dare, how.random && button("Another job", "key", other, { "data-do": "other" })),
    box,
    h("h2", { class: "why-head" }, "Where the points went"),
    h("dl", { class: "parts" }, explain(m, r).map(part)),
    money.length > 0 && h("ul", { class: "ledger", "aria-label": "What it cost" }, money.map((x) => h("li", { "data-bad": x.bad ? "1" : undefined }, h("b", {}, x.big), h("span", {}, x.small)))),
    h("div", { class: "learn" }, h("p", { class: "small" }, "Worth remembering"), h("h2", {}, m.takeaway)),
    h("p", { class: "small" }, "There are more jobs like this one, at home, at work and in the lab. ", out("Open the full game", "/play/", "text")));
}

start(() => mission(missions[0], { ...(how.daily ? { daily: how.daily } : how.weekly ? { weekly: how.weekly } : {}), end }));
if (how.again) document.querySelector("h1")?.focus({ preventScroll: true });

// The page around it may use this to set the height, or not. Nothing in it is about the player
let last;
const size = () => { const height = innerWidth > 760 ? 660 : innerWidth < 420 ? 760 : 720; if (parent !== window && height !== last) parent.postMessage({ type: "overmydeadbot:height", height: (last = height) }, "*"); };
addEventListener("resize", size);
size();
