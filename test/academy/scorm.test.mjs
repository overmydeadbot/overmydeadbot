// A job in a zip for a school's system: everything it needs is in there, and all the system hears is a score and how far you got.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { crc, jobs, scormFiles, zip } from "../../academy/web/scorm.mjs";
import { weekly } from "../../academy/engine/weekly.mjs";
import { scormHost } from "./scorm-host.mjs";

const { course, missions } = jobs(), bank = missions.find((m) => m.id === "the-bank-calls");
/** Opens a zip the way any program would: from the list at the end. */
function unzip(z) {
  const files = new Map(), end = z.length - 22, n = z.readUInt16LE(end + 10);
  assert.equal(z.toString("latin1", end, end + 4), "PK\x05\x06");
  for (let i = 0, at = z.readUInt32LE(end + 16); i < n; i++) {
    const [sum, small, big, len, from] = [16, 20, 24, 28, 42].map((o, k) => (k === 3 ? z.readUInt16LE(at + o) : z.readUInt32LE(at + o))), name = z.toString("utf8", at + 46, at + 46 + len);
    assert.equal(z.toString("utf8", from + 30, from + 30 + len), name);
    const body = zlib.inflateRawSync(z.subarray(from + 30 + len, from + 30 + len + small));
    assert.equal(body.length, big); assert.equal(crc(body), sum);
    if (zlib.crc32) assert.equal(zlib.crc32(body), sum); // older Node has no crc32
    files.set(name, body.toString()); at += 46 + len;
  }
  return files;
}

