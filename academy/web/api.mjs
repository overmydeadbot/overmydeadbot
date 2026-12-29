// The way to the server, when there is one. The game is built without it unless you ask, and then nothing in here does anything.
// What it sends when it's on: that something happened, never who. See docs/privacy.md for the whole list.
import { earned } from "../engine/club.mjs";
import { LINK, merge, restore } from "../engine/progress.mjs";
import { missions } from "./missions.mjs";
import { ON } from "./on.mjs";
import { progress, save, today } from "./shell.mjs";

export { ON };
const box = (where, k, v) => { try { return v === undefined ? where.getItem(k) : where.setItem(k, v); } catch { return null; } };
export class Say extends Error {}
/** Ask the server something. Throws with words a person can read. */
export async function ask(method, path, body) {
  let r, b;
  try { r = await fetch(`/api/${path}`, { method, ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, ...TEST }) } : {}) }); b = await r.json(); } catch { throw new Say("I can't get through. Check your connection and try again."); }
  if (!r.ok) throw new Say(b.says ?? "Something broke on our side. Try again in a minute.");
  return b;
}
const TEST = navigator.webdriver ? { test: 1 } : {};

// ---- counting. Browsers that ask not to be tracked aren't counted at all, and neither is Sam's own.
const may = () => ON && progress.counting !== "no" && !navigator.globalPrivacyControl && navigator.doNotTrack !== "1" && !/(?:^|;\s*)omdb_me=1(?:;|$)/.test(document.cookie);
let bag = [], later;
const post = (path, body) => { const b = new Blob([JSON.stringify({ ...body, ...TEST })], { type: "application/json" }); if (!navigator.sendBeacon?.(`/api/${path}`, b)) fetch(`/api/${path}`, { method: "POST", body: b, keepalive: true }).catch(() => {}); };
const flush = () => { clearTimeout(later); later = undefined; while (bag.length) post("count", { e: bag.splice(0, 30) }); };
/** Something happened. Adds one to today's number for it. */
export function tell(name, key = "1", n) { if (!may()) return; bag.push(n === undefined ? [name, String(key)] : [name, String(key), n]); later ??= setTimeout(flush, 1500); }
/** Whether this browser has been here before. It only remembers that, and only says so, if you said yes. */
function remember() {
  if (!may() || progress.counting !== "yes") return;
  let c; try { c = JSON.parse(box(localStorage, "omdb.count")) ?? {}; } catch { c = {}; }
  const d = today(), at = (x) => Date.parse(`${x}T12:00:00Z`), week = weekOf(d);
  if (!c.first) { c.first = d; c.back = []; tell("new", progress.from ? "link" : "direct"); }
  if (c.day !== d) { c.day = d; tell("day"); }
  if (c.week !== week) { c.week = week; tell("week"); }
  if (c.month !== d.slice(0, 7)) { c.month = d.slice(0, 7); tell("month"); }
  const since = Math.round((at(d) - at(c.first)) / 864e5);
  for (const [n, to] of [[1, 1], [7, 13], [30, 44]]) if (since >= n && since <= to && !c.back.includes(n)) { c.back.push(n); if (n === 1 && progress.from) post("link/hit", { r: progress.from, step: "back" }); tell("back", `${weekOf(c.first)}|${n}`); }
  box(localStorage, "omdb.count", JSON.stringify(c));
}
export function weekOf(day) { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const y = d.getUTCFullYear(); return `${y}-W${String(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, "0")}`; }
export function setCounting(v) { save({ ...progress, counting: v }); if (v === "no") { bag = []; box(localStorage, "omdb.count", ""); } else remember(); }

