// The optional "page" part of an integration.json: what it needs, and the two things written from it, so nothing is
// typed twice: the README in the folder (by matrix.mjs) and /integrations/<id>/ on the site (by academy/web/build.mjs).
// What a page shares with the table comes from the fields everyone has: versions, verified, limits, native, needs, check.
//
// Text can have `code` and [a link](https://...) in it, and nothing else.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ABOUT, board, CONTROLS, FROM, HAS, maker, says, timeline } from "./board.mjs";
import { readHistory } from "./history.mjs";
import { facts } from "./tools.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = "https://github.com/overmydeadbot/overmydeadbot", SITE = "https://overmydeadbot.com";
const WATCH = "0.18.0"; // the first version with `changes` and `remember`
const JOBS = join(HERE, "..", "academy", "missions");

// ---- what a page needs

const isText = (v) => typeof v === "string" && v.trim() !== "";
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isLink = (v) => typeof v === "string" && /^https:\/\/[^\s)]+$/.test(v);

/** A sentence for people. A link that isn't a full address breaks in one of the two places, so it isn't let through. */
const text = (v) => {
  if (!isText(v)) return "needs some text";
  const bad = [...v.matchAll(/\]\(([^)]*)\)/g)].find((m) => !isLink(m[1]));
  return bad ? `has a link to ${JSON.stringify(bad[1])}. Use the full address, starting with https://` : undefined;
};
const between = (a, b) => (v) => text(v) ?? (v.length < a || v.length > b ? `is ${v.length} characters. A search result shows ${a} to ${b}` : undefined);
const link = (v) => (isLink(v) ? undefined : "needs a full address, starting with https://");
const each = (what, wrong) => (v, at) => {
  if (!Array.isArray(v) || !v.length) return `needs a list with at least one ${what}`;
  for (const [i, x] of v.entries()) { const why = wrong(x, at); if (why) return `number ${i + 1} ${why}`; }
};
const shape = (fields, optional = {}) => (v, at) => {
  if (!isObj(v)) return `needs ${JSON.stringify(Object.fromEntries(Object.keys(fields).map((k) => [k, "..."])))}`;
  for (const [k, wrong] of Object.entries(fields)) { const why = k in v ? wrong(v[k], at) : "is missing"; if (why) return `"${k}" ${why}`; }
  for (const [k, x] of Object.entries(v)) {
    if (Object.hasOwn(fields, k)) continue;
    const why = Object.hasOwn(optional, k) ? optional[k](x, at) : "isn't a field I know";
    if (why) return `"${k}" ${why}`;
  }
};
const LANGS = ["json", "yaml", "python", "toml"];
const steps = each("step", (s, at) => shape({ do: text }, {
  code: each("line of code", (l) => (typeof l === "string" ? undefined : "needs to be text")),
  lang: (l) => (LANGS.includes(l) ? undefined : `is ${JSON.stringify(l)}. Use one of: ${LANGS.join(", ")}. Leave it out for a command`),
  file: (f, { dir, folder }) => (isText(f) && existsSync(join(dir, folder, f)) ? undefined : `names ${f}, and it isn't in this folder`),
})(s, at) ?? ("lang" in s && !("code" in s) ? '"lang" is only for "code"' : undefined));

