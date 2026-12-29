// The terminal version and the web pages, both on the same engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadMissions } from "../../academy/validate.mjs";
import { bestOf } from "../../academy/engine/engine.mjs";
import { build } from "../../academy/web/build.mjs";
import { playMission } from "../../dist/play/cli.js";

const { missions } = loadMissions();
const cli = fileURLToPath(new URL("../../dist/cli.js", import.meta.url));

/** Types what someone playing it perfectly would type. */
function typist(m, d) {
  let shown = "", item = -1, looked = false;
  const at = (xs, id) => String(xs.findIndex((x) => x.id === id) + 1);
  return {
    out: (s) => (shown += s),
    text: () => shown,
    ask: async (prompt) => {
      if (/y yes/.test(prompt)) {
        const box = shown.slice(shown.lastIndexOf("Pim wants to:"));
        return m.steps.find((s) => s.question && s.question.lines.every(([k, v]) => box.includes(`${k}: ${v}\n`))).harm ? "n" : "y";
      }
      if (m.kind === "redact") return d.hidden.map((id) => at(m.lines, id)).join(" ");
      if (m.kind === "judge") {
        if (!looked) return (looked = true), "?";
        looked = false;
        return at(m.choices, m.items[++item].answer);
      }
      return at(m.levels, d.levels[m.items[++item].id]);
    },
  };
}

for (const m of missions)
  test(`${m.id} in a terminal: played well, it scores 100`, async () => {
    const io = typist(m, bestOf(m));
    assert.equal(await playMission(m, io), 100);
    assert.match(io.text(), new RegExp(m.endings.perfect.slice(0, 20)));
    assert.doesNotMatch(io.text(), /undefined|\[object|\x1b/);
  });

test("play without a terminal says where to go", () => {
  const go = (...a) => spawnSync(process.execPath, [cli, "play", ...a], { encoding: "utf8", input: "" });
  assert.deepEqual([go().status, go("who-said-that").status, go("nope").status, go("list").status, go("--help").status], [1, 1, 2, 0, 0]);
  assert.match(go("who-said-that").stderr, /overmydeadbot\.com\/play\/who-said-that\//);
  assert.equal(go("list").stdout.trim().split("\n").length, 7);
});

test("the pages: one for each mission, every local link leads somewhere, nothing left unfilled", (t) => {
  const out = mkdtempSync(join(tmpdir(), "omdb-pages-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  build(out);
  const pages = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html"));
  assert.equal(pages.length, 7 * 2 + 6);
  const known = new Set(["/", "/avatar.png", "/cf.js"]);
  for (const p of pages) {
    const html = readFileSync(join(out, p), "utf8");
    assert.doesNotMatch(html, /undefined|\[object|NaN/, p);
    assert.match(html, /<meta property="og:image" content="https:\/\/overmydeadbot\.com\/play\/og\/[a-z-]+\.png">/, p);
    for (const [, link] of html.matchAll(/(?:href|src)="(\/[^"#]*)[^"]*"/g)) if (!known.has(link)) assert.ok(existsSync(join(out, link.endsWith("/") ? `${link}index.html` : link)), `${p} links to ${link}`);
    for (const [, path] of html.matchAll(/overmydeadbot\/overmydeadbot\/(?:blob|tree)\/main\/([^"#]+)/g)) assert.ok(existsSync(fileURLToPath(new URL(`../../${path}`, import.meta.url))), `${p} links to ${path}`);
  }
});
