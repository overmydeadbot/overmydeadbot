// The page behind each job: /learn/<job>/, and /learn/ with all of them by place.
// The game stays at /play/<job>/ and opens straight into the job. This is for whoever wants to read about it, with no script on it.
// The words are in pages/, one file for each job. The takeaway and the command come from the mission, so they can't drift apart.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bar, foot } from "../site/chrome.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const LINK = /\[([^\]]+)\]\((https:[^)]+)\)/g;
/** The words without the links. */
export const plain = (s) => s.replace(LINK, "$1");
export const sentences = (s) => s.split(/(?<=[.!?])\s+/).map((x) => x.trim().toLowerCase());
const rich = (s) => esc(s).replace(LINK, '<a href="$2">$1</a>');

export const loadPages = () => Object.fromEntries(readdirSync(join(here, "pages")).filter((f) => f.endsWith(".json")).map((f) => [basename(f, ".json"), JSON.parse(readFileSync(join(here, "pages", f), "utf8"))]));

/** Writes the pages into `out`, for the missions that have one. */
export function learn(out, { course, missions, counts, SITE, REPO, pages = loadPages() }) {
  const jobs = missions.filter((m) => pages[m.id]), of = (id) => jobs.find((m) => m.id === id);
  const put = ({ path, title, about, image, alt, body, data }) => {
    mkdirSync(join(out, path), { recursive: true });
    writeFileSync(join(out, path, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<link rel="canonical" href="${SITE}/${path}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}/${path}">
<meta property="og:title" content="${esc(title.replace(" | Over My Dead Bot", ""))}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:image" content="${SITE}${image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1C1626">
<link rel="icon" href="/play/pim.ico" sizes="32x32"><link rel="icon" href="/play/pim.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/play/pim-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;family=Jersey+20&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/play/web/chrome.css"><link rel="stylesheet" href="/learn/learn.css">${counts ? '\n<script src="/cf.js" defer></script>' : ""}
${data.map((d) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...d }).replaceAll("<", "\\u003c")}</script>`).join("\n")}
</head>
<body>
${bar(path)}
${body}
${foot}
</body>
</html>
`);
  };
  const trail = (...at) => ({ "@type": "BreadcrumbList", itemListElement: at.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}/${path}` })) });
  const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  const line = (l) => { const bad = l.startsWith("!"), [a, ...rest] = l.replace(/^!/, "").split(" | "); return `<li${bad ? ' class="bad"' : ""}>${rest.length ? `<b>${esc(a)}</b>${rest.map((x) => `<span>${x.startsWith("!") ? `<mark>${esc(x.slice(1))}</mark>` : esc(x)}</span>`).join("")}` : `<span>${esc(a)}</span>`}</li>`; };
  const own = (m) => { const p = m.product; return `<section class="own"><h2>With your own agent</h2><p>${esc(p.says)}</p>${p.command ? `<pre><code>${esc(p.command)}</code></pre>${p.command_says ? `<p>${esc(p.command_says)}</p>` : ""}` : `<pre><code>${esc(p.code)}</code></pre>`}<p class="small">${esc(p.honest)} <a href="${REPO}/blob/main/${p.link}">How it works</a></p></section>`; };

  for (const m of jobs) {
    const p = pages[m.id], world = course.worlds.find((w) => w.id === m.world), path = `learn/${m.id}/`, image = `/play/og/${m.id}.png`;
    put({ path, title: `${p.title}${p.title.length < 46 ? " | Over My Dead Bot" : ""}`, about: p.about, image, alt: `${m.title.replace(/[^?!.]$/, "$&.")} ${m.about}`,
      data: [
        { "@type": "LearningResource", name: p.title, description: p.about, url: `${SITE}/${path}`, image: `${SITE}${image}`, inLanguage: "en", isAccessibleForFree: true, teaches: m.takeaway, license: "https://opensource.org/license/mit", publisher: { "@type": "Organization", name: "Sam B Studio", url: "https://sambstudio.com" } },
        trail(["Learn", "learn/"], [p.title, path]),
      ],
      body: `<main>
<nav class="trail" aria-label="Breadcrumb"><a href="/learn/">Learn</a><a href="/learn/#${world.id}">${esc(world.name)}</a></nav>
<div class="top"><div><h1>${esc(p.title)}</h1><p class="lede">${esc(p.about)}</p></div>
<a class="job" href="/play/${m.id}/"><img src="${image}" width="1200" height="630" alt="${esc(`${m.title}, a job in the game. You asked your AI: ${m.task}`)}"><span class="key">Play this one</span></a></div>
<article>
<section><h2>${esc(p.why.h)}</h2>${p.why.p.map((x) => `<p>${rich(x)}</p>`).join("")}</section>
<section><h2>${esc(p.example.h)}</h2><figure><figcaption>${esc(p.example.name)} <small>made up</small></figcaption><ul${m.world === "lab" ? ' class="code"' : ""}>${p.example.lines.map(line).join("")}</ul></figure><p>${rich(p.example.then)}</p></section>
<section><h2>${esc(p.today.h)}</h2><ol>${p.today.steps.map((x) => `<li>${rich(x)}</li>`).join("")}</ol></section>
<p class="take">${esc(m.takeaway)}</p>
${m.world === "lab" && m.product ? own(m) : ""}
</article>
<section class="more"><h2>Close to this</h2><ul>${p.related.filter((r) => of(r.id)).map((r) => `<li><a href="/learn/${r.id}/">${esc(pages[r.id].title)}</a><span>${esc(r.why)}</span></li>`).join("")}</ul></section>
${p.sources.length ? `<section class="from"><h2>Where this comes from</h2><ul>${p.sources.map((s) => `<li><a href="${esc(s.url)}">${esc(s.name)}</a><span>${esc(s.says)}</span></li>`).join("")}</ul><p class="small">Opened and read on <time datetime="${p.checked}">${day(p.checked)}</time>.</p></section>` : ""}
</main>` });
  }

  const about = "What each job in the game is about in real life: scam calls, shared files, AI with your email, prompt injection. One page each, with steps you can use today.";
  put({ path: "learn/", title: "Living and working with an AI assistant | Over My Dead Bot", about, image: "/play/og/play.png", alt: "Can You Trust Your AI Agent? A game about running an AI assistant", data: [{ "@type": "CollectionPage", name: "What the jobs are about", description: about, url: `${SITE}/learn/`, inLanguage: "en", mainEntity: { "@type": "ItemList", itemListElement: jobs.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: pages[m.id].title, url: `${SITE}/learn/${m.id}/` })) } }],
    body: `<main class="all"><h1>What the jobs are about</h1><p class="lede">Every job in <a href="/play/">the game</a> is about something you can run into. Pick the one you're dealing with, read what to do about it, and then see how you'd handle it with Pim.</p>
${course.worlds.map((w) => `<section id="${w.id}"><h2>${esc(w.name)}</h2><ul>${jobs.filter((m) => m.world === w.id).map((m, i) => `<li><a href="/learn/${m.id}/"><img src="/play/og/${m.id}.png" width="1200" height="630" alt=""${w === course.worlds[0] && i < 3 ? "" : ' loading="lazy"'}><b>${esc(pages[m.id].title)}</b></a><span>In the game: ${esc(m.title)}</span></li>`).join("")}</ul></section>`).join("\n")}
</main>` });
  copyFileSync(join(here, "learn.css"), join(out, "learn", "learn.css"));
  return jobs.length;
}
