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
