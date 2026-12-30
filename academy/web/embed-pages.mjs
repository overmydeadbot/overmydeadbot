// Writes /embed/: the game in a frame for each job, for the ones that change by themselves, and the page where you get the code.
// The frame gets its own copy of the files it needs, with the big parts it doesn't need swapped out, so it stays small
// and can be let into other people's pages without letting in the rest of the site. build.mjs calls this.
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { frameCode, letterCode, listenCode, LOOKS, SITE, SIZES } from "./embed-code.mjs";
import { headersFor, RULES } from "./embed-headers.mjs";
import { oembedFile } from "./oembed.mjs";

const here = fileURLToPath(new URL("..", import.meta.url)), read = (f) => readFileSync(join(here, f), "utf8");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Not in a frame: these point at embed-quiet.mjs, which does nothing. */
const SWAP = ["account", "api", "book", "crew", "deeds", "share", "medals", "inspector", "you"].map((f) => `web/${f}.mjs`);
const IMPORT = /^((?:import|export)\b[^"\n]*?from |import )"(\.[^"]+)"/gm;
/** The browser holds the frame to this: nothing from anywhere else, and no way to send anything. */
export const POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'";

/** Every file the frame loads, starting from embed.mjs, with the swaps made. scorm.mjs starts somewhere else. */
export function frameFiles(made = {}, starts = ["web/embed.mjs", "web/embed-pick.mjs"]) {
  const files = new Map(Object.entries(made));
  const add = (f) => {
    if (files.has(f)) return;
    files.set(f, "");
    files.set(f, read(f).replace(IMPORT, (all, start, to) => {
      let at = posix.join(posix.dirname(f), to);
      if (SWAP.includes(at)) at = "web/embed-quiet.mjs";
      add(at);
      const rel = posix.relative(posix.dirname(f), at);
      return `${start}"${rel.startsWith(".") ? rel : `./${rel}`}"`;
    }));
  };
  starts.forEach(add);
  return files;
}

/** The ones that change by themselves. `play` is where the same thing is in the full game. */
export const MOVING = [
  { id: "weekly", title: "Job of the week", about: "One job with an AI assistant, the same for everybody. There's a new one every week.", play: "/play/weekly/", picture: "weekly" },
  { id: "today", title: "Job of the day", about: "One job with an AI assistant, the same for everybody, until midnight.", play: "/play/today/", picture: "today" },
  { id: "random", title: "A job by chance", about: "One job with an AI assistant, a different one each time.", play: "/play/", picture: "play" },
];

export function embedPages({ out, put, page, bar, foot, course, missions, pic }) {
  const moving = [...MOVING, ...course.worlds.map((w) => ({ id: w.id, title: w.name, about: w.says, play: `/play/${w.id}/`, picture: w.id }))];
  const list = missions.map(({ id, world, draw, mix }) => ({ id, world, ...(draw ? { draw } : {}), ...(mix ? { mix } : {}) }));
  // Only what one job needs to know about the course. No medals: they count jobs, and this copy only knows one
  const lite = { title: course.title, badges: [], types: course.types, worlds: course.worlds.map(({ id, name, place }) => ({ id, name, place })) };
  const files = frameFiles({
    "web/missions.mjs": `// Written by the page builder: the one job this frame is for.\nimport { pick } from "./embed-pick.mjs";\nexport const how = pick();\nexport const missions = [(await import(\`./jobs/\${how.id}.mjs\`)).default];\nexport const course = ${JSON.stringify(lite)};\n`,
    "web/list.mjs": `export const list = ${JSON.stringify(list)};\n`,
  });
  for (const [f, text] of files) put(`embed/${f}`, text);
  for (const m of missions) put(`embed/web/jobs/${m.id}.mjs`, `export default ${JSON.stringify(m)};\n`);
  put("embed/web/game.css", read("web/game.css"));
  const font = join(here, "web", "fonts", "jersey-20.woff2"), has = existsSync(font);
  put("embed/web/embed.css", read("web/embed.css").replace('src:local(', `src:${has ? 'url(jersey-20.woff2) format("woff2"),' : ""}local(`));
  if (has) copyFileSync(font, join(out, "embed", "web", "jersey-20.woff2"));

  const frame = ({ id, title, about, play, picture, job }) => put(`embed/${id}/index.html`, `<!doctype html>
<html lang="en" data-embed="${id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta name="referrer" content="no-referrer">
<title>${esc(title)} | ${esc(course.title)}</title>
<meta name="description" content="${esc(about)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${SITE}${play}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${SITE}${pic(picture)}">
<link rel="stylesheet" href="/embed/web/game.css"><link rel="stylesheet" href="/embed/web/embed.css">
${[...files.keys(), ...(job ? [`web/jobs/${job}.mjs`] : [])].map((f) => `<link rel="modulepreload" href="/embed/${f}">`).join("")}
<script type="module" src="/embed/web/embed.mjs"></script>
</head>
<body>
<div id="app"><main class="wait"><h1>${esc(title)}</h1><p>${esc(about)}</p><p><a href="${play}" target="_blank" rel="noopener noreferrer">If nothing happens, play it in its own tab</a></p></main></div>
<footer class="by"><a href="/play/" target="_blank" rel="noopener noreferrer">${esc(course.title)}<span class="sr"> Opens the full game in a new tab</span></a></footer>
</body>
</html>
`);
  for (const m of moving) frame(m);
  for (const m of missions) frame({ id: m.id, title: m.title, about: m.about, play: `/play/${m.id}/`, picture: m.id, job: m.id });

  // ---- the page where you get the code
  const things = [...moving.map((m) => ({ ...m, picture: pic(m.picture) })), ...missions.map((m) => ({ id: m.id, title: m.title, about: m.about, play: `/play/${m.id}/`, picture: pic(m.id), world: m.world, ...(m.draw ? { draw: m.draw } : {}), ...(m.mix ? { mix: m.mix } : {}) }))];
  for (const t of things) if (t.id !== "random") put(`embed/oembed/${t.id}.json`, oembedFile(t));
  for (const f of ["embed-publish.mjs", "embed-code.mjs"]) put(`embed/web/${f}`, read(`web/${f}`));
  put("embed/web/publish.css", read("web/embed-publish.css"));
  const option = (m) => `<option value="${m.id}">${esc(m.title)}</option>`, radio = (name, id, label, on, says) => `<label><input type="radio" name="${name}" value="${id}"${on ? " checked" : ""}><span><b>${label}</b>${says ? ` ${says}` : ""}</span></label>`;
  const first = things[0], letter = letterCode(first), area = (id, label, text, rows) => `<div class="code"><label for="${id}">${label}</label><textarea id="${id}" rows="${rows}" readonly spellcheck="false">${esc(text)}</textarea><button class="btn full" type="button" data-copy="${id}">Copy</button></div>`;
  page({ path: "embed/", image: pic("play"), title: "Put a job on your page | Over My Dead Bot", about: "A short game about AI agents that runs inside your article, course or blog. Copy one line of HTML. Free, no account, nothing sent anywhere.", body: `${bar("/embed/")}
<main class="embedder"><div class="wrap opening"><h1>Put a job on your page.</h1><p class="lede">Your readers get an AI assistant that does what it's told, by anyone, and a few minutes to keep it out of trouble. It runs right inside your article. It's free, and nobody needs an account.</p></div>
<div class="wrap make"><form class="choose" aria-label="What goes on your page">
<label class="f" for="what"><b>Which job?</b><select id="what"><optgroup label="Changes by itself">${moving.map((m) => option({ ...m, title: ["home", "work", "lab"].includes(m.id) ? `${m.title}: a new one every week` : m.title })).join("")}</optgroup>${course.worlds.map((w) => `<optgroup label="${esc(w.name)}">${missions.filter((m) => m.world === w.id).map(option).join("")}</optgroup>`).join("")}</select></label>
<p id="about">${esc(first.about)}</p>
<fieldset><legend>How big?</legend>${Object.entries(SIZES).map(([id, s]) => radio("size", id, s.name, id === "normal", `for ${s.says}`)).join("")}</fieldset>
<fieldset><legend>Which look?</legend>${Object.entries(LOOKS).map(([id, name]) => radio("look", id, name, id === "dark")).join("")}</fieldset>
<fieldset><legend>Look at it on</legend>${radio("on", "desk", "a computer", true)}${radio("on", "phone", "a phone", false)}</fieldset></form>
<div class="preview"><div id="preview" data-on="desk"></div><p class="small" id="size" role="status"></p></div></div>
<div class="band"><div class="wrap codes"><div><h2>Copy this</h2><p class="lede">Paste it where your page takes HTML. That's all you need, and for the ones that change by themselves you never have to touch it again.</p></div>
${area("code", "The code", frameCode({ what: first }), 7)}
<details><summary>Optional: let it set its own height</summary><p>The height in the code is already a good one. If you'd like the frame to use the best height for its width, put this right after it. It only listens to the game, and only takes a number.</p>${area("listen", "A few lines of JavaScript", listenCode(), 9)}</details></div></div>
<div class="wrap codes"><div><h2>For a newsletter</h2><p class="lede">Mail doesn't run games, so there you use a picture that opens one.</p></div>
<label class="f" id="week-row" for="week"><b>When does it go out?</b><select id="week"><option value="0">This week</option></select><small>The picture and the link are for that week's job, and they still work later on.</small></label>
<div class="letter" id="letter">${letter.html.replaceAll(SITE, "")}</div>
${area("html", "As HTML", letter.html, 6)}${area("text", "As plain text", letter.text, 5)}</div>
<div class="band"><div class="wrap facts"><h2>What it keeps, and what it sends</h2><div class="two">
<div><h3>It keeps the score with your reader</h3><p>The best score on that job and the reader's settings stay in the reader's own browser. Some browsers don't let a frame keep anything, and then it forgets them, but the game works the same.</p></div>
<div><h3>It doesn't send anything</h3><p>We don't count your readers and we don't get their scores. The files come from overmydeadbot.com, which is hosted by Cloudflare, so their servers see a request the way they do for any website. Nothing loads from anywhere else, and that includes the fonts.</p></div>
<div><h3>It doesn't look at your page</h3><p>It never reads your address, your page or messages from it. The one thing it tells your page is a height that suits its width, and that number doesn't depend on what the reader does.</p></div>
<div><h3>It's quiet</h3><p>Sound is off until a reader turns it on, every time. You can play it with only a keyboard, it follows the reader's setting for less motion, and it fits from 320 pixels wide.</p></div></div>
<p>It needs JavaScript and a browser from the last few years. If your site only allows frames from a list, add overmydeadbot.com to it. If your editor takes parts of the code out, the game should still start as long as scripts are allowed.</p></div></div>
<noscript><div class="wrap"><p>Picking a job here needs JavaScript. The code above works without it, and you can swap weekly for the name of any job.</p></div></noscript></main>
<script type="application/json" id="things">${JSON.stringify(things).replaceAll("<", "\\u003c")}</script>
<link rel="stylesheet" href="/embed/web/publish.css"><script type="module" src="/embed/web/embed-publish.mjs"></script>${foot}` });
}

/** The site's own _headers file isn't ours to write, so say what's missing from it. Nothing if it's all there. */
export function needed(out) {
  const f = join(out, "_headers"), text = existsSync(f) ? readFileSync(f, "utf8") : "";
  if (headersFor(text, "/play/")["content-security-policy"]?.includes("frame-ancestors 'self'") && !headersFor(text, "/embed/weekly/")["content-security-policy"]) return;
  return `Before this goes live, add this to ${f}, so other sites can frame /embed/ and nothing else:\n\n${RULES}`;
}
