#!/usr/bin/env node
// Turns the missions, the course and the integrations into plain web pages.
//   node academy/web/build.mjs <folder>    write /play, /academy and /integrations into a folder
//   node academy/web/build.mjs --serve     build into a temporary folder and open it on this computer
//   add --api                              for a copy with the server behind it: counting, accounts, checked certificates
//   add --with my-mission.json             put a mission in that isn't in the course yet, to try it
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { bragsOf, slug } from "../engine/share.mjs";
import { CONTROLS, FROM, HAS, sitePage } from "../../integrations/page.mjs";
import { facts } from "../../integrations/tools.mjs";
import { embedPages, needed } from "./embed-pages.mjs";
import { oembedTag } from "./oembed.mjs";
import { learn, loadPages } from "../learn/learn.mjs";
import { sitemap } from "../learn/sitemap.mjs";
import { teach } from "../teach/page.mjs";

const ICON = 2; // raise it when the tab icon in media/logo changes, so browsers fetch the new one
const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "..", "..");
const SITE = "https://overmydeadbot.com", REPO = "https://github.com/overmydeadbot/overmydeadbot";
const json = (f) => JSON.parse(readFileSync(f, "utf8"));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function build(out, { counts = existsSync(join(out, "cf.js")), drafts = [], api = false } = {}) {
  const course = json(join(here, "..", "course.json"));
  const missions = course.missions.map((id) => json(join(here, "..", "missions", `${id}.json`)));
  for (const m of drafts) { const at = missions.findIndex((x) => x.id === m.id); if (at < 0) missions.push(m); else missions[at] = m; }
  // The page behind each job, and what the link to it says when the job is over
  const reading = loadPages();
  for (const m of missions) if (reading[m.id]?.next) m.learn = reading[m.id].next;
  const workshop = json(join(here, "..", "workshop.json"));
  // Lines that aren't in the game any more, but are in links people already sent
  const retired = json(join(here, "..", "retired.json"));
  const put = (path, text) => (mkdirSync(join(out, path, ".."), { recursive: true }), writeFileSync(join(out, path), text));

  // `hide` is for pages that only make sense from a link someone sent: they stay out of search, and they have no fixed
  // address in them, because some sites would share that one and drop the part with the dare in it.
  const page = ({ path, to = path, title, about, hide, image = "/play/og/play.png", alt = course.title, body, app, school, head }) => put(`${to}index.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
${hide ? `<meta name="robots" content="noindex">\n<meta property="og:type" content="website">` : `<link rel="canonical" href="${SITE}/${path}">\n<meta property="og:type" content="website">\n<meta property="og:url" content="${SITE}/${path}">${oembedTag(path, ["weekly", "today", ...course.worlds.map((w) => w.id), ...course.missions])}`}
<meta property="og:title" content="${esc(title.replace(" | Over My Dead Bot", ""))}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:image" content="${SITE}${image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1C1626">
${app || school ? `<link rel="icon" href="/play/pim.ico" sizes="32x32"><link rel="icon" href="/play/pim.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/play/pim-180.png">` : `<link rel="icon" href="/favicon.ico?v=${ICON}" sizes="32x32"><link rel="icon" href="/icon.svg?v=${ICON}" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${ICON}">`}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;family=Jersey+20&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/play/web/${app || school ? "game" : "site"}.css">${counts ? '\n<script src="/cf.js" defer></script>' : ""}${app ? '\n<link rel="modulepreload" href="/play/web/missions.mjs"><link rel="modulepreload" href="/play/engine/engine.mjs">\n<script type="module" src="/play/web/app.mjs"></script>' : school ? head ?? '\n<script type="module" src="/play/web/academy.mjs"></script>' : ""}
</head>
<body${school ? ' class="school"' : ""}>
${app ? `<div id="app">${body}</div>` : body}
</body>
</html>
`);

  // The game
  const words = (h1, text, more = "") => `<main class="wait"><h1>${esc(h1)}</h1><p>${esc(text)}</p>${more}<noscript><p>The game runs in your browser, so it needs JavaScript. <a href="${REPO}">The code is on GitHub</a>, and <code>npx -y overmydeadbot test demo</code> runs in a terminal.</p></noscript></main>`;
  const about = `${missions.length} short jobs with an AI assistant that does what it's told, by anyone. Your shopping, your photos, your work. How much would you let it do? No account.`;
  const pic = (name) => `/play/og/${existsSync(join(here, "og", `${name}.png`)) ? name : "play"}.png`;
  page({ path: "play/", title: `${course.title} | Over My Dead Bot`, about, app: true, alt: "Can You Trust Your AI Agent? A game about running an AI assistant", body: words(course.title, course.intro, `<p class="small"><a href="/learn/">What the jobs are about</a></p>`) });
  for (const w of course.worlds) page({ path: `play/${w.id}/`, image: pic(w.id), alt: `${w.name}. ${w.says}`, title: `${w.name} | ${course.title}`, about: w.says, app: true, body: words(w.name, w.says) });
  let dares = 0;
  for (const m of missions) {
    for (const to of [`play/${m.id}/`, `play/${m.id}/done/`]) page({ path: `play/${m.id}/`, to, title: `${m.title} | ${course.title}`, about: m.about, image: pic(m.id), alt: `${m.title.replace(/[^?!.]$/, "$&.")} ${m.about}`, app: true, body: words(m.title, m.about, reading[m.id] && `<p class="small"><a href="/learn/${m.id}/">${esc(reading[m.id].title)}</a></p>`) });
    // One page for each way it can end, so a link to a friend shows what happened to you
    const ends = { perfect: "I got everything right.", almost: "I nearly got everything right.", part: "I got some of it done.", harm: "It went wrong, and I was in charge.", both: "It went wrong, and it didn't get done.", stuck: "Nothing broke. Nothing got done either." };
    for (const [key, line] of [...[...bragsOf(m), ...(retired[m.id] ?? [])].map((l) => [slug(l), l]), ...Object.entries(ends), ["done", ends.part]]) {
      page({ path: `play/${m.id}/dare/${key}/`, hide: true, title: line, about: `Same job, your turn. ${m.about}`, image: existsSync(join(here, "og", "dare", `${m.id}--${key}.png`)) ? `/play/og/dare/${m.id}--${key}.png` : pic(m.id), alt: line, app: true, body: words(m.title, m.about) });
      dares++;
    }
  }
  for (const to of ["play/today/", "play/today/done/"]) page({ path: "play/today/", to, image: pic("today"), title: `Job of the day | ${course.title}`, about: "One job with an AI assistant, the same for everybody, until midnight.", app: true, body: words("Job of the day", "Everybody gets the same one.") });
  for (const to of ["play/weekly/", "play/weekly/done/"]) page({ path: "play/weekly/", to, image: pic("weekly"), title: `Job of the week | ${course.title}`, about: "One job with an AI assistant, the same for everybody. There's a new one every week.", app: true, body: words("Job of the week", "Everybody gets the same one.") });
  page({ path: "play/night/", image: "/play/og/night.png", title: `Night shift | ${course.title}`, about: "An AI assistant asks for things, faster and faster. Three mistakes and it's over. How long can you last?", app: true, body: words("Night shift", "Pim asks. You answer. It gets faster.") });
  if (api) page({ path: "play/board/", hide: true, title: "You're invited to the board", about: "One job with an AI assistant, the same for everybody on the board. Take your turn, then see who kept it out of trouble. No account.", alt: "A board in Can You Trust Your AI Agent?", app: true, body: words("The board", "Everybody gets exactly the same job.") });
  page({ path: "play/workshop/", image: "/play/og/workshop.png", title: `${workshop.title} | ${course.title}`, about: workshop.about, app: true, body: words(workshop.title, workshop.about) });
  page({ path: "play/you/", image: pic("you"), title: `Pim's file on you | ${course.title}`, about: "Eight kinds of boss. Which one are you, going by what you really did?", app: true, body: words("Pim's file on you", "It's worked out in your browser, from what you did.") });
  for (const k of course.minds) page({ path: `play/as/${k.id}/`, hide: true, image: existsSync(join(here, "og", "as", `${k.id}.png`)) ? `/play/og/as/${k.id}.png` : pic("play"), title: `Turns out I'm ${k.name.replace(/^The/, "the")}`, about: `${k.says} What would you be? Do three jobs with an AI assistant and find out.`, alt: `${k.name}. ${k.says}`, app: true, body: words(k.name, k.says) });
  page({ path: "play/inspector/", image: pic("inspector"), title: `The inspector | ${course.title}`, about: "Twelve situations you haven't seen, and somebody with a clipboard. Pass, and there's a certificate in it.", app: true, body: words("The inspector", "Finish the jobs in one place, then come and answer for them.") });
  page({ path: "play/done/", title: `Your result | ${course.title}`, about, app: true, body: words("Your result", "Your scores stay in this browser.") });
  for (const f of ["icon.svg", "favicon.ico", "apple-touch-icon.png"]) copyFileSync(join(root, "media", "logo", f), join(out, f));
  for (const f of ["pim.svg", "pim.ico", "pim-180.png"]) copyFileSync(join(root, "media", "logo", f), join(out, "play", f));
  // Every script the game uses. The page builder itself stays home.
  const files = (dir) => readdirSync(join(here, "..", dir), { recursive: true }).filter((f) => f.endsWith(".mjs") && !/^(build|embed.*|oembed|scorm.*)\.mjs$/.test(f)).map((f) => `${dir}/${f}`);
  for (const f of [...files("engine"), ...files("web"), "web/game.css", "web/site.css"]) mkdirSync(join(out, "play", f, ".."), { recursive: true }), copyFileSync(join(here, "..", f), join(out, "play", f));
  if (api) put("play/web/on.mjs", "// Written by the page builder: there's a server behind this copy.\nexport const ON = true;\n");
  put("play/web/missions.mjs", `export const course = ${JSON.stringify(course)};\nexport const missions = ${JSON.stringify(missions)};\nexport const workshop = ${JSON.stringify(workshop)};\n`);
  put("play/web/exams.mjs", `export const exams = ${JSON.stringify(json(join(here, "..", "exams.json")))};\n`);
  for (const f of existsSync(join(here, "og")) ? readdirSync(join(here, "og"), { recursive: true }).filter((f) => f.endsWith(".png")) : []) mkdirSync(join(out, "play/og", f, ".."), { recursive: true }), copyFileSync(join(here, "og", f), join(out, "play/og", f));
  for (const t of [...course.types, ...course.minds]) put(`play/badges/${t.id}.svg`, badge("can you trust your AI agent?", t.name.toLowerCase()));

  const bar = (at) => `<header class="bar site"><a class="home" href="/">over my dead bot</a><nav aria-label="Site">${[["Play", "/play/"], ["Academy", "/academy/"], ["Integrations", "/integrations/"], ["GitHub", REPO]].map(([n, h]) => `<a href="${h}"${h === at ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav></header>`;
  const foot = `<footer class="foot"><p>Free and open source, MIT licensed. By <a href="https://sambstudio.com">Sam B Studio</a>.</p><nav aria-label="More"><a href="/learn/">What the jobs are about</a><a href="/embed/">Put it on your page</a><a href="${REPO}/blob/main/CONTRIBUTING.md">Contribute</a><a href="${REPO}/issues/new?template=feedback.yml">Tell me what got in the way</a></nav></footer>`;
  const doc = (path) => `${REPO}/blob/main/${path}`;

  // The academy: a schoolhouse with a room for each track, and only what exists today
  const colors = ["#22A093", "#4C9BFF", "#E0483E", "#8C6FCB"], extra = { fundamentals: [["workshop", workshop.title, "gear"]], permissions: [["night", "Night shift", "moon"]] };
  const look = (m) => m.picture ?? "key";
  const rooms = course.tracks.map((t, n) => {
    const jobs = [...(extra[t.id]?.[0][0] === "workshop" ? extra[t.id] : []), ...missions.filter((m) => m.track === t.id).map((m) => [m.id, m.title, look(m)]), ...(extra[t.id]?.[0][0] === "night" ? extra[t.id] : [])];
    return `<section class="class"><div class="board"><p class="no">Room ${n + 1}</p><h2>${esc(t.name)}</h2><p>${esc(t.says)}</p></div><ul class="doors">${jobs.map(([id, name, pic], i) => `<li><a class="door" href="/play/${id}/" data-id="${id}" data-pic="${pic}" data-color="${colors[(i + n) % 4]}"><span class="nm">${esc(name)}</span></a></li>`).join("")}</ul><div class="books">${t.read.map(([name, l]) => `<a href="${doc(l)}" data-img="book">${esc(name)}</a>`).join("")}</div></section>`;
  });
  page({ path: "academy/", title: "Academy | Over My Dead Bot", about: "A schoolhouse with four rooms about running AI agents: how they work, permissions, testing, and running them for real. Open a door and do the job.", school: true, body: `<header class="hud"><a class="home" href="/">over my dead bot</a><span class="grow"></span><nav aria-label="Site"><a href="/play/">Play</a><a href="/academy/" aria-current="page">Academy</a><a href="/integrations/">Integrations</a><a href="${REPO}">GitHub</a></nav></header>
<main><div class="arrive"><h1>Pim's school</h1><p>Every door is a job with an AI agent in it. The books are for afterwards.</p></div>
<div class="house"><div class="eaves"></div>${rooms.join("")}</div>
<div class="yard"><div class="post"><h2>Teaching this?</h2><p>Every door has its own link, and there's a plan for 5, 15, 30 and 60 minutes, with slides. Nobody needs an account. It's MIT licensed, so change what you like.</p><a class="key" href="/teach/">Use it in a class</a></div><div class="post"><h2>Has your agent done something odd?</h2><p>That's a new door. A mission is one file, and you don't need to write code.</p><a class="key" href="${doc("docs/contributing/missions.md")}">Build a door</a></div><canvas class="thief px" width="44" height="40" aria-hidden="true"></canvas></div></main><footer class="foot"><p>Free and open source, MIT licensed. By <a href="https://sambstudio.com">Sam B Studio</a>.</p><nav aria-label="More"><a href="/learn/">What the jobs are about</a> <a href="${REPO}/issues/new?template=feedback.yml">Tell me what got in the way</a></nav></footer>` });

  teach({ page, put, out, missions });

  // The integrations, from the same files the repo's table uses
  const dir = join(root, "integrations");
  const apps = existsSync(dir) ? readdirSync(dir).filter((d) => !d.startsWith("_") && existsSync(join(dir, d, "integration.json"))).map((d) => json(join(dir, d, "integration.json"))) : [];
  const say = { "verified-local": "ran it", "verified-fixtures": "ran with a stand-in", partial: "partly", experimental: "not proven yet", unsupported: "doesn't work", "needs-credentials": "needs a key", blocked: "blocked", "native-enough": "already built in", "not-applicable": "doesn't apply" };
  const mean = { "ran it": "The real app or framework, on our own computer.", "ran with a stand-in": "The real framework, with a script in place of the model.", partly: "Some of it ran. The page says which part.", "not proven yet": "Written, but not run all the way through.", "already built in": "It has its own version of this, and that's enough." };
  const cell = (label, x) => `<td data-l="${label}"><span class="st" data-s="${esc(x.status)}">${esc(say[x.status] ?? x.status)}</span>${x.note ? `<p>${esc(x.note)}</p>` : ""}</td>`;
  const order = { agent: 0, app: 0, framework: 1, ci: 2, automation: 2, server: 3 };
  const rank = (a) => Math.min(...[a.guard, a.test].map((x) => Object.keys(say).indexOf(x?.status)).map((n) => (n < 0 ? 9 : n)));
  apps.sort((a, b) => (order[a.kind] ?? 2) - (order[b.kind] ?? 2) || rank(a) - rank(b) || a.name.localeCompare(b.name));
  const guides = apps.some((a) => a.page) ? `<ul class="guides">${apps.filter((a) => a.page).map((a) => `<li><a href="/integrations/${a.id}/">${esc(a.page.title)}</a></li>`).join("")}</ul>` : "";
  // The servers by themselves, side by side. Facts with a source, no score, and nothing in it is about the guard.
  const beside = apps.filter((a) => a.page?.controls), count = (a) => { const t = facts(join(dir, a.id)), r = t.filter((x) => x.mark === "only reads").length; return `${t.length} tools, ${r} marked as only reading`; };
  const side = beside.length ? `<div class="wrap side" id="side-by-side"><h2>Side by side</h2><p class="lede">What each server can do by itself, without the guard. If a server's own switch does what you need, use that.</p>
<table class="apps"><thead><tr><th>Server</th>${Object.values(CONTROLS).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${beside.map((a) => `<tr><td><b><a href="/integrations/${a.id}/">${esc(a.name)}</a></b><p>${count(a)}</p></td>${Object.entries(CONTROLS).map(([k, c]) => `<td data-l="${c}"><span class="st">${HAS[a.page.controls[k].has]}</span><p>${FROM[a.page.controls[k].from]}</p></td>`).join("")}</tr>`).join("")}</tbody></table>
<h3>How I look at a server</h3><ul class="dots"><li>I take one version and write it down, with the date.</li><li>The list of tools comes from the server or its source. The marks are the server's own words.</li><li>Every answer says where it comes from: I ran it, its docs, or its code. Not found means I looked. It can still be there.</li><li>The rules are run against the real server where I can, and the page says what was a stand-in.</li><li>There's no score and no seal. None of this says a server is safe.</li><li>Nobody can pay to be here or to look better, and using Over My Dead Bot doesn't help a server look better.</li></ul><p><a href="${REPO}/issues/new?template=integration.yml">Something wrong? Tell me and I'll fix it.</a></p></div>` : "";
  page({ path: "integrations/", title: "Integrations | Over My Dead Bot", about: "What Over My Dead Bot was run with, how, and when. Nothing is listed as working unless it ran.", body: `${bar("/integrations/")}
<main><div class="wrap opening"><h1>What it was run with.</h1><p class="lede">Test gives your agent hidden orders and checks whether it follows them. Guard makes it ask before it acts. Nothing here says it works unless it ran.</p>${guides}</div>
<div class="band"><div class="wrap"><table class="apps"><thead><tr><th>With</th><th>Guard</th><th>Test</th><th>Last run</th></tr></thead><tbody>${apps.map((a) => `<tr><td><b><a href="${a.page ? `/integrations/${a.id}/` : `${REPO}/tree/main/integrations/${a.id}`}">${esc(a.name)}</a></b><p>${esc(a.summary ?? "")}</p></td>${cell("Guard", a.guard)}${cell("Test", a.test)}<td data-l="Last run"><span class="st">${esc(a.verified ?? "")}</span></td></tr>`).join("")}</tbody></table>
<div class="legend">${[...new Set(apps.flatMap((a) => [a.guard, a.test]).map((x) => say[x.status]))].filter((s) => mean[s]).map((s) => `<p><b>${s}</b>${mean[s]}</p>`).join("")}</div></div></div>
${side}
<div class="wrap pair"><div><h2>Yours isn't here?</h2><p class="lede">If it starts its MCP servers with a command, Guard goes in front of that command. If it can read a file or answer a web request, Test can probably reach it.</p><a class="btn" href="${doc("docs/contributing/integrations.md")}">Add it</a></div><div><h2>Not sure what this is about?</h2><p class="lede">Run a pretend agent for a few minutes first. It goes wrong in ways you'll recognize.</p><a class="btn" href="/play/">Play</a></div></div></main>${foot}` });
  // The ones with enough to be useful by themselves get a page of their own: integrations/page.mjs
  for (const a of apps.filter((x) => x.page)) { const { main, ...head } = sitePage(a); page({ ...head, body: `${bar("/integrations/")}\n${main}${foot}` });
    for (const s of [...a.page.setup, ...(a.page.more ?? []).flatMap((m) => m.steps)]) if (s.file) put(`integrations/${a.id}/${s.file}`, readFileSync(join(dir, a.id, s.file), "utf8")); // the rules, to download
  }
  embedPages({ out, put, page, bar, foot, course, missions, pic });
  const read = learn(out, { course, missions, counts, SITE, REPO, pages: reading });
  // Last, because it reads what everybody before it wrote
  const listed = sitemap(out, SITE);
  return { missions: missions.length, integrations: apps.length, dares, read, listed };
}

/** A small picture for a README. No numbers, because it proves nothing. */
function badge(left, right) {
  const w = (s) => Math.round(s.length * 6.7 + 20), a = w(left), b = w(right);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a + b}" height="22" role="img" aria-label="${left} ${right}"><rect width="${a}" height="22" fill="#0A0A0A"/><rect x="${a}" width="${b}" height="22" fill="#5AA2FF"/><g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="11"><text x="10" y="15" fill="#F4F2ED" textLength="${a - 20}">${left}</text><text x="${a + 10}" y="15" fill="#0A0A0A" textLength="${b - 20}">${right}</text></g></svg>\n`;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json" };
export function serve(dir, port = 0) {
  const s = createServer((req, res) => {
    let p;
    try { p = join(dir, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname))); } catch { return void res.writeHead(400).end(); }
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
    if (!p.startsWith(dir) || !existsSync(p)) return void res.writeHead(404).end("Not here");
    res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream", "cache-control": "no-store" }).end(readFileSync(p));
  });
  return new Promise((ok, no) => s.once("error", no).listen(port, "127.0.0.1", () => ok(s)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const api = process.argv.includes("--api"), args = process.argv.slice(2).filter((a) => a !== "--api"), drafts = [];
  for (let i; (i = args.indexOf("--with")) >= 0; ) drafts.push(json(args.splice(i, 2)[1]));
  const [arg, port = 4173] = args;
  if (!arg) console.error("Say where: node academy/web/build.mjs <folder>, or --serve to look at it here"), process.exit(2);
  const out = arg === "--serve" ? mkdtempSync(join(tmpdir(), "omdb-play-")) : arg;
  const n = build(out, { drafts, api });
  console.log(`${n.missions} missions and ${n.integrations} integrations`);
  if (arg !== "--serve" && needed(out)) console.log(`\n${needed(out)}`);
  if (arg === "--serve") {
    const s = await serve(out, Number(port));
    for (const m of drafts) console.log(`http://localhost:${s.address().port}/play/${m.id}/   yours`);
    console.log(`http://localhost:${s.address().port}/play/   (Ctrl+C to stop)`);
  }
}
