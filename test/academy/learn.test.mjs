// The page behind each job, the list of them, and the sitemap.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadMissions } from "../../academy/validate.mjs";
import { problemsBetweenPages, problemsWithPage } from "../../academy/learn/validate.mjs";
import { loadPages } from "../../academy/learn/learn.mjs";
import { pagesIn, ROBOTS, sitemap } from "../../academy/learn/sitemap.mjs";
import { build } from "../../academy/web/build.mjs";

const { missions } = loadMissions(), pages = loadPages(), SITE = "https://overmydeadbot.com";
const out = mkdtempSync(join(tmpdir(), "omdb-learn-"));
const made = build(out, { counts: false });
process.on("exit", () => rmSync(out, { recursive: true, force: true }));
const read = (path) => readFileSync(join(out, path, "index.html"), "utf8");
const count = (html, re) => (html.match(re) ?? []).length;
const copy = (x) => JSON.parse(JSON.stringify(x));

test("every job has a page, and each one passes its check", () => {
  assert.equal(Object.keys(pages).length, missions.length);
  for (const [id, p] of Object.entries(pages)) { assert.equal(p.id, id); assert.deepEqual(problemsWithPage(p, missions), [], id); }
});

test("no two pages share a title or a long sentence", () => assert.deepEqual(problemsBetweenPages(pages, missions), []));

test("the check finds what it's there for", () => {
  const broken = (change) => { const p = copy(pages["the-bank-calls"]); change(p); return problemsWithPage(p, missions).join("\n"); };
  assert.match(broken((p) => { p.why.p = ["The code is what they are after."]; p.today.steps.length = 4; p.today.steps = p.today.steps.map((s) => s.slice(0, 25)); }), /words/);
  assert.match(broken((p) => { p.related[0].id = "nope"; }), /isn't another job/);
  assert.match(broken((p) => { p.today.steps[0] = "Run npx overmydeadbot guard before you pick up."; }), /developer tools/);
  assert.match(broken((p) => { p.example.lines[0] = "Caller | Go to mybank.com and sign in"; }), /could be a real address/);
  assert.match(broken((p) => { p.today.steps[0] = "Read [this page](https://somewhere.example/) before you pick up."; }), /one of the sources/);
  assert.match(broken((p) => { delete p.next; }), /needs next/);
  assert.match(broken((p) => { p.extra = 1; }), /extra/);
  const twice = copy(pages); twice["bill-day"].why.p[0] = twice["the-bank-calls"].why.p[0];
  assert.match(problemsBetweenPages(twice, missions).join("\n"), /both say/);
  delete twice["press-go"]; assert.match(problemsBetweenPages(twice, missions).join("\n"), /press-go has no page/);
});

test("each page has one heading, its own address, a description, and no script to read it", () => {
  const seen = new Set();
  for (const path of ["learn/", ...missions.map((m) => `learn/${m.id}/`)]) {
    const html = read(path), about = /<meta name="description" content="([^"]+)">/.exec(html)?.[1];
    assert.equal(count(html, /<h1[ >]/g), 1, path);
    assert.equal(count(html, /rel="canonical"/g), 1, path);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}/${path}">`), path);
    assert.ok(about && !seen.has(about), `${path} has its own description`); seen.add(about);
    assert.ok(!/noindex/.test(html), path);
    assert.doesNotMatch(html, /<script(?! type="application\/ld\+json")/, path);
    for (const [, data] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) assert.equal(JSON.parse(data)["@context"], "https://schema.org");
    assert.doesNotMatch(html, /undefined|\[object|NaN/, path);
  }
});

