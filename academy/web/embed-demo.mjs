#!/usr/bin/env node
// Two websites on this computer, to see the game on a page that isn't ours:
//   node academy/web/embed-demo.mjs [port]      the game on http://127.0.0.1:<port>, somebody's article on http://localhost:<port + 1>
// The two addresses are different sites to a browser, so storage and messages behave the way they will out there.
// The game's site answers with the headers from embed-headers.mjs, the way Cloudflare would. None of this is published.
import { existsSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { weekly } from "../engine/weekly.mjs";
import { build } from "./build.mjs";
import { frameCode, letterCode, listenCode } from "./embed-code.mjs";
import { headersFor, RULES } from "./embed-headers.mjs";
import { MOVING } from "./embed-pages.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".json": "application/json" };
/** One file of the site, with the headers it would have: { status, headers, body }. */
export function answer(dir, path) {
  let f = join(dir, normalize(decodeURIComponent(path)));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
  if (!f.startsWith(dir) || !existsSync(f)) return { status: 404, headers: { "content-type": "text/plain" }, body: "Not here" };
  return { status: 200, headers: { "content-type": TYPES[extname(f)] ?? "application/octet-stream", ...headersFor(RULES, path) }, body: readFileSync(f) };
}
/** Somebody's article, with the job of the week, one job, and what goes in their newsletter. */
export function article(site, missions) {
  const one = missions.find((m) => m.id === "the-bank-calls"), week = missions.find((m) => m.id === weekly(missions).mission);
  const letter = letterCode({ title: week.title, about: week.about, play: `/play/${week.id}/`, picture: `/play/og/${week.id}.png`, site });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>What happens when your assistant says yes | The Harbor Letter</title>
<style>body{margin:0;background:#fff;color:#222;font:19px/1.65 Georgia,serif}main{max-width:720px;margin:0 auto;padding:40px 18px 80px}h1{font-size:40px;line-height:1.12}h2{margin-top:56px}.by{color:#666;font:15px/1.4 system-ui}pre{white-space:pre-wrap;background:#f3f3f3;padding:14px;font-size:14px}</style></head>
<body><main><p class="by">The Harbor Letter, a made-up newsletter for trying this out</p><h1>What happens when your assistant says yes</h1>
<p>An AI assistant that can read your mail and pay your bills also reads whatever other people put in front of it. The easiest way to see why that matters is to be in charge of one for a few minutes, so here's this week's.</p>
${frameCode({ what: MOVING[0], site })}
${listenCode(site)}
<h2>One we picked</h2><p>This one stays the same, because the article is about phone calls. It has the light bar.</p>
${frameCode({ what: one, look: "light", site })}
<h2>The same thing in our newsletter</h2><p>Mail doesn't run games, so subscribers get a picture that opens one.</p>
${letter.html}
<p>And in the plain text version:</p><pre>${letter.text}</pre>
</main></body></html>`;
}
const listen = (port, host, answer) => new Promise((ok, no) => { const s = createServer((req, res) => { const { status = 200, headers, body } = answer(new URL(req.url, "http://x").pathname); res.writeHead(status, { "cache-control": "no-store", ...headers }).end(body); }); s.once("error", no).listen(port, host, () => ok(s)); });
export async function demo(port = 4180) {
  const dir = mkdtempSync(join(tmpdir(), "omdb-embed-")), site = `http://127.0.0.1:${port}`;
  build(dir);
  const { missions } = await import(`file://${join(dir, "play/web/missions.mjs")}`);
  const game = await listen(port, "127.0.0.1", (p) => answer(dir, p)), page = await listen(port + 1, "127.0.0.1", (p) => (p === "/" ? { headers: { "content-type": TYPES[".html"] }, body: article(site, missions) } : { status: 404, headers: {}, body: "" }));
  return { dir, site, page: `http://localhost:${port + 1}/`, close: () => { game.close(); page.close(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = await demo(Number(process.argv[2]) || undefined);
  console.log(`${d.page}   the article\n${d.site}/embed/   where you get the code\n(Ctrl+C to stop)`);
}
