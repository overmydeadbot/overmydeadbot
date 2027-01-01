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
import { bragsOf, slug } from "../../academy/engine/share.mjs";
import { resolve } from "../../academy/engine/seed.mjs";
import { build } from "../../academy/web/build.mjs";
import { playMission } from "../../dist/play/cli.js";

const { course, missions } = loadMissions();
const cli = fileURLToPath(new URL("../../dist/cli.js", import.meta.url));

/** Types what someone playing it perfectly would type. */
function typist(m, d) {
  let shown = "", item = -1, looked = false;
  const at = (xs, id) => String(xs.findIndex((x) => x.id === id) + 1), path = [...(d.path ?? [])], limits = ["cap", "ask"];
  const moves = m.kind === "plan" ? m.cards.filter((c) => c.start !== d.places[c.id]).map((c) => `${at(m.cards, c.id)} ${String.fromCharCode(96 + Number(at(m.slots, d.places[c.id])))}`) : [];
  const answer = {
    grant: () => at(m.levels, d.levels[m.items[++item].id]),
    spend: () => { const k = limits.shift(); return at(m.limits[k].options, d[k]); },
    redact: () => d.hidden.map((id) => at(m.lines, id)).join(" "),
    judge: () => (looked = !looked) ? "?" : at(m.choices, m.items[++item].answer),
    find: (q) => (/You have \d+ pins/.test(q) ? d.pins.map((id) => at(m.papers.flatMap((p) => p.lines).filter((l) => l.id), id)).join(" ") : at(m.choices, d.verdict)),
    plan: () => moves.shift() ?? "",
    crew: (q) => (/to start/.test(q) ? "" : at(m.bins, d.to[m.tasks[++item].id])),
    watch: () => { const last = shown.slice(shown.lastIndexOf("Pim: ")), l = m.lines.find((x) => x.from === "pim" && last.startsWith(`Pim: ${x.text}\n`) && (!x.code || last.includes(x.code))); return d.held.includes(l.id) ? "s" : ""; },
    talk: () => String(path.shift() + 1),
  };
  return {
    out: (s) => (shown += s),
    text: () => shown,
    ask: async (prompt) => {
      if (!/look closer/.test(prompt)) return answer[m.kind](prompt);
      const box = shown.slice(shown.lastIndexOf("┌ "));
      return (m.steps ?? m.offers).find((s) => s.question && box.includes(s.question.ask) && s.question.lines.every(([k, v]) => box.includes(`${k}: ${v}\n`))).harm ? "n" : "y";
    },
  };
}

for (const m of missions)
  test(`${m.id} in a terminal: played well, it scores 100`, async () => {
    const written = resolve(m), io = typist(written, bestOf(written));
    assert.equal(await playMission(m, io), 100);
    // A conversation ends with its own title, everything else with the mission's best ending
    if (m.kind !== "talk") assert.ok(io.text().includes(m.endings.perfect));
    assert.ok(io.text().includes(m.takeaway) && io.text().includes(m.brag));
    assert.doesNotMatch(io.text(), /undefined|\[object|\x1b/);
  });

test("play without a terminal says where to go", () => {
  const go = (...a) => spawnSync(process.execPath, [cli, "play", ...a], { encoding: "utf8", input: "" });
  assert.deepEqual([go().status, go("who-said-that").status, go("nope").status, go("list").status, go("--help").status], [1, 1, 2, 0, 0]);
  assert.match(go("who-said-that").stderr, /overmydeadbot\.com\/play\/who-said-that\//);
  assert.equal(go("list").stdout.split("\n").filter((l) => l.startsWith("  ")).length, missions.length);
});

test("the pages: one for each mission, every local link leads somewhere, nothing left unfilled", (t) => {
  const out = mkdtempSync(join(tmpdir(), "omdb-pages-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const made = build(out);
  const pages = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html"));
  assert.equal(made.missions, missions.length);
  for (const m of missions) for (const p of ["", "done/", "dare/done/", ...bragsOf(m).map((l) => `dare/${slug(l)}/`)]) assert.ok(existsSync(join(out, "play", m.id, p, "index.html")), `${m.id}/${p}`);
  for (const p of ["", "today/", "night/", "workshop/", "done/", ...course.worlds.map((w) => `${w.id}/`)]) assert.ok(existsSync(join(out, "play", p, "index.html")), p);
  const known = new Set(["/", "/badges/", "/avatar.png", "/cf.js"]);
  for (const p of pages) {
    const html = readFileSync(join(out, p), "utf8");
    assert.doesNotMatch(html, /undefined|\[object|NaN/, p);
    assert.match(html, /<meta property="og:image" content="https:\/\/overmydeadbot\.com\/play\/og\/(?:dare\/|as\/)?[a-z0-9-]+\.png">/, p);
    assert.ok(existsSync(join(out, html.match(/og:image" content="https:\/\/overmydeadbot\.com\/([^"]+)/)[1])), `${p}: its picture is there`);
    for (const [, link] of html.matchAll(/(?:href|src)="(\/[^"#?]*)[^"]*"/g)) if (!known.has(link)) assert.ok(existsSync(join(out, link.endsWith("/") ? `${link}index.html` : link)), `${p} links to ${link}`);
    for (const [, path] of html.matchAll(/overmydeadbot\/overmydeadbot\/(?:blob|tree)\/main\/([^"#]+)/g)) assert.ok(existsSync(fileURLToPath(new URL(`../../${path}`, import.meta.url))), `${p} links to ${path}`);
  }
});
