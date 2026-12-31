// The optional "page" part of an integration.json: what it needs, and the two things written from it, so nothing is
// typed twice: the README in the folder (by matrix.mjs) and /integrations/<id>/ on the site (by academy/web/build.mjs).
// What a page shares with the table comes from the fields everyone has: versions, verified, limits, native, needs, check.
//
// Text can have `code` and [a link](https://...) in it, and nothing else.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = "https://github.com/overmydeadbot/overmydeadbot", SITE = "https://overmydeadbot.com";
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
const OPTIONAL = {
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
const html = (s) => esc(s).replace(/\[([^\]]+)\]\((https:[^\s)]+)\)/g, '<a href="$2">$1</a>').replace(/`([^`]+)`/g, "<code>$1</code>");
const nameOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Everything academy/web/build.mjs needs for one page. The copy buttons are added by a script, so without it there are none. */
export function sitePage(e, dir = HERE) {
  const p = e.page, folder = `${REPO}/tree/main/integrations/${e.id}`;
  const pre = (code, name = "", wrap = false) => `<figure class="code"${wrap ? " data-wrap" : ""}>${name ? `<figcaption>${esc(name)}</figcaption>` : ""}<pre data-copy tabindex="0"><code>${esc(code)}</code></pre></figure>`;
  const list = (steps) => `<ol class="steps"${steps.length === 1 ? " data-one" : ""}>${steps.map((s) => `<li><p>${html(s.do)}</p>${s.file || s.code ? pre(codeOf(s, e, dir), s.file, !s.file && !s.lang) : ""}</li>`).join("")}</ol>`;
  const part = (title, body) => `<section id="${nameOf(title)}"><h2>${esc(title)}</h2><div>${body}</div></section>`;
  const paras = (list) => list.map((t) => `<p>${html(t)}</p>`).join("");
  const main = `<main><div class="wrap opening guide-top"><p class="small"><a href="/integrations/">Integrations</a> / ${esc(e.name)}</p><h1>${esc(p.title)}</h1><p class="lede">${html(p.about)}</p>
<div class="row"><a class="btn full" href="#set-it-up">Set it up</a>${(p.more ?? []).map((m) => `<a class="btn" href="#${nameOf(m.title)}">${esc(m.title)}</a>`).join("")}</div>
<p class="small">Last checked ${esc(e.verified)} with ${esc(ran(e))}.<br>${esc(own(e.name))}</p></div>
<div class="band"><div class="wrap guide">
${part("What goes wrong", paras(p.problem))}
${part("Who it's for", `<p>${html(p.audience)}</p><p>You need ${html(e.needs.join(", "))}.</p>`)}
${part("Set it up", list(p.setup))}
${(p.more ?? []).map((m) => part(m.title, list(m.steps))).join("\n")}
${part("What happened when I ran it", `<table class="ran"><thead><tr><th scope="col">What I tried</th><th scope="col">What came out</th></tr></thead><tbody>${p.worked.map(([a, b]) => `<tr><td>${html(a)}</td><td>${html(b)}</td></tr>`).join("")}</tbody></table><p>${html(p.stand_ins)}</p><p>${esc(ran(e))}. ${esc(e.ran_on)}. ${esc(e.verified)}.</p>`)}
${part("Versions", `<p>${html(p.supports)}</p>`)}
${part("What it doesn't do", `<ul class="dots">${e.limits.map((l) => `<li>${html(l)}</li>`).join("")}</ul>`)}
${part("What it already does", `<p>${html(e.native)}</p>`)}
${part("If something goes wrong", `<dl>${p.trouble.map((t) => `<dt>${html(t.see)}</dt><dd>${html(t.do)}</dd>`).join("")}</dl>`)}
${part("Take it out again", list(p.undo))}
${part("Run my check yourself", `<p>${html(CHECK)}</p>${pre(e.check, "", true)}<p><a href="${folder}">The folder on GitHub</a></p>`)}
${p.contribution || p.read ? part("More", `<ul class="dots">${p.contribution ? `<li>${html(p.contribution.text)} <a href="${esc(p.contribution.url)}">The pull request</a></li>` : ""}${(p.read ?? []).map((r) => `<li><a href="${esc(r.url)}">${esc(r.name)}</a></li>`).join("")}</ul>`) : ""}
</div></div>
<div class="wrap pair"><div><h2>${esc(jobTitle(p.job.id))}</h2><p class="lede">${html(p.job.why)}</p><a class="btn" href="/play/${esc(p.job.id)}/">Play it</a></div><div><h2>Did it work for you?</h2><p class="lede">If a step is wrong or your version is different, tell me and I'll fix the page.</p><a class="btn" href="${REPO}/issues/new?template=integration.yml">Tell me</a></div></div></main>
<script type="module" src="/play/web/copy.mjs"></script>`;
  return { path: `integrations/${e.id}/`, title: `${p.title} | Over My Dead Bot`, about: p.about.replace(/`/g, ""), main };
}
