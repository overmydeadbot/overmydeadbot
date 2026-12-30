// A link to a job, pasted on a line of its own, turns into the job. WordPress does the work; these are the two things it reads.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../../academy/web/build.mjs";
import { SITE } from "../../academy/web/embed-code.mjs";
import { loadMissions } from "../../academy/validate.mjs";

const { course, missions } = loadMissions(), out = mkdtempSync(join(tmpdir(), "omdb-oembed-test-"));
after(() => rmSync(out, { recursive: true, force: true }));
build(out, { counts: true });
const read = (f) => readFileSync(join(out, f), "utf8"), ids = ["weekly", "today", ...course.worlds.map((w) => w.id), ...missions.map((m) => m.id)];
const TAG = /<link rel="alternate" type="application\/json\+oembed" href="https:\/\/overmydeadbot\.com(\/embed\/oembed\/([a-z0-9-]+)\.json)">/g;

/** What WordPress does to a frame from a site it doesn't know: wp_filter_oembed_result() in wp-includes/embed.php, written again here. */
export function wordpress(html) {
  const OK = ["src", "width", "height", "frameborder", "marginwidth", "marginheight", "scrolling", "title"];
  const clean = html.replace(/<(\/?)([a-z]+)([^>]*)>/g, (all, end, tag, rest) => (["a", "blockquote", "iframe"].includes(tag) ? `<${end}${tag}${[...rest.matchAll(/ ([a-z]+)="([^"]*)"/g)].filter(([, k]) => OK.includes(k)).map(([x]) => x).join("")}>` : ""));
  const frame = clean.match(/<iframe.*?><\/iframe>/s)?.[0];
  return frame && frame.replace(/ src="([^"]*)"/, (_, u) => ` src="${u}#?secret=abc123" data-secret="abc123"`).replace("<iframe", '<iframe class="wp-embedded-content" sandbox="allow-scripts" security="restricted"');
}

test("every job has the link and the file, and they agree", () => {
  assert.deepEqual(readdirSync(join(out, "embed", "oembed")).sort(), ids.map((id) => `${id}.json`).sort());
  for (const id of ids) {
    const head = read(`play/${id}/index.html`).split("</head>")[0], tags = [...head.matchAll(TAG)];
    assert.equal(tags.length, 1, id); assert.equal(tags[0][2], id);
    assert.ok(Buffer.byteLength(head) < 150 * 1024, "WordPress only reads the first 150 KB");
    const j = JSON.parse(read(tags[0][1].slice(1)));
    assert.deepEqual([j.version, j.type, j.width, j.height], ["1.0", "rich", 720, 720]);
    assert.ok(existsSync(join(out, j.thumbnail_url.replace(SITE, ""))), j.thumbnail_url);
    const f = wordpress(j.html);
    assert.ok(f?.includes(`src="${SITE}/embed/${id}/#?secret=abc123"`), f); assert.match(f, /width="100%" height="720"/);
    assert.ok(existsSync(join(out, "embed", id, "index.html")));
  }
});

test("pages that aren't one job stay plain links", () => {
  const dare = readdirSync(join(out, "play", "the-bank-calls", "dare"))[0];
  for (const f of ["play/", "play/night/", "play/inspector/", `play/the-bank-calls/dare/${dare}/`, "academy/", "embed/"]) assert.doesNotMatch(read(`${f}index.html`), /json\+oembed/, f);
});

test("the page builder's own tools don't go on the site", () => assert.deepEqual(readdirSync(join(out, "play", "web")).filter((f) => /scorm|oembed/.test(f)), []));