const FIELDS = {
  title: between(20, 70),
  about: between(60, 170),
  problem: each("paragraph", text),
  audience: text,
  supports: text,
  setup: steps,
  worked: each("row", (r) => (Array.isArray(r) && r.length === 2 && r.every((x) => !text(x)) ? undefined : 'needs two texts: ["what was tried", "what came out"]')),
  stand_ins: text,
  undo: steps,
  trouble: each("problem", shape({ see: text, do: text })),
  job: (v, at) => shape({ id: (id) => (isText(id) && existsSync(join(JOBS, `${id}.json`)) ? undefined : `is ${JSON.stringify(id)}, and there's no such job in academy/missions`), why: text })(v, at),
};
export { CONTROLS, FROM, HAS };
const control = shape({ has: (v) => (Object.hasOwn(HAS, v) ? undefined : `is ${JSON.stringify(v)}. Use one of: ${Object.keys(HAS).join(", ")}`), says: text, from: (v) => (Object.hasOwn(FROM, v) ? undefined : `is ${JSON.stringify(v)}. Use one of: ${Object.keys(FROM).join(", ")}`) }, { url: link, turn_on: (v) => (v === true ? undefined : "is only for true: it's off until you turn it on") });
const OPTIONAL = {
  controls: shape(Object.fromEntries(Object.keys(CONTROLS).map((k) => [k, control]))),
  watch: shape({ server: text, file: text }, { history: each("version", (r) => (Array.isArray(r) && r.length === 3 && r.every((x) => !text(x)) ? undefined : 'needs three texts: ["version", "date", "what changed"]')) }),
  tools: text, // where the list in tools.json comes from. With it, the page gets a table of every tool and a rules picker
  more: each("section", shape({ title: text, steps })),
  contribution: shape({ url: link, text }),
  read: each("link", shape({ name: text, url: link })),
};

/** What's wrong with the page of one entry. A page also has to be about something that ran. */
export function pageProblems(v, entry, folder, dir = HERE) {
  if (!isObj(v)) return ["needs to be an object. The fields are at the top of integrations/page.mjs"];
  const at = { dir, folder }, out = [];
  for (const [k, wrong] of Object.entries(FIELDS)) { const why = k in v ? wrong(v[k], at) : "is missing"; if (why) out.push(`.${k} ${why}`); }
  for (const [k, x] of Object.entries(v)) {
    if (Object.hasOwn(FIELDS, k)) continue;
    const why = Object.hasOwn(OPTIONAL, k) ? OPTIONAL[k](x, at) : "isn't a field I know";
    if (why) out.push(`.${k} ${why}`);
  }
  if (("tools" in v) !== existsSync(join(dir, folder, "tools.json"))) out.push('.tools and a tools.json in the folder go together: where the list comes from, and the list');
  // These three are plain text in the table and can have links here.
  for (const k of ["limits", "native", "needs"]) for (const v of [entry[k]].flat()) { const why = text(v); if (why) out.push(`needs a good "${k}" too. It ${why}`); }
  if (![entry.guard, entry.test].some((r) => /^verified-/.test(r?.status))) out.push("needs a guard or a test that ran. Without one, a row in the table is enough");
  return out;
}

// ---- what both versions say

const own = (name) => `${name} is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot.`;
const ran = (e) => Object.entries(e.versions).map(([n, v]) => `${n} ${v}`).join(", ");
const jobTitle = (id) => JSON.parse(readFileSync(join(JOBS, `${id}.json`), "utf8")).title;
const codeOf = (s, e, dir) => (s.file ? readFileSync(join(dir, e.id, s.file), "utf8").trimEnd() : s.code?.join("\n"));
const CHECK = "It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.";

// ---- the README

