// What holds for every page outside the game, and the parts of the directory that do something: comparing, following, finding.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { build } from "../academy/web/build.mjs";
import { pair, versus } from "../academy/web/compare.mjs";
import { workflow } from "../academy/web/follow.mjs";
import { ABOUT } from "../integrations/board.mjs";
import { load } from "../integrations/matrix.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), out = mkdtempSync(join(tmpdir(), "omdb-site-")); build(out);
const read = (p) => readFileSync(join(out, p), "utf8"), { entries } = load();
const pages = readdirSync(out, { recursive: true }).filter((f) => f.endsWith("index.html") && !/^play\//.test(f));
const framed = (p) => /^embed\/.+/.test(p), slides = (p) => /^teach\/slides/.test(p); // one goes inside somebody else's page, the other fills a projector
const ours = pages.filter((p) => !framed(p) && !slides(p));
const data = (path, id) => JSON.parse(read(path).match(new RegExp(`id="${id}">([^<]+)<`))[1]);

test("every page outside the game has the same menu and the same footer, once", () => {
  const part = (p, tag) => read(p).match(new RegExp(`<${tag} class="omdb-[\\s\\S]*?</${tag}>`, "g")) ?? [];
  const bare = (s) => s.replace(' aria-current="page"', ""), menu = bare(part("integrations/index.html", "header")[0]), foot = part("integrations/index.html", "footer")[0];
  assert.ok(ours.length > 40, `${ours.length}`);
  for (const p of ours) {
    assert.deepEqual(part(p, "header").map(bare), [menu], p); assert.deepEqual(part(p, "footer"), [foot], p);
    assert.ok(read(p).includes('href="/play/web/chrome.css"'), p);
  }
});

test("search and AI search: one heading, a title and a description that fit, an address, a picture, and data that parses", () => {
  const titles = new Map();
  for (const p of ours) {
    const html = read(p), one = (re) => html.match(re)?.[1];
    assert.equal(html.match(/<h1/g)?.length, 1, `${p}: one h1`);
    if (html.includes('name="robots" content="noindex"')) continue;
    const title = one(/<title>([^<]+)</), about = one(/<meta name="description" content="([^"]+)"/);
    assert.ok(title.length >= 15 && title.length <= 75, `${p}: the title is ${title.length}`); assert.ok(!titles.has(title), `${p} has the title of ${titles.get(title)}`); titles.set(title, p);
    assert.ok(about.length >= 60 && about.length <= 175, `${p}: the description is ${about.length}`);
    assert.equal(one(/<link rel="canonical" href="([^"]+)"/), `https://overmydeadbot.com/${p.replace("index.html", "")}`, p);
    assert.ok(existsSync(join(out, one(/og:image" content="https:\/\/overmydeadbot\.com\/([^"]+)/))), `${p}: its picture is there`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]; assert.ok(ld.length, `${p}: no data`);
    for (const [, x] of ld) assert.doesNotThrow(() => JSON.parse(x), p);
    // An answer in the data that isn't on the page would be made for a machine only
    const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ");
    for (const [, x] of ld) for (const q of [JSON.parse(x)].flatMap((d) => d["@graph"] ?? d).filter((d) => d["@type"] === "FAQPage").flatMap((d) => d.mainEntity)) { assert.ok(text.includes(q.name), `${p}: ${q.name}`); assert.ok(text.includes(q.acceptedAnswer.text.replace(/<[^>]+>/g, "").slice(0, 60)), `${p}: the answer to ${q.name}`); }
  }
  const list = read("llms.txt"); for (const p of ["test/", "guard/", "integrations/", "integrations/compare/", "integrations/follow/"]) assert.ok(list.includes(`https://overmydeadbot.com/${p}`), p);
});

test("everything in the directory says who makes it, and somebody else's server says whose it isn't", () => {
  assert.deepEqual(Object.keys(ABOUT).sort(), entries.map((e) => e.id).sort());
  for (const e of entries) {
    const a = ABOUT[e.id]; assert.match(a.added, /^\d{4}-\d\d-\d\d$/);
    for (const k of ["site", "code"]) if (a[k]) assert.match(a[k], /^https:\/\//, e.id);
    if (e.kind === "server") assert.ok(["company", "own", "other"].includes(a.by), e.id);
    if (a.by === "other") assert.ok(a.not, e.id);
  }
});

test("comparing: only the same kind, the page's own answers, and nothing from an address gets in", () => {
  const cards = data("integrations/compare/index.html", "cards");
  for (const c of cards) { const [a, b] = pair(cards, c.id); assert.equal(a.id, c.id); assert.equal(b.kind, c.kind); assert.notEqual(b.id, c.id); const html = versus(a, b); assert.doesNotMatch(html, /undefined|\[object|NaN/); for (const x of [a, b]) assert.ok(html.includes(x.page)); }
  assert.deepEqual(pair(cards, "github-mcp", "grafana-mcp").map((c) => c.id), ["github-mcp", "grafana-mcp"]);
  assert.equal(pair(cards, "github-mcp", "claude-code")[1].kind, "server", "a server next to an app says nothing");
  assert.equal(pair(cards, "<img src=x>", "").length, 2); assert.ok(!versus(...pair(cards, "<img src=x>", "")).includes("src=x"));
  assert.ok(read("integrations/compare/index.html").includes(versus(...pair(cards))), "the first two are there without JavaScript");
  assert.doesNotMatch(JSON.stringify(cards), /"(score|grade|rating|winner)"/i);
});

test("the feeds: well formed, newest first, and an entry keeps its id", () => {
  const ids = (p) => [...read(p).matchAll(/<entry>.*?<id>([^<]+)<\/id>.*?<updated>([^<]+)</g)].map((m) => [m[1], m[2]]), all = ids("integrations/changes.xml");
  assert.ok(all.length >= 11); assert.equal(new Set(all.map((x) => x[0])).size, all.length); assert.deepEqual(all.map((x) => x[1]), all.map((x) => x[1]).sort().reverse());
  for (const id of ["github-mcp", "grafana-mcp"]) { assert.deepEqual(ids(`integrations/${id}/changes.xml`).map((x) => x[0]), all.map((x) => x[0]).filter((x) => x.includes(`:${id}/`))); for (const [, v] of read(`integrations/${id}/changes.xml`).matchAll(/#(v[\d.]+)"/g)) assert.ok(read(`integrations/${id}/index.html`).includes(`id="${v}"`), v); }
  const xml = read("integrations/changes.xml"); assert.doesNotMatch(xml, /&(?!amp;|lt;|gt;|quot;)/); assert.equal((xml.match(/<entry>/g) ?? []).length, (xml.match(/<\/entry>/g) ?? []).length);
});

const { servers, version } = data("integrations/follow/index.html", "servers");
const each = servers.flatMap((s) => ["mail", "chat"].flatMap((to) => ["day", "week", "month"].flatMap((every) => ["all", "acts"].map((what) => [s, { to, every, what, version }]))));
test("the alert file: every choice is a valid workflow that can only read, with no secret in it", () => {
  for (const [s, o] of each) {
    const w = parse(workflow(s, o)), steps = w.jobs.look.steps; assert.deepEqual(w.permissions, { contents: "read" }); assert.equal(w.on.schedule.length, 1); assert.match(w.on.schedule[0].cron, /^17 9 (\*|1) \* (\*|1)$/);
    assert.equal(steps.at(-1).if, "steps.look.outputs.count != '0'"); assert.equal(/CHAT_WEBHOOK/.test(JSON.stringify(steps)), o.to === "chat");
    for (const x of steps) if (x.uses) assert.match(x.uses, /^actions\/checkout@v\d+$/); assert.doesNotMatch(workflow(s, o), /gh[pousr]_|github_pat_|hooks\.slack|discord(app)?\.com\/api/);
  }
});

test("the alert file, run: quiet when nothing changed, says so when something did, and a server that doesn't start isn't quiet", { skip: spawnSync("jq", ["--version"]).status !== 0 && "no jq here" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "omdb-follow-")), bin = join(dir, "bin"), cli = join(ROOT, "dist", "cli.js"); mkdirSync(bin); mkdirSync(join(dir, "mcp"));
  const put = (name, body) => { writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`); chmodSync(join(bin, name), 0o755); };
  put("npx", `shift 2; exec "${process.execPath}" "${cli}" "$@"`); // npx -y overmydeadbot@<version> ...
  put("uvx", `exec "${process.execPath}" "${join(ROOT, "test", "guard", "fixture-server.mjs")}"`);
  put("curl", `cat message.json > sent.json`);
  const s = servers.find((x) => x.id === "grafana-mcp"), list = join(dir, "mcp", s.file), env = { PATH: `${bin}:${process.env.PATH}`, HOME: dir, CHAT_WEBHOOK: "nowhere", RUN: "the run" };
  const sh = (script) => spawnSync("bash", ["-e", "-c", script], { cwd: dir, encoding: "utf8", env: { ...env, GITHUB_OUTPUT: join(dir, "output"), GITHUB_STEP_SUMMARY: join(dir, "summary") } });
  const go = (to, what) => { writeFileSync(join(dir, "output"), ""); const steps = parse(workflow(s, { to, every: "week", what, version })).jobs.look.steps, look = sh(steps.find((x) => x.id === "look").run), n = Number(readFileSync(join(dir, "output"), "utf8").match(/count=(\d+)/)?.[1]); return { look, n, told: n ? sh(steps.at(-1).run) : undefined }; };
  assert.equal(sh(`npx -y overmydeadbot@${version} inspect --save mcp/${s.file} ${s.server}`).status, 0);
  assert.equal(go("mail", "all").n, 0);
  const saved = JSON.parse(readFileSync(list, "utf8")), without = (...names) => writeFileSync(list, JSON.stringify({ ...saved, tools: saved.tools.filter((t) => !names.includes(t.name)) }));
  without("delete_repo", "get_issue");
  const mail = go("mail", "all"); assert.equal(mail.n, 2); assert.equal(mail.told.status, 1, "a failed run is what GitHub mails about"); assert.match(mail.told.stdout, /fixture changed its tools: 2 new, 0 gone, 0 different\.\nNew: get_issue, delete_repo\nthe run/);
  const chat = go("chat", "acts"); assert.equal(chat.n, 1, "only the one that can change something"); assert.equal(chat.told.status, 0, chat.told.stderr); const sent = JSON.parse(readFileSync(join(dir, "sent.json"), "utf8")); assert.match(sent.text, /New: /); assert.equal(sent.text, sent.content); assert.deepEqual(sent.allowed_mentions, { parse: [] });
  without("get_issue"); assert.equal(go("chat", "acts").n, 0, "a new one that only reads isn't what you asked about");
  put("uvx", "exit 1"); assert.notEqual(go("mail", "all").look.status, 0);
});
