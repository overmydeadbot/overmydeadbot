// The browser game. This file only knows which address shows which screen. The engine keeps score.
//   shell.mjs    progress, the bar, the talking box, settings       town.mjs   the crossroads and the three maps
//   mission.mjs  one mission and its result                         scenes*    how each kind of mission looks
//   share.mjs    dares and cards                                    book.mjs   the notebook and the trophy shed
//   inspector.mjs  papers and certificates                     certificate.mjs, pdf.mjs, qr.mjs  what gets printed
//   api.mjs, account.mjs  the server, if this copy has one: on.mjs says so
//   you.mjs      what kind of boss you are                          bosses.mjs the eight pictures of them
import { daily } from "../engine/progress.mjs";
import { arrive } from "./api.mjs";
import { bench } from "./bench.mjs";
import { inspector } from "./inspector.mjs";
import { trophies } from "./book.mjs";
import { mission } from "./mission.mjs";
import { course, missions } from "./missions.mjs";
import { night } from "./night.mjs";
import { start, today } from "./shell.mjs";
import { crossroads, map } from "./town.mjs";
import { you } from "./you.mjs";

function route() {
  arrive();
  const [, first, rest] = /^\/play\/(?:([a-z0-9-]+)\/?(.*))?$/.exec(location.pathname) ?? [];
  const at = new URLSearchParams(location.hash.slice(1)), code = /^[\w-]+$/.exec(at.get("d") ?? "")?.[0], m = missions.find((x) => x.id === first), w = course.worlds.find((x) => x.id === first);
  if (m) return mission(m, rest?.startsWith("dare") && !(rest.includes("done") && !location.hash) ? { dare: code ?? "none" } : {});
  if (first === "today") { const day = daily(today(), missions); return mission(missions.find((x) => x.id === day.mission), { daily: day }); }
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
