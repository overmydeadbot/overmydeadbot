// The teaching plans: every job is there, the minutes add up, and the page, the slides and docs/teaching/ all say the same thing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadMissions } from "../../academy/validate.mjs";
import { markdown, planOf, plans, slug } from "../../academy/teach/page.mjs";
import { build } from "../../academy/web/build.mjs";

const { missions } = loadMissions(), job = (id) => missions.find((m) => m.id === id);
const docs = fileURLToPath(new URL("../../docs/teaching/", import.meta.url)), read = (n) => readFileSync(join(docs, `${n}.md`), "utf8");
const files = readdirSync(docs).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const every = plans.people.flatMap((w) => plans.sessions.map((s) => [w, s, `${w.id}-${s.minutes}`]));

test("every plan: four different jobs that exist, and minutes that add up", () => {
  for (const w of plans.people) {
    assert.equal(new Set(w.jobs).size, 4, w.id);
    for (const id of w.jobs) assert.ok(job(id) && plans.jobs[id], `${w.id}: ${id}`);
  }
  assert.deepEqual(Object.keys(plans.jobs).filter((id) => !plans.people.some((w) => w.jobs.includes(id))), [], "no notes for a job nobody plays");
  for (const [w, s, key] of every) {
    const steps = planOf(w, s);
    assert.equal(steps.reduce((n, x) => n + x.min, 0), s.minutes, key);
    steps.forEach((x, i) => assert.equal(x.from, i ? steps[i - 1].from + steps[i - 1].min : 0, key));
    // One go, timed in the browser with a script, has to fit in its slot. Where it doesn't, the plan says where to stop
    for (const x of steps.filter((x) => x.press)) assert.ok(plans.jobs[x.id].solo <= x.min || (x.short && /Stop after/.test(x.press)), `${key}: ${x.id}`);
  }
});

test("what the plans say to press is really on the screen", () => {
  const shared = ["Turn on the light", "Look closer"];
  for (const [id, j] of Object.entries(plans.jobs)) {
    const m = job(id), said = [m.start_label, m.look_label, ...shared].filter(Boolean);
    for (const [, label] of j.press.matchAll(/[Pp]ress ((?:Send|Let|Turn|Open|See|Look|Start|Play) [^,.:]+?)(?= and | before | when | too|[,.:]|$)/g)) assert.ok(said.includes(label), `${id}: press ${label}`);
  }
});

test("docs/teaching: the table has the same jobs in the same order, and each job has its answer", () => {
  const rows = read("sessions").split("\n").filter((l) => l.includes("overmydeadbot.com/play/")).map((l) => [...l.matchAll(/\[([^\]]+)\]\(https:\/\/overmydeadbot\.com\/play\/([a-z0-9-]+)\//g)]);
  assert.deepEqual(rows.map((r) => r.map((x) => x[2])), plans.people.map((w) => w.jobs));
  for (const [, title, id] of rows.flat()) assert.equal(title, job(id).title);
  for (const s of plans.sessions) {
    const part = read("sessions").split(`## ${s.minutes} minutes`)[1].split("\n## ")[0];
    assert.deepEqual([...part.matchAll(/^\| (\d+) \|/gm)].map((x) => Number(x[1])), s.steps.map((x) => x.min), `${s.minutes} minutes`);
  }
  assert.deepEqual([...read("answers").matchAll(/^## (.+)$/gm)].map((x) => x[1]).sort(), Object.keys(plans.jobs).map((id) => job(id).title).sort());
});

test("docs/teaching: no job that isn't there, and every link and anchor leads somewhere", () => {
  const anchors = (t) => [...t.matchAll(/^#{1,3} (.+)$/gm)].map((x) => slug(x[1]));
  for (const [at, text] of [...files.map((n) => [docs, read(n)]), [join(docs, ".."), readFileSync(join(docs, "..", "teaching.md"), "utf8")]])
    for (const [, name, href] of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
      const play = href.match(/overmydeadbot\.com\/play\/([a-z0-9-]+)/)?.[1];
      if (play && !["workshop", "night"].includes(play)) assert.equal(job(play)?.title, name, href);
      if (/^https?:/.test(href)) continue;
      const [file, hash] = href.split("#");
      assert.ok(existsSync(join(at, file)), href);
      if (hash) assert.ok(anchors(readFileSync(join(at, file), "utf8")).includes(hash), href);
    }
});

test("the pages: every plan is in the HTML without a script, with its slides, and every anchor is there", (t) => {
  const out = mkdtempSync(join(tmpdir(), "omdb-teach-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  build(out);
  const page = (p) => readFileSync(join(out, p, "index.html"), "utf8"), home = page("teach");
  for (const [w, s, key] of every) {
    const plan = home.split(`id="${key}"`)[1]?.split("</article>")[0];
    assert.ok(plan && !/^[^>]*hidden/.test(plan), key);
    for (const x of planOf(w, s).filter((x) => x.press)) assert.ok(plan.includes(`href="/play/${x.id}/"`), `${key}: ${x.id}`);
    const slides = page(`teach/slides/${key}`);
    assert.equal(slides.match(/<section class="slide/g).length, slides.match(/<aside class="notes"/g).length, key);
    for (const x of planOf(w, s).filter((x) => x.press)) assert.ok(slides.includes(`href="/play/${x.id}/"`), `slides ${key}: ${x.id}`);
  }
  for (const p of ["", ...files.filter((n) => n !== "sessions")]) for (const [, to, hash] of page(join("teach", p)).matchAll(/href="(\/teach\/[^"#]*)?#([^"]+)"/g)) assert.ok(page(to ?? join("teach", p)).includes(`id="${hash}"`), `${p}: ${to ?? ""}#${hash}`);
  assert.match(page("academy"), /href="\/teach\/">Use it in a class/);
  // The two things a teacher has to know before counting on it
  assert.match(home, /no class has tried/);
  assert.match(home, /no accreditation/);
});

test("the Markdown reader: tables, lists, quotes, and nothing gets in as HTML", () => {
  assert.equal(markdown("# It's *one*\n\n1. **a**\n2. `b`"), '<h1 id="its-one">It\'s <i>one</i></h1>\n<ol start="1"><li><b>a</b></li><li><code>b</code></li></ol>');
  assert.match(markdown("| A | B |\n| --- | --- |\n|  |  |"), /<td data-l="A" class="blank"><\/td>/);
  assert.match(markdown("> one\n>\n> two"), /<blockquote><p>one<\/p>\n<p>two<\/p><\/blockquote>/);
  assert.match(markdown("[g](guide.md#two-goes) [m](../contributing/missions.md) <script>"), /href="\/teach\/guide\/#two-goes".+blob\/main\/docs\/contributing\/missions\.md".+&lt;script&gt;/);
});
