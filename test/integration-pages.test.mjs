// The optional "page" in an integration.json: what's wrong with one, the README written from it, and the page on the site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../academy/web/build.mjs";
import { load, problems, ROOT, stale } from "../integrations/matrix.mjs";

const { entries } = load();
const withPage = entries.filter((e) => e.page);
const good = entries.find((e) => e.id === "mcp-memory-service");
const site = mkdtempSync(join(tmpdir(), "omdb-pages-"));
build(site);
test.after(() => rmSync(site, { recursive: true, force: true }));
const html = (id) => readFileSync(join(site, "integrations", id, "index.html"), "utf8");
const bare = (s) => { for (let was; was !== s; ) { was = s; s = s.replace(/<[^>]+>/g, ""); } return s; };
const plain = (s) => bare(s).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

test("a page is optional, and a mistake in one names the file and the field", () => {
  const wrong = (change, entry = {}) => problems({ ...good, ...entry, page: { ...good.page, ...change } }, good.id).join("\n");
  assert.equal(wrong({}), "");
  const { page: _, ...without } = good;
  assert.deepEqual(problems(without, good.id), []);
  const missing = (field) => { const { [field]: _, ...page } = good.page; return problems({ ...good, page }, good.id).join("\n"); };
  assert.equal(missing("undo"), 'integrations/mcp-memory-service/integration.json: "page.undo" is missing');
  assert.equal(missing("contribution"), "");
  assert.match(wrong({ title: "Short" }), /"page\.title" is 5 characters\. A search result shows 20 to 70/);
  assert.match(wrong({ setup: [{ do: "x" }, { code: ["y"] }] }), /"page\.setup" number 2 "do" is missing/);
  assert.match(wrong({ setup: [{ do: "x", file: "nope.yaml" }] }), /"page\.setup" number 1 "file" names nope\.yaml, and it isn't in this folder/);
  assert.match(wrong({ setup: [{ do: "x", code: ["y"], lang: "cobol" }] }), /"lang" is "cobol"/);
  assert.match(wrong({ problem: ["See [this](docs/guard.md)."] }), /"page\.problem" number 1 has a link to "docs\/guard\.md"\. Use the full address/);
  assert.match(wrong({ problem: ["See [this](javascript:alert)."] }), /Use the full address/);
  assert.match(wrong({ job: { id: "no-such-job", why: "x" } }), /"page\.job" "id" is "no-such-job", and there's no such job/);
  assert.match(wrong({ contribution: { url: "http://x.y", text: "x" } }), /"page\.contribution" "url" needs a full address/);
  assert.match(wrong({ trouble: [{ see: "x" }] }), /"page\.trouble" number 1 "do" is missing/);
  assert.match(wrong({ worked: [["only one"]] }), /"page\.worked" number 1 needs two texts/);
  assert.match(wrong({ titel: "x" }), /"page\.titel" isn't a field I know/);
  assert.match(wrong({}, { native: "[here](/x)" }), /"page" needs a good "native" too/);
  const no = { status: "not-applicable", note: "x" };
  assert.match(wrong({}, { guard: no, test: no }), /"page" needs a guard or a test that ran/);
  assert.match(problems({ ...good, page: "yes" }, good.id).join(), /"page" needs to be an object/);
});

test("the READMEs with a page are the ones written from integration.json", () => {
  assert.ok(withPage.length >= 3);
  assert.deepEqual(stale(entries).map(([name]) => name), [], "Run: node integrations/matrix.mjs");
});

test("only a folder with a page gets one on the site, and the table links to it", () => {
  const dirs = readdirSync(join(site, "integrations")).filter((f) => statSync(join(site, "integrations", f)).isDirectory());
  assert.deepEqual(dirs.sort(), [...withPage.map((e) => e.id), "compare", "follow"].sort());
  const table = readFileSync(join(site, "integrations", "index.html"), "utf8");
  for (const e of entries) assert.ok(table.includes(e.page ? `<h3><a href="/integrations/${e.id}/">` : `/tree/main/integrations/${e.id}">`), e.id);
});

for (const e of withPage)
  test(`/integrations/${e.id}/ says everything, with JavaScript off too`, () => {
    const page = html(e.id), text = plain(page);
    assert.ok(page.includes(`<link rel="canonical" href="https://overmydeadbot.com/integrations/${e.id}/">`));
    assert.match(page, new RegExp(`<title>${e.page.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( \\| Over My Dead Bot)?</title>`));
    assert.equal(page.match(/<h1/g).length, 1);
    assert.ok(text.includes(`${e.name} is somebody else's project. This page is independent and not official`));
    assert.ok(text.includes(`Last checked ${e.verified}`));
    const bare = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`/g, "");
    for (const s of [...e.limits, ...e.page.problem, e.native, ...e.page.trouble.map((t) => t.do)]) assert.ok(text.includes(bare(s)), `missing: ${s}`);
    for (const s of [...e.page.setup, ...(e.page.more ?? []).flatMap((m) => m.steps), ...e.page.undo]) {
      if (s.code) assert.ok(text.includes(s.code.join("\n")), `the code isn't whole: ${s.code[0]}`);
      if (s.lang === "json") assert.doesNotThrow(() => JSON.parse(s.code.join("\n")), s.do);
      if (s.file) assert.ok(text.includes(readFileSync(join(ROOT, "integrations", e.id, s.file), "utf8").trim()), s.file);
    }
    assert.ok(!page.includes('class="copy"'), "the copy buttons come from the script, so there's no dead one without it");
    assert.ok(existsSync(join(site, "play", "web", "copy.mjs")));
    assert.ok(existsSync(join(site, "play", e.page.job.id, "index.html")), "the job is on the site");
    for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(page.includes(`id="${id}"`), `#${id}`);
  });

test("a file named in a page is on it word for word", () => {
  for (const e of withPage) {
    const text = plain(html(e.id));
    for (const s of [...e.page.setup, ...(e.page.more ?? []).flatMap((m) => m.steps)])
      if (s.file) assert.ok(text.includes(readFileSync(join(ROOT, "integrations", e.id, s.file), "utf8").trimEnd()), `${e.id}: ${s.file}`);
  }
});
