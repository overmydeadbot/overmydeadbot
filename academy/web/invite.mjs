// Somebody opened a friend's link. They get the front page, not the middle of a job they know nothing about:
// what the friend did, what this is, and a button that plays the same thing.
import { bragOf } from "../engine/persona.mjs";
import { worstOf } from "../engine/progress.mjs";
import { open } from "../engine/share.mjs";
import { pim, rect } from "./art.mjs";
import { course, missions } from "./missions.mjs";
import { progress, sheetOver, visit } from "./shell.mjs";
import { crossroads } from "./town.mjs";
import { button, h } from "./ui.mjs";

const NEW = "It's a free game about running an AI assistant. The assistant is called Pim, and it does what it's told, by anyone. You're in charge. No account.";

/** `path` is where the button goes. `what` says it in words: { line, score, about, go, note, more: [label, path] } */
export function invite(path, what) {
  const { talk, main } = crossroads(), known = Object.keys(progress.missions).length > 0;
  let going = false;
  const play = (to = path) => { going = true; history.replaceState({}, "", "/play/"); visit(to); };
  const face = h("canvas", { width: 40, height: 56, class: "model", style: "--s:3", "aria-hidden": "true" }), g = face.getContext("2d"); rect(g, "#BFE3DC", 0, 0, 40, 56); rect(g, "#A5D3C9", 0, 50, 40, 6); pim(g, 20, 52, { mood: what.mood ?? "happy" });
  const d = sheetOver("book account-book invite", "From a friend", what.title ?? "A friend sent you this", h("div", { class: "leaf" },
    h("div", { class: "crowd" }, face, h("div", {}, h("p", { class: "said-it" }, what.line), what.score !== undefined && h("p", { class: "score" }, h("b", {}, String(what.score)), ` ${what.of ?? "out of 100"}`), h("p", { class: "how" }, what.about))),
    !known && h("p", { class: "what-is" }, NEW),
    h("div", { class: "row" }, button(what.go, "key go big", () => play(), { "data-do": "invite" }), what.more && button(what.more[0], "key", () => play(what.more[1])), button("Look around first", "text", () => d.close()))));
  d.addEventListener("close", () => going || history.replaceState({}, "", "/play/"));
  // Closing the card doesn't lose it: the big button at the bottom still goes to the friend's job
  main(what.go, path); talk.pim("I kept your friend's note.", "happy");
  d.querySelector('[data-do="invite"]').focus();
}

/** The dare in a link: a job, and what the friend got. */
export async function dared(m, code, path) {
  const got = await open(m, code), it = got && bragOf(got.mission, got.theirs, worstOf(got.theirs));
  return invite(path, got ? { line: it, score: got.theirs.score, about: `Their score on ${m.title.replace(/[^?!.]$/, "$&.")} You get exactly the same job.`, go: "Play the same job", mood: got.theirs.score >= 80 ? "happy" : "oops" } : { line: m.title, about: "The dare in that link didn't make it. The job still works.", go: "Play it", mood: "oops" });
}
export const scored = (path, n, where) => invite(path, { line: where ? `${n} out of 100 in ${where.name}.` : `${n} right on the night shift.`, about: where ? where.says : "Pim asks for things, faster and faster. Three mistakes and it's over.", go: "Take your turn", mood: "happy" });
export const boarded = (path) => invite(path, { title: "You're invited", line: "There's a board with your friends on it.", about: "One job with an AI assistant, exactly the same for everybody. Then you see who did what.", go: "See the board" });
export const typed = (path, kind) => { const next = missions.find((x) => !progress.missions[x.id]) ?? missions[0]; return invite(`/play/${next.id}/`, { line: `Your friend is ${kind.name}.`, about: "There are eight kinds of boss. Do three jobs and Pim says which one you are.", go: "Find out yours", more: ["See their file", path] }); };
