// The facts about one server as blocks: what its tools do, what it can hold back by itself, and what the guard adds.
// The server's own part and the guard's part never mix, and there's no number that adds them up. A number would be our opinion.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
/** Who makes each one and where it lives. Looked up on December 31, 2026. */
export const ABOUT = JSON.parse(readFileSync(join(HERE, "about.json"), "utf8"));

/** The server's own controls. Every answer says where it comes from, and "not found" means exactly that. */
export const CONTROLS = { sign_in: "Signing in", read_only: "A read-only switch", pick_tools: "Picking tools", asks: "Asks a person before a change", log: "A log of calls" };
export const HAS = { yes: "yes", partly: "partly", "not-found": "not found" };
export const FROM = { ran: "I ran it", code: "read in its code", docs: "its docs say so", looked: "I looked and didn't find it" };
export const says = (c) => (c.turn_on ? "yes, if you turn it on" : HAS[c.has]);
/** What the block next to an answer looks like: full when I ran it, half when I only read it, empty when I didn't find it. */
export const weight = (c) => (c.has === "not-found" ? "none" : c.has === "partly" ? "part" : c.from === "ran" ? "ran" : "read");

export const does = (t) => (t.mark === "only reads" ? "read" : t.mark === "can delete or overwrite" ? "delete" : t.mark === "no mark" ? "none" : "change");
export const DO = { read: "only read", none: "don't say", change: "change something", delete: "can delete or overwrite" };
export const sorted = (t) => ["read", "none", "change", "delete"].flatMap((d) => t.filter((x) => does(x) === d));
export const counts = (t) => Object.fromEntries(Object.keys(DO).map((d) => [d, t.filter((x) => does(x) === d).length]));

/** "Made by GitHub", or whose it isn't. Somebody else's server for a service is fine, and you should know. */
export const maker = (id) => { const a = ABOUT[id]; return !a?.made ? "" : a.by === "other" ? `Made by ${a.made}, not by ${a.not}` : `Made by ${a.made}`; };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const strip = (t) => `<div class="strip" aria-hidden="true">${sorted(t).map((x) => `<i data-d="${does(x)}"></i>`).join("")}</div>`;
export const tally = (t) => `<ul class="tally3">${Object.entries(counts(t)).filter(([, n]) => n).map(([d, n]) => `<li><i data-d="${d}"></i><b>${n}</b> ${DO[d]}</li>`).join("")}</ul>`;

/** Three panels at the top of a server's page. `html` turns our `code` and [links](...) into markup. */
export function board(e, t, html) {
  const c = e.page.controls, n = (k) => t.filter((x) => x.ours === k).length, name = esc(e.name.replace(/'s MCP server$/, ""));
  return `<div class="board" id="at-a-glance"><section><h2>What your agent could do</h2><p class="big">${t.length} tools</p>${strip(t)}${tally(t)}<p class="small">${name}'s own words about each tool. <a href="#every-tool-and-what-it-can-do">See all ${t.length}</a></p></section>
<section><h2>What ${name} can hold back</h2><ul class="marks">${Object.entries(CONTROLS).map(([k, label]) => `<li data-w="${weight(c[k])}"><b>${label}</b><span>${says(c[k])}</span><em>${FROM[c[k].from]}</em></li>`).join("")}</ul><p class="small">Without Guard. <a href="#what-it-already-does">What each one does</a></p></section>
<section data-guard><h2>What Guard adds</h2><ul class="marks">${[["asks you", "ask you first"], ["hidden", "your agent never sees"], ["runs", "run without asking"]].filter(([k]) => n(k)).map(([k, w]) => `<li data-w="ran"><b>${n(k)}</b><span>${w}</span></li>`).join("")}<li data-w="ran"><b>A log</b><span>of every call</span></li></ul><p class="small">With the rules on this page. ${html(e.guard.note)}</p></section></div>`;
}

/** One column for each version we've kept, oldest first. A block is a tool that was new or gone. */
export function timeline(h) {
  const tip = (w, x) => `<i data-d="${w}" title="${esc(x)}"></i>`;
  return `<div class="times" tabindex="0" role="region" aria-label="What changed in each version"><ol>${h.versions.map((v) => {
    const acts = (v.new ?? []).filter((x) => !x.reads).length;
    const said = v.new ? [v.new.length && `${v.new.length} new${acts ? `, ${acts} can change something` : ""}`, v.gone.length && `${v.gone.length} gone`, v.changed.length && `${v.changed.length} changed`].filter(Boolean) : ["the first one I kept"];
    return `<li id="v${esc(v.version)}"><div class="stack" aria-hidden="true">${(v.new ?? []).map((x) => tip(does(x), x.name)).join("")}${(v.gone ?? []).map((x) => tip("gone", x)).join("")}</div><b>${esc(v.version)}</b><span class="small">${esc(v.date)}</span><p>${v.tools} tools</p>${(said.length ? said : ["no tool changed"]).map((s) => `<p class="what">${s}</p>`).join("")}</li>`;
  }).join("")}</ol></div><p class="small">New in the server doesn't mean your agent has it. That depends on your sign-in, what you turned on, and your rules.</p>`;
}
