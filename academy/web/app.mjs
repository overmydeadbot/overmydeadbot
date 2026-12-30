// The browser game. This file only knows which address shows which screen. The engine keeps score.
//   shell.mjs    progress, the bar, the talking box, settings       town.mjs   the crossroads and the three maps
//   mission.mjs  one mission and its result                         scenes*    how each kind of mission looks
//   share.mjs    dares and cards                                    book.mjs   the notebook and the trophy shed
//   inspector.mjs  papers and certificates                     certificate.mjs, pdf.mjs, qr.mjs  what gets printed
//   api.mjs, account.mjs  the server, if this copy has one: on.mjs says so
//   invite.mjs   the card on the front page when somebody opens a friend's link
//   crew.mjs     people who played because of you, and boards for a group
//   posters.mjs, deeds.mjs  the pictures people share, and what goes in them
//   you.mjs      what kind of boss you are                          bosses.mjs the eight pictures of them
import { daily, dare } from "../engine/progress.mjs";
import { weekly } from "../engine/weekly.mjs";
import { arrive, ON } from "./api.mjs";
import { bench } from "./bench.mjs";
import { board, boardGame, reply } from "./crew.mjs";
import { inspector } from "./inspector.mjs";
import { boarded, dared, scored, typed } from "./invite.mjs";
import { trophies } from "./book.mjs";
import { mission } from "./mission.mjs";
import { course, missions } from "./missions.mjs";
import { night } from "./night.mjs";
import { progress, start, today } from "./shell.mjs";
import { crossroads, map } from "./town.mjs";
import { you } from "./you.mjs";

let landing = true;
function route() {
  arrive();
  const [, first, rest] = /^\/play\/(?:([a-z0-9-]+)\/?(.*))?$/.exec(location.pathname) ?? [];
  const at = new URLSearchParams(location.hash.slice(1)), code = /^[\w-]+$/.exec(at.get("d") ?? "")?.[0], m = missions.find((x) => x.id === first), w = course.worlds.find((x) => x.id === first);
  if (m && at.get("vs") && code && progress.gave.includes(at.get("vs"))) return reply(m, code, at.get("vs"));
  // A friend's link opens the front page first, with a card on it. Everything after that is a normal visit.
  const landed = landing, here = location.pathname + location.hash, beat = dare(location.hash);
  landing = false;
  const g = /^[A-HJ-NP-Z2-9]{8}$/.exec((at.get("g") ?? "").toUpperCase())?.[0];
  if (landed) {
    if (m && code && rest?.startsWith("dare") && !rest.includes("done")) return dared(m, code, here);
    if (ON && g && (m || first === "board") && !progress.boards.some((b) => b.g === g)) return boarded(`/play/board/#g=${g}`);
    if (beat !== undefined && (w || first === "night")) return scored(here, beat, w);
    const kind = first === "as" && course.minds.find((k) => k.id === rest?.replace(/\/$/, ""));
    if (kind) return typed(here, kind);
  }
  if (m && g && ON) return boardGame(m, g);
  if (first === "board") return board(g);
  if (m) return mission(m, rest?.startsWith("dare") && !(rest.includes("done") && !location.hash) ? { dare: code ?? "none" } : {});
  if (first === "today") { const day = daily(today(), missions); return mission(missions.find((x) => x.id === day.mission), { daily: day }); }
  if (first === "weekly") { const week = weekly(missions); return mission(missions.find((x) => x.id === week.mission), { weekly: week }); }
  if (w) return map(w);
  if (first === "done") return trophies();
  if (first === "night") return night();
  if (first === "workshop") return bench();
  if (first === "inspector") return inspector();
  if (first === "you") return you();
  if (first === "as") return you({ as: rest?.replace(/\/$/, ""), theirs: at.get("m") });
  crossroads();
}
start(route);
