// /integrations/compare/: two of the same kind next to each other. A server next to a framework would say nothing, so that isn't offered.
import { join } from "node:path";
import { ABOUT, CONTROLS, counts, FROM, maker, says, weight } from "./board.mjs";
import { facts } from "./tools.mjs";
import { pair, versus } from "../academy/web/compare.mjs";

const STATUS = { "verified-local": ["ran", "I ran it"], "verified-fixtures": ["read", "I ran it with a stand-in"], partial: ["part", "Partly"], experimental: ["part", "Not proven yet"], "native-enough": ["part", "It has its own, and that's enough"], unsupported: ["none", "Doesn't work"], "needs-credentials": ["none", "Needs a key"], blocked: ["none", "Blocked"], "not-applicable": ["none", "Doesn't apply"] };

/** Everything the comparison shows about one entry. `html` turns our `code` and [links](...) into safe markup. */
export const cardOf = (e, { dir, repo, logo, html }) => {
  const run = (r) => ({ w: STATUS[r.status][0], says: STATUS[r.status][1], note: r.note }), own = Object.entries(e.versions).filter(([k]) => k !== "overmydeadbot").slice(0, 1).map(([, v]) => v)[0];
  const c = e.page?.controls;
  return {
    id: e.id, name: e.name, short: e.name.replace(/'s MCP server$/, ""), kind: e.kind, logo: logo(e.id), maker: maker(e.id), site: ABOUT[e.id].site, code: ABOUT[e.id].code,
    checked: e.verified, version: own ? `Version ${own}` : "Only its settings file", page: e.page ? `/integrations/${e.id}/` : `${repo}/tree/main/integrations/${e.id}`, own: !!e.page,
    ...(e.page?.tools ? { tools: counts(facts(join(dir, e.id))) } : {}),
    ...(c ? { controls: Object.fromEntries(Object.entries(CONTROLS).map(([k, label]) => [k, { label, w: weight(c[k]), has: says(c[k]), says: html(c[k].says), from: FROM[c[k].from] }])) } : {}),
    native: html(e.native), guard: run(e.guard), test: run(e.test), limits: e.limits.slice(0, 3).map(html),
  };
};
export const comparable = (apps) => apps.filter((a) => ABOUT[a.id]?.made && ["app", "server", "framework"].includes(a.kind));

export function comparePage(apps, tools) {
  const order = ["github-mcp", "grafana-mcp", "product-hunt-mcp"], place = (a) => (order.includes(a.id) ? order.indexOf(a.id) : 9);
  const cards = comparable(apps).sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name)).map((a) => cardOf(a, tools)), [a, b] = pair(cards);
  return { path: "integrations/compare/", title: "Compare MCP servers, AI apps and frameworks | Over My Dead Bot", about: "Put two MCP servers, AI apps or frameworks next to each other: what an agent could do with each, what it can hold back by itself, and what I ran.", main: `<main class="ip"><div class="wrap opening"><p class="small"><a href="/integrations/">Integrations</a> / Compare</p><h1>Put two side by side.</h1><p class="lede">What your agent could do with each, and what each can hold back. It doesn't say which one is better.</p></div>
<div class="band"><div class="wrap" data-compare><div class="two" hidden><label>This <select></select></label><label>and this <select></select></label><button type="button" class="btn" data-link aria-live="polite">Copy the link</button></div><div data-out>${versus(a, b)}</div>
<p class="legend4"><span data-w="ran">I ran it</span><span data-w="read">I read it, or ran it with a stand-in</span><span data-w="part">Partly</span><span data-w="none">Not found, or doesn't apply</span></p>
<p class="small">Not found means I looked. It can still be there. None of this says something is safe. <a href="${tools.repo}/issues/new?template=integration.yml">Something wrong? Tell me and I'll fix it.</a></p></div></div></main>
<script type="application/json" id="cards">${JSON.stringify(cards).replace(/</g, "\\u003c")}</script>
<script type="module" src="/play/web/compare.mjs"></script>` };
}