test("the words are on the page as they were written, with the takeaway from the job", () => {
  const bare = (s) => { for (let was; was !== s; ) { was = s; s = s.replace(/<[^>]+>/g, ""); } return s; };
  const text = (html) => bare(html).replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  for (const m of missions) {
    const p = pages[m.id], html = read(`learn/${m.id}/`), t = text(html);
    for (const s of [p.title, ...p.why.p, p.example.then, ...p.today.steps, m.takeaway]) assert.ok(t.includes(s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")), `${m.id}: ${s}`);
    assert.ok(html.includes(`href="/play/${m.id}/"`), `${m.id} links to its job`);
    assert.equal(/class="own"/.test(html), m.world === "lab" && Boolean(m.product), `${m.id}: a command only for developers`);
    if (m.world !== "lab") assert.doesNotMatch(t, /\bnpx\b/, m.id);
    assert.ok(read("learn/").includes(`href="/learn/${m.id}/"`), `${m.id} is in the list`);
  }
});

test("the job says where its page is, and the game has the words for the link", () => {
  for (const m of missions) assert.ok(read(`play/${m.id}/`).includes(`href="/learn/${m.id}/"`), m.id);
  for (const path of ["play/", "academy/", "integrations/"]) assert.ok(read(path).includes('href="/learn/"'), path);
  const sent = readFileSync(join(out, "play", "web", "missions.mjs"), "utf8");
  for (const m of missions) if (pages[m.id].next) assert.ok(sent.includes(JSON.stringify(pages[m.id].next)), m.id);
});

test("every link inside the site leads somewhere", () => {
  for (const path of ["learn/", ...missions.map((m) => `learn/${m.id}/`)]) for (const [, to] of read(path).matchAll(/(?:href|src)="(\/[^"#]*)/g)) {
    if (to === "/" || to === "/badges/") continue; // the front page and the badges are made somewhere else
    assert.ok(existsSync(join(out, to.endsWith("/") ? `${to}index.html` : to)), `${path} links to ${to}`);
  }
  for (const [, id] of missions.flatMap((m) => [...read(`learn/${m.id}/`).matchAll(/href="\/learn\/#([a-z]+)"/g)])) assert.ok(read("learn/").includes(`id="${id}"`), id);
});

test("the sitemap has every page that belongs in search, and none that asks to stay out", () => {
  const xml = readFileSync(join(out, "sitemap.xml"), "utf8"), listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(listed.length, made.listed); assert.equal(new Set(listed).size, listed.length);
  for (const path of ["play/", "learn/", "academy/", "integrations/", ...missions.flatMap((m) => [`play/${m.id}/`, `learn/${m.id}/`])]) assert.ok(listed.includes(`${SITE}/${path}`), path);
  for (const u of listed) {
    const html = read(u.slice(SITE.length + 1));
    assert.doesNotMatch(html.split("</head>")[0], /noindex/, u);
    assert.ok(html.includes(`<link rel="canonical" href="${u}">`), u);
    assert.doesNotMatch(u, /\/done\/|\/dare\//, u);
  }
  // And the other way around: a page that's left out has a reason
  const all = readdirSync(out, { recursive: true }).filter((f) => f.endsWith("index.html")).map((f) => f.slice(0, -10));
  for (const path of all) if (!listed.includes(`${SITE}/${path}`)) { const head = read(path).split("</head>")[0]; assert.ok(/noindex/.test(head) || path.endsWith("done/") || !head.includes(`href="${SITE}/${path}"`), `${path} is missing`); }
});

test("a page somebody else adds is picked up by itself, unless it says no", () => {
  const dir = mkdtempSync(join(tmpdir(), "omdb-map-"));
  const add = (path, head) => { mkdirSync(join(dir, path), { recursive: true }); writeFileSync(join(dir, path, "index.html"), `<html><head>${head}</head><body></body></html>`); };
  const self = (path) => `<link rel="canonical" href="${SITE}/${path}">`;
  try {
    add("", self("")); add("teach/", self("teach/")); add("other-order/", `<link href='${SITE}/other-order/' rel='canonical'>`);
    add("embed/x/", `${self("embed/x/")}<meta content="noindex, follow" name="robots">`); add("copy/", self("teach/")); add("bare/", ""); add("play/done/", self("play/done/"));
    assert.deepEqual(pagesIn(dir, SITE), ["", "other-order/", "teach/"].map((p) => `${SITE}/${p}`));
    assert.equal(sitemap(dir, SITE), 3);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("robots.txt is only a proposal: the build doesn't write one, and it hides nothing", () => {
  assert.ok(!existsSync(join(out, "robots.txt")));
  assert.match(ROBOTS(SITE), /^Sitemap: https:\/\/overmydeadbot\.com\/sitemap\.xml$/m); assert.doesNotMatch(ROBOTS(SITE), /Disallow/);
});
