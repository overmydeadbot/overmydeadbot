// What you did, in the shape the words and the pictures are made from. One function for each thing worth showing.
// Every number in here comes from the result itself. Nobody can type one in.
import { worldOf } from "../engine/places.mjs";
import { starsOf } from "../engine/progress.mjs";
import { COLOR } from "../engine/club.mjs";
import { openMind } from "../engine/mind.mjs";
import { C } from "./art.mjs";
import { saysOf } from "./certificate.mjs";
import { course } from "./missions.mjs";
import { progress, SITE } from "./shell.mjs";

const bare = (s) => String(s).replace(/[.?!]+$/, "");
/** You, as far as this browser knows: the name you typed, the hat, and the kind of boss Pim thinks you are. */
const me = () => { const m = progress.minds.at(-1); return { who: progress.name || undefined, hat: progress.hat, mind: m && openMind(course, m.code)?.kind }; };
const full = (a) => ({ ...me(), ...a });

export function missionDeed({ m, r, line, daily, theirs }) {
  const good = !r.harms.length && starsOf(r.score) > 0, stars = starsOf(r.score), t = bare(m.title), won = theirs !== undefined && r.score > theirs;
  return full({
    kind: theirs === undefined ? "mission" : "match", result: r.kind, title: m.title, line, lesson: m.takeaway, score: r.score, theirs, daily, good,
    head: daily ? `Job of the day ${daily}: ${t}` : t, number: String(r.score), under: "out of 100", say: m.takeaway, quip: line, picture: m.picture, stars,
    boast: theirs === undefined ? (r.score === 100 ? "Not one mistake" : t) : won ? "I won this one" : r.score === theirs ? "Dead even" : "They got me", color: good ? (stars === 3 ? C.gold : "#8FD98A") : "#FF9C8F",
  });
}
export function townDeed({ title, line, sum, world }) {
  const place = world ? world.name : "all three places";
  return full({ kind: "town", title, line, score: sum.score, jobs: sum.played, complete: sum.complete, place, type: sum.type.name, good: sum.score >= 75, head: sum.complete ? `Every job in ${place}` : `${sum.played} ${sum.played === 1 ? "job" : "jobs"} so far`, number: String(sum.score), under: "out of 100", say: sum.type.says, quip: line, picture: { home: "sun", work: "tag", lab: "gear" }[world?.id] ?? "map", stars: starsOf(sum.score), boast: sum.complete ? "Every single job" : "Beat this", color: worldOf(world?.id).color });
}
export function certDeed(cert, checkedAt) {
  const s = saysOf(course, cert, SITE), p = s.paper, where = course.worlds.find((w) => w.id === p.world)?.name, graduate = p.id === "graduate", master = p.id === "master";
  return full({
    kind: "certificate", title: s.title, place: where, cert: { ...cert, paper: p, done: s.done, graduate, master, raw: cert, site: SITE }, head: s.done ? `I finished ${where}` : graduate ? "I graduated" : "I passed", short: s.title,
    say: `${s.title}. ${s.done ? `All ${cert.jobs} jobs.` : graduate ? `${cert.jobs} jobs and three papers.` : `${cert.right} of ${cert.of} in front of the inspector, after ${cert.jobs} jobs.`}`, quip: s.done ? `I did all ${cert.jobs} jobs. The AI is fine. It's a shed.` : graduate ? "I passed the inspector. Three times. For a shed." : `I passed the inspector: ${cert.right} of ${cert.of}. The shed was very nervous for me.`,
    boast: graduate ? "Class of one" : s.done ? "Every single job" : cert.right === cert.of ? `${cert.right} of ${cert.of}. No notes.` : `${cert.right} of ${cert.of}. Your turn.`, got: s.title, color: p.color, checked: cert.checked ? checkedAt ?? s.note.split("Check it at ")[1] : undefined,
  });
}
export function medalDeed(b) {
  const color = course.shelves.find((s) => s.id === b.group).color;
  return full({ kind: "medal", medal: b, head: b.name, say: b.me, quip: b.me, boast: "I have this. You don't, yet.", got: b.name, color, title: b.name });
}
export const bossDeed = (mind) => full({ kind: "boss", boss: mind.kind, jobs: mind.jobs, title: mind.kind.name, head: mind.kind.name.replace(/^The /, "The "), say: mind.kind.me, quip: mind.kind.me, short: mind.kind.me, boast: "What kind of boss are you?", got: mind.kind.name, color: "#F7C95C" });
export const nightDeed = (n) => full({ kind: "night", n, title: "Night shift", head: "On the night shift", number: String(n), under: n === 1 ? "right answer" : "right answers", say: "It asks faster and faster, and you have to keep reading.", quip: n >= 12 ? "My AI asked for things all night. I read every one." : "My AI asked for things all night. I read most of them.", boast: "Beat my night shift", picture: "moon", good: n >= 12, color: "#8C6FCB" });
export const benchDeed = (end, n, of) => full({ kind: "workshop", title: end.title, n, jobs: of, head: bare(end.title), say: end.shows, quip: `I built an AI from spare parts. ${end.title}`, short: end.shows, boast: `${n} of ${of} endings found`, got: `${n} of ${of} found`, picture: "gear", good: end.ok, color: "#E8B26B" });
/** People who really played because of you. The number comes from the server, and only counts finished jobs. */
export const crewDeed = (s, n) => full({ kind: "community", badge: { ...s, color: COLOR }, title: s.name, n, head: s.name, say: s.me, quip: s.me, short: `${n} ${n === 1 ? "person" : "people"} played because of me`, boast: "I brought friends", got: s.name, color: COLOR });
/** A board you started. */
export const boardDeed = ({ m, r, line, group }) => { const a = missionDeed({ m, r, line }); return { ...a, kind: "board", group, boast: "There's room on the board" }; };
