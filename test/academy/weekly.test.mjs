// The job of the week: the same for everybody, from the date alone, and nothing odd about New Year.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadMissions } from "../../academy/validate.mjs";
import { changes, NOT_YET, ROTA, starts, until, weekly, weekNo } from "../../academy/engine/weekly.mjs";

const { course, missions } = loadMissions(), DAY = 864e5, at = (s) => Date.parse(s);
/** The ISO week, worked out another way: the week belongs to the year its Thursday is in. */
function iso(t) {
  const d = new Date(t), thursday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 4 - (d.getUTCDay() || 7))), y = thursday.getUTCFullYear();
  return `${y}-W${String(1 + Math.floor((thursday - Date.UTC(y, 0, 1)) / DAY / 7)).padStart(2, "0")}`;
}

test("it changes when the ISO week does, and never in between, for ten years", () => {
  assert.deepEqual(["2026-12-30", "2027-01-03", "2027-01-04", "2032-12-31", "2033-01-02"].map((d) => iso(at(d))), ["2026-W53", "2026-W53", "2027-W01", "2032-W53", "2032-W53"]);
  for (let t = at("2026-12-28T00:00:00Z"); t < at("2037-01-10"); t += DAY) {
    assert.equal(weekNo(t) === weekNo(t - 1), iso(t) === iso(t - 1), new Date(t).toISOString());
    assert.equal(weekNo(t), weekNo(t + DAY - 1), "the same all day");
  }
});

test("the last week of 2026 is week 53, and it runs into January", () => {
  const w = (s) => weekly(missions, { at: at(s) }).mission;
  assert.equal(w("2026-12-28T00:00:00Z"), "one-garden-hose");
  assert.equal(w("2026-12-31T23:59:59Z"), w("2027-01-01T00:00:00Z"));
  assert.equal(w("2027-01-03T23:59:59.999Z"), "one-garden-hose");
  assert.equal(w("2027-01-04T00:00:00Z"), "the-bank-calls");
  assert.equal(until(at("2026-12-30T12:00:00Z")), at("2027-01-04T00:00:00Z"));
  assert.equal(starts(weekNo(at("2026-12-30"))), at("2026-12-28T00:00:00Z"));
});

test("every job in the round comes up once before any comes back, everyday ones first", () => {
  assert.equal(new Set(ROTA).size, ROTA.length);
  assert.deepEqual([...ROTA, ...NOT_YET].sort(), missions.map((m) => m.id).sort(), "a new job has to go in one of the two lists");
  for (const round of [0, 1, 2]) assert.deepEqual(ROTA.map((_, i) => weekly(missions, { at: starts(round * ROTA.length + i) }).mission), ROTA);
  const worlds = ROTA.map((id) => missions.find((m) => m.id === id).world), first = (w) => worlds.indexOf(w), last = (w) => worlds.lastIndexOf(w);
  assert.ok(first("home") === 0 && last("home") < first("work") && last("work") < first("lab"));
});

test("one place at a time goes round inside that place", () => {
  for (const { id: place } of course.worlds) {
    const all = missions.filter((m) => m.world === place && m.id !== "final-review").map((m) => m.id);
    assert.deepEqual(all.map((_, i) => weekly(missions, { at: starts(all.length * 7 + i), place }).mission), all);
  }
});

test("everybody gets the same game, whatever their clock says about hours, and even before the first week", () => {
  for (let n = -60; n < 200; n++) {
    const a = weekly(missions, { at: starts(n) }), b = weekly(missions, { at: until(starts(n)) - 1 });
    assert.deepEqual(a, b);
    assert.ok(Number.isInteger(a.seed) && a.seed >= 0 && a.seed <= 4000);
    const m = missions.find((x) => x.id === a.mission);
    assert.equal(a.seed > 0, !!(m.draw || m.mix), "a job that can vary gets a number, the others don't need one");
  }
  // What the frame has is only a short list, and it has to come to the same thing
  const short = missions.map(({ id, world, draw, mix }) => ({ id, world, draw, mix }));
  for (let n = 0; n < 60; n++) assert.deepEqual(weekly(short, { at: starts(n) }), weekly(missions, { at: starts(n) }));
});

test("it says when it changes on the reader's own clock", () => {
  const t = at("2027-01-04T00:00:00Z");
  assert.equal(changes(t, "UTC"), "Monday at 12:00 AM");
  assert.equal(changes(t, "America/New_York"), "Sunday at 7:00 PM");
  assert.equal(changes(t, "Europe/Berlin"), "Monday at 1:00 AM");
});
