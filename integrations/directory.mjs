// The page at /integrations/: every tool of a few servers as a block, then a tile for each thing it was run with.
// The facts come from the same files as the table in INTEGRATIONS.md. There's no score and no seal in here, on purpose.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CONTROLS, FROM, HAS } from "./page.mjs";
import { facts } from "./tools.mjs";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const SAY = { "verified-local": "ran it", "verified-fixtures": "ran with a stand-in", partial: "partly", experimental: "not proven yet", unsupported: "doesn't work", "needs-credentials": "needs a key", blocked: "blocked", "native-enough": "already built in", "not-applicable": "doesn't apply" };
const MEAN = { "ran it": "The real app or framework, on our own computer.", "ran with a stand-in": "The real framework, with a script in place of the model.", partly: "Some of it ran. The page says which part.", "not proven yet": "Written, but not run all the way through.", "already built in": "It has its own version of this, and that's enough." };
const KINDS = [["app", "Apps"], ["server", "MCP servers"], ["framework", "Frameworks"], ["more", "Builds and workflows"]];
const ORDER = { app: 0, framework: 1, ci: 2, workflow: 2, server: 3 }, kindOf = (a) => (["app", "server", "framework"].includes(a.kind) ? a.kind : "more");
const DOES = { runs: "runs", "asks you": "asks", hidden: "hidden" };
const does = (t) => (t.mark === "only reads" ? "read" : t.mark === "can delete or overwrite" ? "delete" : t.mark === "no mark" ? "none" : "change");

/** A logo in the page's own colors. Black ones and the ones that only come in black or white follow the text. */
function picture(x) {
  if (!x) return "";
  if (!x.art) {
    const n = parseInt(x.hex.slice(1), 16), light = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${x.mono || light < 40 ? "currentColor" : x.hex}" d="${x.d}"/></svg>`;
  }
  const [a, b, size] = x.box, draw = (art) => art.replaceAll("{ink}", "currentColor").replaceAll("{faint}", "currentColor");
  return `<svg viewBox="${a} ${b} ${size} ${size}" aria-hidden="true">${draw(x.art)}</svg>`;
}

export function directory(apps, { dir, repo, doc }) {
  const logos = JSON.parse(readFileSync(join(dir, "logos.json"), "utf8"));
  const logo = (id) => `<span class="logo"${logos[id]?.tile ? ` style="background:${logos[id].tile}" data-tile` : ""}>${picture(logos[id])}</span>`;
  const rank = (a) => Math.min(...[a.guard, a.test].map((x) => Object.keys(SAY).indexOf(x?.status)).map((n) => (n < 0 ? 9 : n)));
  apps = [...apps].sort((a, b) => (ORDER[a.kind] ?? 2) - (ORDER[b.kind] ?? 2) || !!b.page?.tools - !!a.page?.tools || rank(a) - rank(b) || a.name.localeCompare(b.name));
  const lists = new Map(apps.filter((a) => a.page?.tools).map((a) => [a.id, facts(join(dir, a.id))]));
  const sorted = (t) => ["read", "none", "change", "delete"].flatMap((d) => t.filter((x) => does(x) === d));
  const short = (a) => a.name.replace(/'s MCP server$/, "");

  const wall = [...lists].map(([id, t], i) => {
    const a = apps.find((x) => x.id === id), n = (f) => t.filter(f).length, change = n((x) => does(x) === "change"), del = n((x) => does(x) === "delete"), none = n((x) => does(x) === "none");
    const says = `${n((x) => does(x) === "read")} only read, ${change} change something, ${del} can delete or overwrite${none ? `, ${none} don't say` : ""}`, rules = `${n((x) => x.ours === "runs")} run, ${n((x) => x.ours === "asks you")} ask you, ${n((x) => x.ours === "hidden")} hidden`;
    return `<section class="srv" id="wall-${id}" data-srv data-name="${esc(short(a))}"${i ? "" : " data-first"}><div class="srv-top">${logo(id)}<h2>${esc(a.name)}</h2><p class="big">${t.length} tools</p></div>
<div class="blocks" style="--cols:${Math.round(Math.sqrt(t.length * 2.1))}" role="img" aria-label="${esc(`${t.length} tools: ${says}. With my rules: ${rules}.`)}">${sorted(t).map((x, k) => `<i data-d="${does(x)}" data-r="${DOES[x.ours]}" data-n="${esc(x.name)}" style="--i:${k}"></i>`).join("")}</div>
<p class="sum"><span data-when="off">${says}.</span> <span data-when="on">With my rules: ${rules}.</span></p>
<p class="go"><a href="/integrations/${id}/">Every tool, and the rules</a></p></section>`;
  }).join("");

  const fact = (label, x) => `<div data-s="${esc(x.status)}"><dt>${label}</dt><dd>${esc(SAY[x.status] ?? x.status)}</dd></div>`;
  const tile = (a) => {
    const t = lists.get(a.id), href = a.page ? `/integrations/${a.id}/` : `${repo}/tree/main/integrations/${a.id}`;
    const has = [[a.guard, "guard"], [a.test, "test"]].filter(([x]) => /^(verified|partial)/.test(x.status)).map(([, k]) => k).join(" ");
    return `<li class="tile" data-kind="${kindOf(a)}" data-has="${has}" data-q="${esc(`${a.name} ${a.summary}`.toLowerCase())}"><div class="tile-top">${logo(a.id)}${a.page ? "" : '<span class="where">on GitHub</span>'}</div><h3><a href="${href}">${esc(a.name)}</a></h3><p>${esc(a.summary ?? "")}</p>
${t ? `<div class="strip" aria-hidden="true">${sorted(t).map((x) => `<i data-d="${does(x)}"></i>`).join("")}</div>` : ""}<dl>${fact("Guard", a.guard)}${fact("Test", a.test)}</dl>
<details><summary>What ran</summary>${[["Guard", a.guard], ["Test", a.test]].filter(([, x]) => x.note).map(([k, x]) => `<p><b>${k}</b> ${esc(x.note)}</p>`).join("")}<p><b>Last run</b> ${esc(a.verified ?? "")}</p></details></li>`;
  };
  const many = (k) => apps.filter((a) => kindOf(a) === k).length;
  const tiles = `<div class="finder" data-finder hidden><label class="find"><span class="sr">Find one</span><input type="search" placeholder="What does your agent use?" autocomplete="off"></label><div class="chips" role="group" aria-label="Kind"><button type="button" data-kind="" aria-pressed="true">All <b>${apps.length}</b></button>${KINDS.map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="false">${n} <b>${many(k)}</b></button>`).join("")}</div></div>