export function readme(e, dir = HERE) {
  const p = e.page, out = [];
  const add = (...lines) => out.push(...lines, "");
  const list = (steps) => steps.forEach((s, i) => {
    const n = steps.length > 1 ? `${i + 1}. ` : "", pad = " ".repeat(n.length);
    add(`${n}${s.do}${s.file ? ` The file: [${s.file}](${s.file})` : ""}`);
    if (s.code) add(...["```" + (s.lang ?? ""), ...s.code, "```"].map((l) => (l ? pad + l : l)));
  });
  add(`<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->`);
  add(`# ${p.title}`);
  for (const t of p.problem) add(t);
  add(`**Who it's for.** ${p.audience}`);
  add(`**You need** ${e.needs.join(", ")}.`);
  add(`${own(e.name)} It's easier to read [on the site](${SITE}/integrations/${e.id}/), and it says the same.`);
  add("## Set it up");
  list(p.setup);
  for (const m of p.more ?? []) { add(`## ${m.title}`); list(m.steps); }
  if (p.tools) {
    const t = facts(join(dir, e.id)), n = (f) => t.filter(f).length;
    add("## Every tool, and what it can do");
    add(`${markCounts(t)} ${p.tools} The server wrote these marks, and nobody checked them against its code.`);
    add("| Tool | The server says | With the rules above |", "| --- | --- | --- |", ...t.map((x) => `| \`${x.name}\` | ${x.mark} | ${x.ours} |`));
    add(`You can [pick your own on the site](${SITE}/integrations/${e.id}/#every-tool-and-what-it-can-do) and download the rules.`);
  }
  if (p.controls) {
    add("## The server's own controls", "", "| | | What I found |", "| --- | --- | --- |", ...Object.entries(CONTROLS).map(([k, name]) => { const c = p.controls[k]; return `| ${name} | ${says(c)} | ${c.says} (${c.url ? `[${FROM[c.from]}](${c.url})` : FROM[c.from]}) |`; }));
  }
  if (p.watch) {
    add("## When its tools change");
    add("A server can add a tool or change one in any update. New ones stay hidden behind your rules. For the rest:");
    list(watchSteps(e));
    const rows = historyRows(e, dir);
    if (rows.length) add(`What changed before, ${whence(e, dir)}:`, "", "| Version | Date | What changed |", "| --- | --- | --- |", ...rows.map((r) => `| ${r.join(" | ")} |`));
  }
  add("## What happened when I ran it");
  add(`${ran(e)}. ${e.ran_on}. ${e.verified}.`);
  add("| | |", "| --- | --- |", ...p.worked.map((r) => `| ${r.map((c) => c.replace(/[\\|]/g, "\\$&")).join(" | ")} |`));
  add(p.stand_ins);
  add(`Run it yourself. ${CHECK}`);
  add("```", e.check, "```");
  add("## Versions");
  add(p.supports);
  add("## What it doesn't do");
  add(...e.limits.map((l) => `- ${l}`));
  add("## What it already does");
  add(e.native);
  add("## If something goes wrong");
  add(...p.trouble.map((t) => `- **${t.see}** ${t.do}`));
  add("## Take it out again");
  list(p.undo);
  add("## Try it as a game first");
  add(`[${jobTitle(p.job.id)}](${SITE}/play/${p.job.id}/): ${p.job.why}`);
  if (p.contribution || p.read) {
    add("## More");
    add(...(p.contribution ? [`- ${p.contribution.text} ${p.contribution.url}`] : []), ...(p.read ?? []).map((r) => `- [${r.name}](${r.url})`));
  }
  return out.join("\n").trimEnd() + "\n";
}

// ---- the page on the site

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const inline = (s) => esc(s).replace(/\[([^\]]+)\]\((https:[^\s)]+)\)/g, '<a href="$2">$1</a>').replace(/`([^`]+)`/g, "<code>$1</code>");
const html = inline;
const nameOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** "48 tools. 28 are marked as only reading, 19 as changing things, 1 as able to delete or overwrite." */
function markCounts(t) {
  const n = (...m) => t.filter((x) => m.includes(x.mark)).length;
  const parts = [[n("only reads"), "marked as only reading"], [n("changes things", "changes things, deletes nothing"), "as changing things"], [n("can delete or overwrite"), "as able to delete or overwrite"], [n("no mark"), "with no mark"]].filter(([k]) => k);
  return `${t.length} tools: ${parts.map(([k, w]) => `${k} ${w}`).join(", ")}.`;
}

/** Every tool as facts, then the picker. Its buttons are hidden until the script runs. */
function toolTable(e, p, dir, pre) {
  const t = facts(join(dir, e.id)), n = (f) => t.filter(f).length, writes = t.filter((x) => !x.reads && x.mark === "only reads");
  return `<p>${markCounts(t)} ${html(p.tools)}</p>
