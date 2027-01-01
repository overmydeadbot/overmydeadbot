// Two ways to hear about a change in a server's tools, and neither needs an account: a feed for a reader, and a workflow for your own repo.
// The feed says what's in history.json, so it's as new as the last version somebody looked at. The workflow looks by itself.
import { join } from "node:path";
import { readHistory } from "./history.mjs";
import { workflow } from "../academy/web/follow.mjs";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const VERSION = "0.18.0"; // the first one with `changes --json`
/** How each server starts where nobody is signed in. Listing tools doesn't need a real token, so there's never one in here. */
const START = {
  "github-mcp": { short: "GitHub", env: { GITHUB_PERSONAL_ACCESS_TOKEN: ["not-a-real-one", "it lists its tools without signing in. Never put a real token here"] }, ci: "-- docker run -i --rm -e GITHUB_PERSONAL_ACCESS_TOKEN ghcr.io/github/github-mcp-server", ran: "I ran these steps with the server as a program. The workflow starts GitHub's Docker image instead, and I haven't run that part, or any of it on GitHub's machines yet." },
  "grafana-mcp": { short: "Grafana", setup: ["pipx install uv"], env: { GRAFANA_URL: ["http://localhost:3000", "nothing is there, and it lists its tools anyway"], GRAFANA_USAGE_STATS: ["disabled", "it sends usage counts to Grafana Labs by default"] }, ran: "I ran these steps on my own computer with the real server. I haven't run them on GitHub's machines yet." },
  "product-hunt-mcp": { short: "Product Hunt", ran: "I ran these steps on my own computer with the real server, without signing in, and not on GitHub's machines yet. Signed in, it has more tools, and this doesn't see those." },
};
export const followed = (apps, dir) => apps.filter((a) => a.page?.watch && START[a.id]).map((a) => ({ id: a.id, name: a.name, server: a.page.watch.server, file: a.page.watch.file, feed: !!readHistory(join(dir, a.id)), ...START[a.id] }));

/** What changed, newest first, over all the servers we keep a history of. */
export function changes(apps, dir, rows) {
  return apps.flatMap((a) => { const h = a.page?.watch && readHistory(join(dir, a.id)); return h ? rows(a, dir).map(([v, date, text]) => ({ id: a.id, name: a.name, version: v.split(",")[0], date, text })) : []; }).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id) );
}

const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`/g, "");
/** An Atom feed. Every entry keeps its id for good, so a reader never shows one twice. */
export function feed(list, { site, path, title, of }) {
  const at = (d) => `${d}T12:00:00Z`;
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>${esc(title)}</title><id>${site}/${path}</id><link rel="self" href="${site}/${path}"/><link href="${site}/${of}"/><updated>${at(list[0].date)}</updated><author><name>Over My Dead Bot</name><uri>${site}/</uri></author>
${list.map((c) => `<entry><title>${esc(`${c.name} ${c.version}`)}</title><id>tag:overmydeadbot.com,2026:${c.id}/${c.version}</id><link href="${site}/integrations/${c.id}/#v${c.version}"/><updated>${at(c.date)}</updated><summary>${esc(plain(c.text))}</summary></entry>`).join("\n")}
</feed>
`;
}

export function followPage(apps, { dir, repo, looked }) {
  const servers = followed(apps, dir), pre = (attr, text) => `<figure class="code"><pre data-copy tabindex="0"><code ${attr}>${esc(text)}</code></pre></figure>`, s = servers.find((x) => x.id === "grafana-mcp") ?? servers[0];
  const set = (name, legend, list, on) => `<fieldset><legend>${legend}</legend><div class="picker">${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"${v === on ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>`;
  return { path: "integrations/follow/", title: "Get told when an MCP server's tools change | Over My Dead Bot", about: "An update can give your agent new tools overnight. Make a small GitHub workflow that looks every week and tells you by mail, Slack or Discord. No account.", main: `<main class="ip"><div class="wrap opening"><p class="small"><a href="/integrations/">Integrations</a> / Get told</p><h1>Know when it can do more.</h1><p class="lede">An update can give your agent new tools overnight. This looks for you and says so.</p></div>
<div class="band"><div class="wrap"><noscript><p class="lede">The maker needs JavaScript. <a href="${repo}/blob/main/examples/tool-changes.yml">There's a file to copy on GitHub</a>, and the feeds are below.</p></noscript>
<form class="maker" data-follow hidden><div class="ask3">${set("server", "Which server?", servers.map((x) => [x.id, x.short]), s.id)}${set("what", "Tell me when", [["all", "Anything changed"], ["acts", "It can do more"]], "all")}${set("every", "Look", [["day", "Every day"], ["week", "Every week"], ["month", "Every month"]], "week")}${set("to", "Tell me in", [["mail", "GitHub's mail"], ["chat", "Slack or Discord"]], "mail")}</div>
<div class="made"><ol class="steps"><li><p>Save the list as it is today, in your repo. Nothing is called, only listed.</p>${pre("data-first", "")}</li><li data-hook hidden><p>Make an incoming webhook in Slack or Discord, and save its address as a repo secret called <code>CHAT_WEBHOOK</code>.</p></li><li><p>Put this file in <code data-path></code> and commit both.</p>${pre("data-yaml", workflow(s, { version: VERSION }))}<button type="button" class="btn full" data-file>Download the file</button></li></ol>
<p class="small"><span data-ran></span> To see a message right away, start it by hand once from the Actions tab.</p><p class="small"><b>To stop, delete the file.</b> Nothing about you comes here: it's your repo, GitHub runs it, and there's no list with your name on it.</p></div></form>
</div></div>
<div class="wrap pair"><div><h2>Or read along</h2><p class="lede">A feed for your reader. I add a version when I've looked at it, so it can be a few days late. I last looked on ${esc(looked)}.</p><p class="feeds"><a href="/integrations/changes.xml">All of them</a>${servers.filter((x) => x.feed).map((x) => `<a href="/integrations/${x.id}/changes.xml">${x.short}</a>`).join("")}</p></div><div><h2>Or let Guard do it</h2><p class="lede">Put <code>remember: ./${esc(s.file)}</code> in your rules. When a tool you allowed isn't the same anymore, you're asked before it runs.</p><a class="btn" href="/guard/">See Guard</a></div></div></main>
<script type="application/json" id="servers">${JSON.stringify({ version: VERSION, servers }).replace(/</g, "\\u003c")}</script>
<script type="module" src="/play/web/copy.mjs"></script><script type="module" src="/play/web/follow.mjs"></script>` };
}