test("every job makes a zip with the manifest on top, and every file is there and listed", () => {
  for (const m of missions) {
    const files = unzip(zip(scormFiles(m, course))), names = [...files.keys()], xml = files.get("imsmanifest.xml");
    assert.equal(names[0], "imsmanifest.xml");
    assert.deepEqual([...xml.matchAll(/<file href="([^"]+)"/g)].map((x) => x[1]).sort(), names.filter((f) => f !== "imsmanifest.xml").sort());
    assert.match(xml, /<schemaversion>1\.2<\/schemaversion>/); assert.match(xml, /adlcp:scormtype="sco" href="index\.html"/);
    assert.doesNotMatch(xml, /masteryscore/);
    for (const [f, text] of files) {
      assert.ok(!f.endsWith(".mjs"), f);
      if (!f.endsWith(".js")) continue;
      for (const [, to] of text.matchAll(/^(?:(?:import|export)\b[^"\n]*?from |import )"([^"]+)"/gm)) assert.ok(files.has(posix.join(posix.dirname(f), to)), `${m.id}: ${f} wants ${to}`);
      assert.doesNotMatch(text, /\bimport\(|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/, f);
    }
    const html = files.get("index.html");
    for (const [, to] of html.matchAll(/(?:src|<link[^>]*href)="([^"]+)"/g)) assert.ok(to === "data:," || files.has(to), to);
    assert.match(html, /default-src 'none'; script-src 'self'/);
    assert.ok(JSON.parse(files.get("web/missions.js").match(/^export const missions = (.*);$/m)[1])[0].id === m.id);
  }
});

test("the same job is the same zip every time", () => assert.ok(zip(scormFiles(bank, course)).equals(zip(scormFiles(bank, course)))));

test("titles with an & or a quote don't break the manifest", () => assert.match(scormFiles({ ...bank, title: 'A & "B" <c>' }, course).get("imsmanifest.xml"), /<title>A &amp; &quot;B&quot; &lt;c&gt;<\/title>/));

/** Runs the part that talks to the course, with a made-up window around it. */
function sit({ had, pass, host = scormHost(had), window: w } = {}) {
  const heard = {}, src = scormFiles(bank, course).get("web/scorm-api.js").replace(/^import .*$/m, "").replace(/^export /gm, ""), win = w ?? { parent: { parent: { API: host.API } } };
  const out = new Function("window", "how", "addEventListener", "location", `${src}\nreturn { report, connected };`)(win, pass ? { pass } : {}, (k, f) => (heard[k] = f), { reload: () => (heard.again = true) });
  return { ...out, host, heard, win };
}
const set = (host) => host.calls.filter(([c]) => c === "LMSSetValue").map(([, k, v]) => `${k.replace("cmi.core.", "")}=${v}`);

test("start, finish, score: nothing else is asked or told", () => {
  const { report, host, heard } = sit();
  assert.equal(host.saved["cmi.core.lesson_status"], "not attempted"); assert.equal(host.now["cmi.core.lesson_status"], "incomplete");
  assert.deepEqual(report(72), { what: "saved", best: 72 });
  assert.equal(host.saved["cmi.core.score.raw"], "72"); assert.equal(host.saved["cmi.core.lesson_status"], "completed");
  heard.pagehide(); heard.pagehide();
  assert.deepEqual(host.calls.map((c) => c[0]), ["LMSInitialize", "LMSGetValue", "LMSGetValue", "LMSSetValue", "LMSSetValue", "LMSSetValue", "LMSSetValue", "LMSSetValue", "LMSCommit", "LMSFinish"]);
  assert.deepEqual(host.calls.filter(([c]) => c === "LMSGetValue").map((c) => c[1]).sort(), ["cmi.core.lesson_status", "cmi.core.score.raw"], "it never asks who the student is");
  assert.deepEqual(set(host), ["lesson_status=incomplete", "score.min=0", "score.max=100", "score.raw=72", "lesson_status=completed"]);
  assert.deepEqual(host.refused, []);
  assert.equal(report(90).what, "alone", "after the page closes there's nobody to tell");
});

test("a worse go never takes the better score away", () => {
  const { report, host } = sit({ had: { "cmi.core.score.raw": "80", "cmi.core.lesson_status": "completed" } });
  assert.deepEqual(report(40), { what: "kept", best: 80 }); assert.deepEqual(set(host), []);
  assert.deepEqual(report(0), { what: "kept", best: 80 });
  assert.deepEqual(report(95), { what: "saved", best: 95 }); assert.equal(host.saved["cmi.core.score.raw"], "95");
  assert.equal(sit().report(0).what, "saved", "zero is a score too");
});

test("with --pass it's passed or failed, and passed stays passed", () => {
  assert.match(scormFiles(bank, course, { pass: 61 }).get("imsmanifest.xml"), /<adlcp:masteryscore>61<\/adlcp:masteryscore>/);
  const a = sit({ pass: 61 });
  a.report(60); assert.equal(a.host.saved["cmi.core.lesson_status"], "failed");
  a.report(61); assert.equal(a.host.saved["cmi.core.lesson_status"], "passed");
  a.report(10); assert.equal(a.host.saved["cmi.core.lesson_status"], "passed"); assert.equal(a.host.saved["cmi.core.score.raw"], "61");
  assert.deepEqual(a.host.refused, []);
});

test("no course, a course that won't start, and a course that won't take the score all get said", () => {
  assert.equal(sit({ window: {} }).report(50).what, "alone");
  const locked = {}; Object.defineProperty(locked, "API", { get() { throw new Error("another site"); } });
  assert.equal(sit({ window: { parent: locked } }).report(50).what, "alone");
  const shut = scormHost(); shut.API.LMSInitialize = () => "false";
  assert.equal(sit({ host: shut }).report(50).what, "alone");
  const full = scormHost(), a = sit({ host: full }); full.API.LMSCommit = () => "false";
  assert.equal(a.report(50).what, "refused");
  const opener = scormHost(), b = sit({ window: { opener: { API: opener.API } } });
  assert.equal(b.report(50).what, "saved", "some systems open the job in a window of its own");
});

test("nothing is kept in the school's browser", () => {
  const real = { setItem: () => assert.fail("that's the browser's own storage") }, { win } = sit({ window: { localStorage: real, parent: { API: scormHost().API } } });
  win.localStorage.setItem("a", 1); assert.equal(win.localStorage.getItem("a"), "1"); win.localStorage.removeItem("a"); assert.equal(win.localStorage.getItem("a"), null);
  assert.match(scormFiles(bank, course).get("web/scorm-play.js"), /^(\/\/.*\n)*import [^\n]*"\.\/scorm-api\.js";/, "it has to be the first thing that loads");
  const shell = scormFiles(bank, course).get("web/shell.js");
  assert.ok(shell.includes("This page doesn't save anything itself") && !shell.includes("In this browser, if it lets a page"));
});

test("the command makes one, this week's, or all of them, and says no to nonsense", () => {
  const dir = mkdtempSync(join(tmpdir(), "omdb-scorm-")), cmd = fileURLToPath(new URL("../../academy/web/scorm.mjs", import.meta.url));
  try {
    execFileSync(process.execPath, [cmd, "weekly", dir]);
    assert.deepEqual(readdirSync(dir), [`${weekly(missions).mission}-scorm12.zip`]);
    execFileSync(process.execPath, [cmd, "all", dir, "--pass", "61"]);
    assert.equal(readdirSync(dir).length, missions.length);
    assert.match(unzip(readFileSync(join(dir, "the-bank-calls-scorm12.zip"))).get("web/missions.js"), /how = \{"pass":61\}/);
    for (const bad of [[], ["nope"], ["weekly", dir, "--pass", "0"], ["weekly", dir, "--pass", "lots"]]) assert.equal(spawnSync(process.execPath, [cmd, ...bad]).status, 2, bad.join(" "));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
