// The browser game. This file only knows which address shows which screen. The engine keeps score.
//   shell.mjs    progress, the bar, the talking box, settings       town.mjs   the crossroads and the three maps
//   mission.mjs  one mission and its result                         scenes*    how each kind of mission looks
//   share.mjs    dares and cards                                    book.mjs   the notebook and the trophy shed
import { daily } from "../engine/progress.mjs";
import { bench } from "./bench.mjs";
import { trophies } from "./book.mjs";
import { mission } from "./mission.mjs";
import { course, missions } from "./missions.mjs";
import { night } from "./night.mjs";
import { start, today } from "./shell.mjs";
import { crossroads, map } from "./town.mjs";

function route() {
  const [, first, rest] = /^\/play\/(?:([a-z0-9-]+)\/?(.*))?$/.exec(location.pathname) ?? [];
  const m = missions.find((x) => x.id === first), w = course.worlds.find((x) => x.id === first);
  if (m) return mission(m, rest?.startsWith("dare") && !(rest.includes("done") && !location.hash) ? { dare: /^#d=([\w-]+)$/.exec(location.hash)?.[1] ?? "none" } : {});
  if (first === "today") { const day = daily(today(), missions); return mission(missions.find((x) => x.id === day.mission), { daily: day }); }
  if (w) return map(w);
  if (first === "done") return trophies();
  if (first === "night") return night();
  if (first === "workshop") return bench();
  crossroads();
}
start(route);