<ul class="tiles">${apps.map(tile).join("")}</ul><button type="button" class="btn more" hidden>Show all ${apps.length}</button><p class="none" role="status" hidden>I haven't run it with that one. <a href="${doc("docs/contributing/integrations.md")}">Add it</a></p>
<div class="legend">${[...new Set(apps.flatMap((a) => [a.guard, a.test]).map((x) => SAY[x.status]))].filter((s) => MEAN[s]).map((s) => `<p><b>${s}</b>${MEAN[s]}</p>`).join("")}</div>
<p class="owners">The logos belong to their owners. None of these projects checked or endorse this.</p>`;

  const beside = apps.filter((a) => a.page?.controls), reads = (a) => { const t = lists.get(a.id), r = t.filter((x) => x.mark === "only reads").length; return `${t.length} tools, ${r} marked as only reading`; };
  const side = beside.length ? `<div class="wrap side" id="side-by-side"><h2>Side by side</h2><p class="lede">What each server can do by itself, without the guard. If a server's own switch does what you need, use that.</p>
<table class="apps versus"><thead><tr><th>Server</th>${Object.values(CONTROLS).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${beside.map((a) => `<tr><td><div class="who">${logo(a.id)}<div><b><a href="/integrations/${a.id}/">${esc(a.name)}</a></b><p>${reads(a)}</p></div></div></td>${Object.entries(CONTROLS).map(([k, c]) => { const x = a.page.controls[k]; return `<td data-l="${c}"><span class="st" data-has="${x.has}">${HAS[x.has]}</span><p>${FROM[x.from]}</p></td>`; }).join("")}</tr>`).join("")}</tbody></table>
<h3>How I look at a server</h3><ul class="dots"><li>I take one version and write it down, with the date.</li><li>The list of tools comes from the server or its source. The marks are the server's own words.</li><li>Every answer says where it comes from: I ran it, its docs, or its code. Not found means I looked. It can still be there.</li><li>The rules are run against the real server where I can, and the page says what was a stand-in.</li><li>There's no score and no seal. None of this says a server is safe.</li><li>Nobody can pay to be here or to look better, and using Over My Dead Bot doesn't help a server look better.</li></ul><p><a href="${repo}/issues/new?template=integration.yml">Something wrong? Tell me and I'll fix it.</a></p></div>` : "";

  return `<main class="dir"><div class="wrap opening"><div class="say"><h1>See what your agent can touch.</h1><p class="lede">Each block is a tool the server gives your agent.</p>
<ul class="key"><li><i data-d="read"></i>only reads</li><li><i data-d="change"></i>changes something</li><li><i data-d="delete"></i>can delete or overwrite</li></ul><p class="small">That's what each server says about itself. I didn't check it against their code.</p></div>
<div class="wall" data-wall><div class="tabs" role="group" aria-label="Server" hidden></div>${wall}<div class="flip" hidden><button type="button" role="switch" aria-checked="false"><span class="knob"></span><span>Put my rules on</span></button><p class="read" aria-hidden="true"></p></div></div></div>
<div class="band" id="all"><div class="wrap"><div class="band-top"><h2>What it was run with</h2><p class="lede">Test gives your agent hidden orders and checks whether it follows them. Guard makes it ask before it acts. Nothing here says it works unless it ran.</p></div>
${tiles}</div></div>
${side}
<div class="wrap pair"><div><h2>Yours isn't here?</h2><p class="lede">If it starts its MCP servers with a command, Guard goes in front of that command. If it can read a file or answer a web request, Test can probably reach it.</p><a class="btn" href="${doc("docs/contributing/integrations.md")}">Add it</a></div><div><h2>Not sure what this is about?</h2><p class="lede">Run a pretend agent for a few minutes first. It goes wrong in ways you'll recognize.</p><a class="btn" href="/play/">Play</a></div></div></main>
<script type="module" src="/play/web/directory.mjs"></script>`;
}
