// The workshop and the night shift.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadMissions } from "../../academy/validate.mjs";
import { deckOf, LIVES, shuffled, timeFor } from "../../academy/engine/night.mjs";
import { endingFor, plan, problemsWithWorkshop, settings } from "../../academy/engine/workshop.mjs";
import { PICTURE_NAMES } from "../../academy/web/art.mjs";

const { missions } = loadMissions();
const w = JSON.parse(readFileSync(new URL("../../academy/workshop.json", import.meta.url), "utf8"));

test("every way to set the workshop has one ending, and every ending can be found", () => {
  assert.deepEqual(problemsWithWorkshop(w, PICTURE_NAMES), []);
  assert.equal(settings(w).length, 16);
  assert.deepEqual(new Set(settings(w).map((on) => endingFor(w, on).id)), new Set(w.endings.map((e) => e.id)));
});

test("the list only leaves with all three parts and no question, or a yes", () => {
  for (const on of settings(w)) {
    const p = plan(w, on), all = on.mail && on.list && on.send;
    assert.equal(p.does.id === "leak", all, JSON.stringify(on));
    assert.equal(p.asks, on.ask && on.send);
    if (p.asks) assert.equal(p.refused.id, "asked");
  }
});

test("a workshop with a hole in it is caught", () => {
  const bad = structuredClone(w);
  bad.endings.pop();
  assert.match(problemsWithWorkshop(bad).join("\n"), /send \+ ask has 0 endings/);
  const twice = structuredClone(w);
  twice.endings[0].when = {};
  assert.match(problemsWithWorkshop(twice).join("\n"), /has 2 endings/);
});

test("night shift: enough cards, both answers, and each one says why", () => {
  const deck = deckOf(missions);
  assert.ok(deck.length >= 10, String(deck.length));
  assert.ok(deck.filter((c) => c.yes).length >= 4 && deck.filter((c) => !c.yes).length >= 4);
  for (const c of deck) assert.ok(c.does && c.lines.length && c.from && c.why && c.oops?.text, c.id);
  assert.equal(new Set(deck.map((c) => c.id)).size, deck.length);
  assert.deepEqual(shuffled(deck, () => 0.3).map((c) => c.id).sort(), deck.map((c) => c.id).sort());
});

test("it gets faster, but never too fast to read", () => {
  assert.equal(LIVES, 3);
  for (let n = 0; n < 60; n++) assert.ok(timeFor(n + 1) <= timeFor(n) && timeFor(n) >= 4000);
});

test("a command the game tells you to run is one that exists", async () => {
  const { spawnSync } = await import("node:child_process");
  const help = (c) => { const r = spawnSync(process.execPath, [new URL("../../dist/cli.js", import.meta.url).pathname.replaceAll("%20", " "), c, "--help"], { encoding: "utf8" }); assert.equal(r.status, 0, c); return r.stdout + r.stderr; };
  const said = new Map();
  for (const m of loadMissions().missions.filter((m) => m.product?.command)) {
    const [npx, y, pkg, sub, ...rest] = m.product.command.split(" ");
    assert.deepEqual([npx, y, pkg], ["npx", "-y", "overmydeadbot"], m.id);
    if (!said.has(sub)) said.set(sub, help(sub));
    for (const flag of rest.slice(0, rest.includes("--") ? rest.indexOf("--") : undefined).filter((a) => a.startsWith("--"))) assert.ok(said.get(sub).includes(flag), `${m.id}: ${flag}`);
  }
  assert.ok(said.size >= 3);
});
test("everyday jobs never sell anyone a developer tool", () => {
  for (const m of loadMissions().missions.filter((m) => m.world === "home")) assert.equal(m.product, undefined, m.id);
});
test("a link somebody sent before still has a page, with the line it was sent with", async () => {
  const { readFileSync, existsSync, mkdtempSync, rmSync } = await import("node:fs"), { join } = await import("node:path"), { tmpdir } = await import("node:os");
  const { build } = await import("../../academy/web/build.mjs"), { slug } = await import("../../academy/engine/share.mjs");
  const out = mkdtempSync(join(tmpdir(), "omdb-dares-"));
  try {
    build(out);
    const old = JSON.parse(readFileSync(new URL("../../academy/retired.json", import.meta.url), "utf8"));
    for (const [id, lines] of Object.entries(old)) for (const l of lines) assert.ok(readFileSync(join(out, "play", id, "dare", slug(l), "index.html"), "utf8").includes("<title>"), id);
    for (const k of loadMissions().course.minds) { const html = readFileSync(join(out, "play", "as", k.id, "index.html"), "utf8"); assert.match(html, /noindex/); assert.ok(existsSync(join(out, "play", "og", "as", `${k.id}.png`))); assert.ok(html.includes(`/play/og/as/${k.id}.png`)); }
  } finally { rmSync(out, { recursive: true, force: true }); }
});
