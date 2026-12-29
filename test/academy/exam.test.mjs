import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadMissions } from "../../academy/validate.mjs";
import { CERT_ID, certId, certOf, draw, issue, mark, paperOf, PLAIN, shown, skillsOf, standing } from "../../academy/engine/exam.mjs";
import { empty, restore } from "../../academy/engine/progress.mjs";
import { rng } from "../../academy/engine/seed.mjs";
import { webcrypto } from "node:crypto";
import { qr } from "../../academy/web/qr.mjs";
import { pdf } from "../../academy/web/pdf.mjs";
import { PICTURE_NAMES } from "../../academy/web/art.mjs";

globalThis.crypto ??= webcrypto; // every browser has it; Node 18 doesn't

const { course, missions } = loadMissions(), exams = JSON.parse(readFileSync(new URL("../../academy/exams.json", import.meta.url), "utf8")), Q = exams.questions;
const of = (id) => Q.filter((q) => q.track === id);
/** Somebody who did these jobs, with this score in each. */
const did = (worlds, best) => { const p = empty(); for (const m of missions) if (worlds.includes(m.world)) p.missions[m.id] = { best, runs: 1, perfect: best === 100, seen: [] }; return p; };
const right = (paper) => paper.map(({ id, order }) => { const q = Q.find((x) => x.id === id); return order.findIndex((n) => q.choices[n].good); });