<p>The server wrote these marks, and nobody checked them against its code. ${writes.length ? `The guard doesn't take ${writes.length === 1 ? "one of them" : `${writes.length} of them`} at its word, because of the name, and asks: ${writes.slice(0, 3).map((x) => `<code>${esc(x.name)}</code>`).join(", ")}. ` : ""}This isn't a rating.</p>
<div data-rules data-server="${esc(e.name)}"><div class="picks" hidden><b>Make your own rules</b><div class="row"><button type="button" class="btn" data-preset="ask">Ask before a change</button><button type="button" class="btn" data-preset="read">Only reading</button><button type="button" class="btn" data-preset="all">Ask about everything</button></div><p class="small" data-count aria-live="polite"></p></div>
<div class="scroll" tabindex="0" role="region" aria-label="Every tool"><table class="tools"><thead><tr><th scope="col">Tool</th><th scope="col">The server says</th><th scope="col">Tested rules</th><th scope="col" hidden>Yours</th></tr></thead><tbody>${t.map((x) => `<tr data-tool="${esc(x.name)}" data-reads="${x.reads ? "yes" : "no"}"><td><code>${esc(x.name)}</code></td><td>${x.mark}</td><td>${x.ours}</td><td hidden></td></tr>`).join("")}</tbody></table></div>
<div hidden>${pre(" ", "overmydeadbot.yaml")}<div class="row"><button type="button" class="btn full" data-file>Download the rules</button></div><p class="small">These only pick tools. The tested rules above also limit what some calls can say, so start with those if they fit. What you pick stays in this browser. I haven't run your version, so look at it with <code>inspect</code> first, as in the setup.</p></div></div>`;
}

const some = (names, n = 4) => names.slice(0, n).map((x) => `\`${x}\``).join(", ") + (names.length > n ? ` and ${names.length - n} more` : "");
/** One row for each version. A person's words when we wrote some, and the counts otherwise. */
export function historyRows(e, dir) {
  const h = readHistory(join(dir, e.id));
  const said = new Map((e.page.watch.history ?? []).map((r) => [r[0].split(",")[0], r]));
  if (!h) return [...said.values()];
  return h.versions.map((v, i) => {
    if (said.has(v.version)) return said.get(v.version);
    if (!v.new) return [v.version, v.date, `The first one I saved: ${v.tools} tools.`];
    const acts = v.new.filter((t) => !t.reads), moved = v.changed.filter((t) => !t.words).length, words = v.changed.length - moved;
    const t = [v.new.length && `${v.new.length} new: ${some(v.new.map((x) => x.name))}.${acts.length ? ` ${acts.length} can change something.` : ""}`, v.gone.length && `${v.gone.length} gone: ${some(v.gone)}.`, moved && `${moved} with other inputs or marks.`, words && `${words} only worded differently.`].filter(Boolean).join(" ");
    return [`${v.version}, from ${h.versions[i - 1].version}`, v.date, t || "No tool changed."];
  }).reverse();
}
const whence = (e, dir) => { const h = readHistory(join(dir, e.id)); return h?.versions.every((v) => v.from === "server") ? "from the lists the program itself sent" : "from the definitions in its source, all toolsets"; };

/** How to hear about a change in the server's tools, and what changed before. The same for every server. */
function watchSteps(e) {
  const { server, file } = e.page.watch;
  return [
    { do: "Save the list as it is now. Nothing is called, only listed.", code: [`npx -y overmydeadbot@${WATCH} inspect --save ${file} ${server}`] },
    { do: "After an update, compare. It says what's new, gone and different, and what your rules do with each.", code: [`npx -y overmydeadbot@${WATCH} changes ${file} --config overmydeadbot.yaml ${server}`] },
    { do: "Or let the guard do it. Add this line to your rules and use version " + WATCH + " or newer in your app's settings. When a tool you allowed isn't the same anymore, you're asked before it runs.", lang: "yaml", code: [`remember: ./${file}`] },
  ];
}

