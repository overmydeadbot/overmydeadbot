// One job inside a course: play it, see how it went, and the course gets the score. scorm.mjs puts this in a zip.
// It's the same game as in embed.mjs. There's no link to dare a friend with, because the page belongs to the school.
import { report } from "./scorm-api.mjs";
import { explain, inShort } from "../engine/explain.mjs";
import { how, missions } from "./missions.mjs";
import { mission } from "./mission.mjs";
import { stars, start } from "./shell.mjs";
import { button, h } from "./ui.mjs";

function end({ m, r, won, tell, money, again, part }) {
  const { what, best } = report(r.score), short = how.pass && !(Math.max(r.score, best ?? 0) >= how.pass);
  const told = {
    saved: short ? `Your course has your score, ${r.score}. It asks for ${how.pass}, so have another go.` : `Your course has your score, ${r.score}, and knows you finished. You can close this now${r.score < 100 ? ", or try for more" : ""}.`,
    kept: short ? `Your best is still ${best}, and your course asks for ${how.pass}. Have another go.` : `Your course keeps your best one, which is still ${best}. You can close this now.`,
    refused: `Your course didn't take the score. Tell whoever gave you this that you got ${r.score}.`,
    alone: "There's no course around this page, so this score isn't saved anywhere.",
  }[what];
  return h("div", { class: "panel", "data-told": what },
    h("div", { class: "won" }, stars(won, 6), h("p", { class: "score" }, h("b", {}, String(r.score)), " out of 100")),
    tell,
    h("p", { class: "short" }, inShort(m, r)),
    h("p", { class: "to-friend", role: "status" }, told),
    h("div", { class: "row" }, button(won && !short ? "Play again" : "Try again", "key go big", again, { "data-do": "again" })),
    h("h2", { class: "why-head" }, "Where the points went"),
    h("dl", { class: "parts" }, explain(m, r).map(part)),
    money.length > 0 && h("ul", { class: "ledger", "aria-label": "What it cost" }, money.map((x) => h("li", { "data-bad": x.bad ? "1" : undefined }, h("b", {}, x.big), h("span", {}, x.small)))),
    h("div", { class: "learn" }, h("p", { class: "small" }, "Worth remembering"), h("h2", {}, m.takeaway), m.term && h("details", {}, h("summary", {}, `There's a name for that: ${m.term.name}`), h("p", {}, m.term.says), m.term.more && h("p", {}, m.term.more))));
}

start(() => mission(missions[0], { end }));