test("every question is complete, and has one right answer", () => {
  assert.equal(new Set(Q.map((q) => q.id)).size, Q.length);
  for (const q of Q) {
    assert.ok(paperOf(course, q.track)?.skills?.[q.skill], `${q.id}: ${q.skill}`);
    assert.equal(q.choices.filter((c) => c.good).length, 1, q.id);
    assert.ok(q.choices.length >= 3 && q.choices.length <= 4, q.id);
    assert.ok(PICTURE_NAMES.includes(q.picture), `${q.id}: ${q.picture}`);
    assert.ok(missions.some((m) => m.id === q.mission), `${q.id}: ${q.mission}`);
    assert.ok(q.scene.length <= 130 && q.ask.length <= 150 && q.why.length <= 190, q.id);
    assert.ok(q.lines.length >= 1 && q.lines.every(([k, v]) => k.length <= 14 && v.length <= 70), q.id);
    for (const c of q.choices) assert.ok(c.text.length <= 90 && !/\b(first|second|third|last) (one|answer|choice|option)\b|all of the above|none of the above/i.test(c.text), `${q.id}: ${c.text}`);
    assert.ok(!/[“”]|—/.test(JSON.stringify(q)), `${q.id} has a long dash or curly quotes`);
  }
});
test("there are more questions than one paper uses, and picking the longest answer isn't a way through", () => {
  for (const p of course.papers.filter((x) => x.world)) {
    assert.ok(of(p.id).length > p.draw, p.id);
    const longest = of(p.id).filter((q) => q.choices.every((c) => c.good || c.text.length < q.choices.find((x) => x.good).text.length)).length;
    assert.ok(longest / of(p.id).length < p.pass / p.draw - 0.2, `${p.id}: ${longest} of ${of(p.id).length}`);
  }
});
test("a paper covers every skill, has no repeats, and isn't the same one twice", () => {
  for (const p of course.papers.filter((x) => x.world)) {
    const papers = Array.from({ length: 40 }, (_, i) => draw(course, p.id, Q, rng(i + 1)));
    for (const x of papers) {
      assert.equal(x.length, p.draw);
      assert.equal(new Set(x.map((q) => q.id)).size, p.draw);
      assert.deepEqual([...new Set(x.map(({ id }) => Q.find((q) => q.id === id).skill))].sort(), Object.keys(p.skills).sort());
      for (const { id, order } of x) assert.deepEqual([...order].sort(), Q.find((q) => q.id === id).choices.map((_, n) => n));
    }
    assert.ok(new Set(papers.map((x) => x.map((q) => q.id).join())).size > 30);
    const first = papers.flatMap((x) => right(x)); // the right answer isn't always in the same place
    for (const n of [0, 1, 2]) assert.ok(first.filter((a) => a === n).length > first.length * 0.15);
  }
});
test("what the player is sent never says which answer is right", () => {
  const x = draw(course, "home", Q, rng(3)), q = Q.find((y) => y.id === x[0].id), s = shown(q, x[0].order);
  assert.deepEqual(Object.keys(s).sort(), ["ask", "choices", "lines", "picture", "scene"]);
  assert.ok(s.choices.every((c) => typeof c === "string"));
  assert.ok(!JSON.stringify(s).includes(q.why));
});
test("marking: ten of twelve is a pass, nine isn't, and nothing strange counts as right", () => {
  const paper = draw(course, "home", Q, rng(5)), good = right(paper), wrong = (n) => good.map((a, i) => (i < n ? (a + 1) % 3 : a));
  assert.deepEqual([mark(course, "home", paper, good, Q).right, mark(course, "home", paper, good, Q).passed], [12, true]);
  assert.equal(mark(course, "home", paper, wrong(2), Q).passed, true);
  const nine = mark(course, "home", paper, wrong(3), Q);
  assert.deepEqual([nine.right, nine.passed, nine.missed.length], [9, false, 3]);
  for (const junk of [undefined, null, [], "0", good.map(String), good.map(() => -1), good.map(() => 99), good.map(() => 0.5), good.map(() => "__proto__")]) assert.equal(mark(course, "home", paper, junk, Q).right, 0);
  assert.equal(mark(course, "home", paper.slice(0, 11), good, Q).passed, false, "a short paper can't pass");
});
test("a job without a star isn't finished, and it's never held against what you already have", () => {
  const p = did(["home"], 80), one = missions.find((m) => m.world === "home").id;
  p.missions[one] = { ...p.missions[one], best: 60 };
  assert.deepEqual([standing(course, missions, p).home.finished, issue(course, missions, p, "2027-01-02").got], [false, []]);
  p.missions[one].best = 61;
  const got = issue(course, missions, p, "2027-01-02");
  assert.deepEqual(got.got, ["home-done"]);
  got.progress.missions[one].best = 0;
  assert.ok(issue(course, missions, got.progress, "2027-01-03").progress.certs["home-done"], "a certificate you have stays yours");
});
test("finished, ready and passed are three different things", () => {
  const none = standing(course, missions, empty());
  assert.ok(Object.values(none).every((s) => !s.finished && !s.ready && !s.passed));
  const poor = standing(course, missions, did(["home"], 61));
  assert.deepEqual([poor.home.finished, poor.home.ready, poor.home.passed], [true, false, false]);
  const ok = did(["home"], 80);
  assert.deepEqual([standing(course, missions, ok).home.ready, standing(course, missions, ok).home.passed], [true, false]);
  ok.exams.home = { right: 12, of: 12, day: "2027-01-02", passed: true, tries: 1, v: "x" };
  assert.equal(standing(course, missions, ok).home.passed, true);
  assert.equal(standing(course, missions, { ...did(["home"], 61), exams: ok.exams }).home.passed, false, "passing the paper doesn't make up for the jobs");
  delete ok.missions[missions.find((m) => m.world === "home").id];
  assert.equal(standing(course, missions, ok).home.passed, false, "nor for a job you never did");
});
test("the graduate needs all three, and the master needs 95 and the last paper", () => {
  const e = { right: 11, of: 12, day: "2027-01-02", passed: true, tries: 1, v: "x" }, all = did(["home", "work", "lab"], 90);
  all.exams = { home: e, work: e };
  assert.equal(standing(course, missions, all).graduate.passed, false);
  all.exams.lab = e;
  assert.deepEqual([standing(course, missions, all).graduate.passed, standing(course, missions, all).master.ready], [true, false]);
  const top = { ...did(["home", "work", "lab"], 95), exams: { ...all.exams } };
  assert.deepEqual([standing(course, missions, top).master.ready, standing(course, missions, top).master.passed], [true, false]);
  top.exams.master = { ...e, right: 18, of: 20 };
  assert.equal(standing(course, missions, top).master.passed, true);
  assert.equal(Object.keys(skillsOf(course, "graduate")).length, 12);
});
test("certificates are given once, keep their number, and survive being saved", () => {
  const p = did(["home"], 85), a = issue(course, missions, p, "2027-01-03");
  assert.deepEqual(a.got, ["home-done"]);
  assert.match(a.progress.certs["home-done"].id, CERT_ID);
  assert.deepEqual(issue(course, missions, a.progress, "2027-02-01").got, []);
  const b = issue(course, missions, { ...a.progress, exams: { home: { right: 10, of: 12, day: "2027-01-04", passed: true, tries: 2, v: exams.version } } }, "2027-01-04");
  assert.deepEqual(b.got, ["home"]);
  const back = restore(JSON.stringify(b.progress), missions);
  assert.deepEqual(back.certs, b.progress.certs);
  assert.deepEqual(back.exams, b.progress.exams);
  const c = certOf(course, missions, { ...b.progress, full: "Ana Sample" }, "home", exams.version);
  assert.deepEqual([c.name, c.average, c.right, c.of, c.jobs, c.checked], ["Ana Sample", 85, 10, 12, 10, undefined]);
  assert.equal(certOf(course, missions, b.progress, "work"), undefined);
  assert.equal(new Set(Array.from({ length: 500 }, () => certId())).size, 500);
});
test("a tampered save can't put anything odd on a certificate", () => {
  const p = restore(JSON.stringify({ v: 1, missions: {}, full: "<img src=x onerror=alert(1)>\u202eevil\u0000".repeat(4), exams: { home: { right: 99, of: 12, day: "x" }, "../x": { right: 1, of: 2, day: "2027-01-01" } }, certs: { home: { id: "javascript:alert(1)", day: "2027-01-01" }, work: { id: `omdb-${"a".repeat(16)}`, day: "2027-01-01", checked: "yes" } } }), missions);
  assert.ok(p.full.length <= 40 && !/[<>\u0000\u202e]/.test(p.full), p.full);
  assert.deepEqual(p.exams, {});
  assert.deepEqual(p.certs, { work: { id: `omdb-${"a".repeat(16)}`, day: "2027-01-01" } });
});
test("nothing about the certificates claims more than they are", () => {
  assert.match(PLAIN, /game/), assert.match(PLAIN, /isn't an accreditation/);
  for (const p of course.papers) assert.ok(!/accredited|licensed|recogni[sz]ed|industry|official|employer/i.test(JSON.stringify(p)), p.id);
});
test("a QR code has its three corners, and is the right size", () => {
  const g = qr("https://overmydeadbot.com/c/omdb-abcdefghijkmnpqr/");
  assert.equal(g.length, 33);
  for (const [x, y] of [[0, 0], [26, 0], [0, 26]]) for (let i = 0; i < 7; i++) assert.ok(g[y][x + i] && g[y + 6][x + i] && g[y + i][x] && g[y + i][x + 6]);
  assert.throws(() => qr("x".repeat(107)));
});
test("the PDF is one page, and its table of contents points at the right places", async () => {
  const blob = pdf({ jpeg: new Uint8Array([255, 216, 255, 217]), width: 10, height: 10, title: "A (tricky) \\ title", lines: ["Zoë O’Neill", "日本"], day: "2027-01-02", link: { url: "https://overmydeadbot.com/", box: [1, 2, 3, 4] } });
  const s = Buffer.from(await blob.arrayBuffer()).toString("latin1");
  assert.match(s, /^%PDF-1\.4/), assert.match(s, /%%EOF\n$/);
  assert.ok(s.includes("(Zoë O'Neill)") && s.includes("A \\(tricky\\) \\\\ title"));
  const at = Number(/startxref\n(\d+)/.exec(s)[1]);
  assert.equal(s.slice(at, at + 4), "xref");
  [...s.slice(at).matchAll(/^(\d{10}) 00000 n /gm)].forEach((m, i) => assert.ok(s.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`));
});
