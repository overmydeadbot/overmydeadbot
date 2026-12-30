// The course's side of a job that sits in a school or company system (SCORM 1.2). It has to be the first thing the page loads.
// The system gets two things: the best score, and how far you got (started, finished, or passed if it asks for a number).
// It isn't told what you chose, how long it took or anything else, and this page never asks it who you are.
import { how } from "./missions.mjs";

// The page has the school's own address, and the next student may use the same computer. So nothing gets saved in the browser
const kept = new Map();
Object.defineProperty(window, "localStorage", { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) } });

/** SCORM 1.2 says to look in the pages around this one, then in the one that opened it. */
function find() {
  for (const from of [window, window.opener]) {
    try { for (let w = from, n = 0; w && n < 12; w = w.parent, n++) { if (w.API?.LMSInitialize) return w.API; if (w === w.parent) break; } } catch { /* a page from another site: its things are none of our business */ }
  }
}
const api = find(), yes = (x) => String(x) === "true", num = (x) => (x === "" || x == null || !Number.isFinite(Number(x)) ? undefined : Number(x));
/** True if there's a course that answers. */
export const connected = !!api && yes(api.LMSInitialize(""));
const get = (k) => (connected ? String(api.LMSGetValue(k) ?? "") : ""), set = (k, v) => yes(api.LMSSetValue(k, String(v)));
let best = num(get("cmi.core.score.raw")), status = get("cmi.core.lesson_status"), open = connected;
if (connected && ["", "not attempted", "browsed"].includes(status)) set("cmi.core.lesson_status", (status = "incomplete"));

/** Tell the course. Gives back what happened, so the player can be told the truth: "saved", "kept" (it had a better one), "refused" or "alone". */
export function report(score) {
  if (!open) return { what: "alone" };
  const better = best === undefined || score > best, top = better ? score : best;
  const now = how.pass ? (top >= how.pass || status === "passed" ? "passed" : "failed") : status === "passed" ? "passed" : "completed";
  let ok = true;
  if (better) ok = [["min", 0], ["max", 100], ["raw", score]].map(([k, v]) => set(`cmi.core.score.${k}`, v)).at(-1);
  if (now !== status) ok = set("cmi.core.lesson_status", now) && ok;
  ok = yes(api.LMSCommit("")) && ok;
  if (!ok) return { what: "refused" };
  [best, status] = [top, now];
  return { what: better ? "saved" : "kept", best };
}
// Close the book once, when the page goes away. If the browser brings the page back, it starts over
addEventListener("pagehide", () => { if (open) { open = false; api.LMSFinish(""); } });
addEventListener("pageshow", (e) => { if (e.persisted && connected) location.reload(); });