// ---- links
/** Short links live on the server, so there are none without it, or for somebody who asked not to be counted. Then the link is long, and it works just the same. */
export const canShort = may;
/** Tell the server about a link that's really being used. Gives back whether it knows it now. */
export async function mint({ r, what, style, place, to }) {
  if (!may()) return false;
  try { await ask("POST", "link", { r, what, style, place, ...(to ? { to } : {}), ...(progress.club ? { club: progress.club.key } : {}), ...(progress.from && progress.counting === "yes" ? { from: progress.from } : {}) }); } catch { return false; }
  if (progress.counting === "yes" && progress.sent.length === 1) { tell("inviter", "first"); if (progress.from) tell("inviter", "passed-on"); }
  return true;
}
/** Somebody else's link: say that it was opened, that a job was started from it, that one got finished. Once each. */
let came;
function hit(step) {
  if (!came || came[step] || !may()) return;
  came[step] = 1;
  return post("link/hit", { r: came.r, step });
}
/** Starting and finishing a job from a link. Whoever sent it may be counting, so the server plays the job again before it believes it. */
async function hitJob(step, m, code) {
  if (!came || came[step] || !may()) return;
  came[step] = 1;
  try { const { t } = await ask("POST", "link/hit", { r: came.r, step, m, ...(step === "finish" ? { t: came.t, code } : {}) }); if (t) came.t = t; } catch { /* it's only a number */ }
}
let here;
export function arrive() {
  if (!ON) return;
  const r = new URLSearchParams(location.hash.slice(1)).get("r");
  if (LINK.test(r ?? "") && came?.r !== r && !progress.sent.some((s) => s.r === r)) { came = { r }; hit("open"); }
  if (!here) { here = true; tell("visit", came ? "link" : "play"); if (signedIn()) sync().catch(() => {}); }
  remember();
}
if (ON) {
  addEventListener("pagehide", () => { left(); flush(); });
  addEventListener("click", (e) => { const a = e.target.closest?.("a[href]"), h = a?.href ?? ""; if (e.target.closest?.('[data-do="command"],.cmd .key')) tell("command", e.target.closest("[data-mission]")?.dataset.mission ?? "notebook"); if (/^https:\/\/github\.com\/overmydeadbot\//.test(h)) tell("out", /\/(docs|blob)\//.test(h) || h.includes("#readme") ? "docs" : "github"); else if (/^https:\/\/(www\.)?npmjs\.com\//.test(h)) tell("out", "npm"); else if (a?.pathname === "/academy/" && a.origin === location.origin) tell("out", "academy"); }, true);
}
/** What happened to the links you gave out, if it's more than last time. */
export async function news() {
  if (may() && progress.club) { const had = earned(progress.club); await club(); const got = earned(progress.club).filter((s) => !had.includes(s)); if (got.length) return `Somebody played because of you! You get this: ${got.at(-1).name}. It's in the trophy shed.`; }
  if (!may() || !progress.sent.length) return;
  const { links } = await ask("GET", `links?r=${progress.sent.map((s) => s.r).join(",")}`), all = Object.values(links), opens = all.reduce((n, l) => n + l.opens, 0), starts = all.reduce((n, l) => n + l.starts, 0);
  if (opens + starts <= Number(box(localStorage, "omdb.links") ?? 0)) return;
  box(localStorage, "omdb.links", String(opens + starts));
  return starts ? `${starts === 1 ? "Somebody" : `${starts} people`} started a job from your link. I told them you sent me.` : `Your link got opened ${opens === 1 ? "once" : `${opens} times`}. I waved.`;
}

// ---- people who play because of you. Off until you ask for it
export const key32 = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");
export async function club(how) {
  if (!ON || (!progress.club && how !== "join")) return;
  if (how === "leave") { await ask("DELETE", "club", { key: progress.club.key }); const { club: _, ...rest } = progress; save({ ...rest, hat: progress.hat % 10 }); return; }
  const key = progress.club?.key ?? key32(), c = await ask("POST", "club", { key, ...(how === "join" ? { join: true } : {}) });
  save({ ...progress, club: { key, n: c.n, opened: c.opened, ok: c.ok } });
  return c;
}

// ---- one job, from start to finish or not
let job;
export function began(id) { if (!ON) return; job = { id, at: Date.now() }; tell("start", id); if (progress.missions[id]) tell("again", id); hitJob("start", id); }
export function ended(r, code) { if (!ON) return; const t = job; job = undefined; tell("finish", r.mission); tell("score", `${r.mission}|${Math.floor(r.score / 10)}`); if (t) tell("time", r.mission, Math.round((Date.now() - t.at) / 1000)); hitJob("finish", r.mission, code); keep(); }
/** They went somewhere else halfway. */
export function left() { if (job) { tell("quit", job.id); job = undefined; } }

// ---- the same game on two devices
export const signedIn = () => ON && box(localStorage, "omdb.in") === "1";
export const setIn = (v) => box(localStorage, "omdb.in", v ? "1" : "");
let busy, again;
/** Sends your progress up and adds what was there. `fresh` means this one replaces it, after you erased everything. */
export async function sync(fresh) {
  if (busy) { again = true; return busy; }
  busy = (async () => {
    try { const { save: s } = await ask("PUT", "save", { save: progress, ...(fresh ? { fresh: true } : {}) }); const back = restore(JSON.stringify(s), missions); save(fresh ? progress : merge(progress, back)); } catch (e) { if (/not signed in/.test(e.message)) setIn(false); throw e; } finally { busy = undefined; }
  })();
  await busy;
  if (again) { again = false; return sync(); }
}
let soon;
export const keep = () => { if (!signedIn()) return; clearTimeout(soon); soon = setTimeout(() => sync().catch(() => {}), 2500); };
/** An offer can be waved away, and then it stays away for a while. */
export const quiet = (k, days) => { const d = progress.knock[k]; return !!d && Date.now() - Date.parse(`${d}T12:00:00`) < days * 864e5; };
export const wave = (k) => save({ ...progress, knock: { ...progress.knock, [k]: today() } });
/** The questions nobody has seen, marked on the server. */
export async function checked(id) {
  const runs = Object.fromEntries(Object.entries(progress.missions).filter(([, m]) => m.code).map(([k, m]) => [k, m.code])), certs = Object.values(progress.certs).filter((c) => c.checked && c.key).map(({ id, key }) => ({ id, key }));
  const s = await ask("POST", "sit", { kind: id, runs, certs });
  return { version: s.version, items: s.items, blind: true, answer: (i, a) => ask("POST", "answer", { sitting: s.sitting, i, a }), end: () => ask("POST", "hand", { sitting: s.sitting, name: progress.full || progress.name }) };
}
export async function graduate() {
  const runs = Object.fromEntries(Object.entries(progress.missions).filter(([, m]) => m.code).map(([k, m]) => [k, m.code])), certs = Object.values(progress.certs).filter((c) => c.checked && c.key).map(({ id, key }) => ({ id, key }));
  const { cert } = await ask("POST", "graduate", { runs, certs, name: progress.full || progress.name });
  save({ ...progress, certs: { ...progress.certs, graduate: { id: cert.id, code: cert.code, key: cert.key, day: cert.day, average: cert.average, checked: true } } });
  keep();
}
