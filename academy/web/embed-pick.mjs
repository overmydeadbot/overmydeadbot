// Which job this frame is for. The page says one name in <html data-embed>, the date or chance does the rest.
import { daily } from "../engine/progress.mjs";
import { ROTA, weekly } from "../engine/weekly.mjs";
import { list } from "./list.mjs";

const root = document.documentElement, name = root.dataset.embed;
if (new URLSearchParams(location.search).get("look") === "light") root.dataset.look = "light";
/** Gives back { id } and how it's played: the same seed for everybody, or none. */
export function pick() {
  if (name === "today") { const d = daily(new Date().toLocaleDateString("en-CA"), list); return { id: d.mission, daily: d }; }
  if (name === "random") { const was = location.hash.slice(1), some = ROTA.filter((id) => id !== was); return { id: some[Math.floor(Math.random() * some.length)], random: true, again: !!was }; }
  const place = ["home", "work", "lab"].includes(name) ? name : undefined;
  if (place || name === "weekly") { const w = weekly(list, { place }); return { id: w.mission, weekly: w }; }
  return { id: name };
}