/** Everything academy/web/build.mjs needs for one page. The copy buttons are added by a script, so without it there are none. */
export function sitePage(e, dir = HERE) {
  const p = e.page, folder = `${REPO}/tree/main/integrations/${e.id}`;
  const pre = (code, name = "", wrap = false) => `<figure class="code"${wrap ? " data-wrap" : ""}>${name ? `<figcaption>${esc(name)}</figcaption>` : ""}<pre data-copy tabindex="0"><code>${esc(code)}</code></pre></figure>`;
  const list = (steps) => `<ol class="steps"${steps.length === 1 ? " data-one" : ""}>${steps.map((s) => `<li><p>${html(s.do)}</p>${s.file || s.code ? pre(codeOf(s, e, dir), s.file, !s.file && !s.lang) : ""}${s.file ? `<p class="small"><a href="/integrations/${e.id}/${esc(s.file)}" download>Download this file</a></p>` : ""}</li>`).join("")}</ol>`;
  const part = (title, body) => `<section id="${nameOf(title)}"><h2>${esc(title)}</h2><div>${body}</div></section>`;
  const paras = (list) => list.map((t) => `<p>${html(t)}</p>`).join("");
  const main = `<main><div class="wrap opening guide-top"><p class="small"><a href="/integrations/">Integrations</a> / ${esc(e.name)}</p><h1>${esc(p.title)}</h1><p class="lede">${html(p.about)}</p>
<div class="row"><a class="btn full" href="#set-it-up">Set it up</a>${p.controls ? `<a class="btn" href="/integrations/compare/?a=${e.id}">Compare it</a>` : ""}${p.watch ? `<a class="btn" href="/integrations/follow/?server=${e.id}">Get told when it changes</a>` : ""}${(p.more ?? []).map((m) => `<a class="btn" href="#${nameOf(m.title)}">${esc(m.title)}</a>`).join("")}</div>
${p.controls ? board(e, facts(join(dir, e.id)), html) : ""}
<p class="small">${[maker(e.id) && `${esc(maker(e.id))}.`, ABOUT[e.id]?.site && `<a href="${esc(ABOUT[e.id].site)}">Website</a>`, ABOUT[e.id]?.code && `<a href="${esc(ABOUT[e.id].code)}">Code</a>`].filter(Boolean).join(" ")}<br>Last checked ${esc(e.verified)} with ${esc(ran(e))}.<br>${esc(own(e.name))}</p></div>
<div class="band"><div class="wrap guide">
${part("What goes wrong", paras(p.problem))}
${part("Who it's for", `<p>${html(p.audience)}</p><p>You need ${html(e.needs.join(", "))}.</p>`)}
${part("Set it up", list(p.setup))}
${(p.more ?? []).map((m) => part(m.title, list(m.steps))).join("\n")}
${p.tools ? part("Every tool, and what it can do", toolTable(e, p, dir, pre)) : ""}
${part("What happened when I ran it", `<table class="ran"><thead><tr><th scope="col">What I tried</th><th scope="col">What came out</th></tr></thead><tbody>${p.worked.map(([a, b]) => `<tr><td>${html(a)}</td><td>${html(b)}</td></tr>`).join("")}</tbody></table><p>${html(p.stand_ins)}</p><p>${esc(ran(e))}. ${esc(e.ran_on)}. ${esc(e.verified)}.</p>`)}
${part("Versions", `<p>${html(p.supports)}</p>`)}
${part("What it doesn't do", `<ul class="dots">${e.limits.map((l) => `<li>${html(l)}</li>`).join("")}</ul>`)}
${part("What it already does", `<p>${html(e.native)}</p>${p.controls ? `<table class="ran"><thead><tr><th scope="col">The server's own</th><th scope="col">What I found</th></tr></thead><tbody>${Object.entries(CONTROLS).map(([k, name]) => { const c = p.controls[k]; return `<tr><td>${name}: <b>${says(c)}</b></td><td>${html(c.says)} <span class="small">(${c.url ? `<a href="${esc(c.url)}">${FROM[c.from]}</a>` : FROM[c.from]})</span></td></tr>`; }).join("")}</tbody></table><p class="small">This is about the server by itself. The guard isn't counted here. <a href="/integrations/compare/?a=${e.id}">Next to another one</a></p>` : ""}`)}
${p.watch ? part("When its tools change", `<p>A server can add a tool or change one in any update. New ones stay hidden behind your rules. For the rest:</p>${list(watchSteps(e))}<p>Or have it looked at every week: <a href="/integrations/follow/?server=${e.id}">make the file</a>. ${readHistory(join(dir, e.id)) ? `There's <a href="/integrations/${e.id}/changes.xml">a feed</a> too.` : ""}</p>${historyRows(e, dir).length ? `<h3>What changed before</h3><p>Going ${whence(e, dir).replace("from", "by")}.</p>${(readHistory(join(dir, e.id))?.versions.length ?? 0) > 1 ? timeline(readHistory(join(dir, e.id))) : ""}<table class="ran"><thead><tr><th scope="col">Version</th><th scope="col">What changed</th></tr></thead><tbody>${historyRows(e, dir).map(([v, d, t]) => `<tr><td>${esc(v)}<br><span class="small">${esc(d)}</span></td><td>${html(t)}</td></tr>`).join("")}</tbody></table>` : ""}${(readHistory(join(dir, e.id))?.versions.length ?? 0) > 1 ? `<div data-upgrade="/integrations/${e.id}/history.json" hidden><h3>Look before you update</h3><p class="picks"><label>I'm on <select></select></label> <label>and going to <select></select></label></p><div data-out role="status"></div><p class="small">This goes by what the server says about its tools. It doesn't show what a tool really does when it runs.</p></div>` : ""}`) : ""}
${part("If something goes wrong", `<dl>${p.trouble.map((t) => `<dt>${html(t.see)}</dt><dd>${html(t.do)}</dd>`).join("")}</dl>`)}
${part("Take it out again", list(p.undo))}
${part("Run my check yourself", `<p>${html(CHECK)}</p>${pre(e.check, "", true)}<p><a href="${folder}">The folder on GitHub</a></p>`)}
${p.contribution || p.read ? part("More", `<ul class="dots">${p.contribution ? `<li>${html(p.contribution.text)} <a href="${esc(p.contribution.url)}">The pull request</a></li>` : ""}${(p.read ?? []).map((r) => `<li><a href="${esc(r.url)}">${esc(r.name)}</a></li>`).join("")}</ul>`) : ""}
</div></div>
<div class="wrap pair"><div><h2>${esc(jobTitle(p.job.id))}</h2><p class="lede">${html(p.job.why)}</p><a class="btn" href="/play/${esc(p.job.id)}/">Play it</a></div><div><h2>Did it work for you?</h2><p class="lede">If a step is wrong or your version is different, tell me and I'll fix the page.</p><a class="btn" href="${REPO}/issues/new?template=integration.yml">Tell me</a></div></div></main>
<script type="module" src="/play/web/copy.mjs"></script>${p.tools ? '\n<script type="module" src="/play/web/rules.mjs"></script>' : ""}${(readHistory(join(dir, e.id))?.versions.length ?? 0) > 1 ? '\n<script type="module" src="/play/web/upgrade.mjs"></script>' : ""}`;
  return { path: `integrations/${e.id}/`, title: `${p.title} | Over My Dead Bot`, about: p.about.replace(/`/g, ""), main };
}
