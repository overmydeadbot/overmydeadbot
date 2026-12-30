#!/usr/bin/env node
// Puts one job in a zip that a school or company system can open and take a score from (SCORM 1.2: Moodle, Canvas and most others).
//   node academy/web/scorm.mjs the-bank-calls [folder]     one job
//   node academy/web/scorm.mjs weekly [folder]             this week's job. It stays that job, so everybody's grade is for the same thing
//   node academy/web/scorm.mjs all [folder]                a zip for every job
//   add --pass 61                                          the course asks for a score, and says passed or failed instead of finished
// Everything the job needs is in the zip. It doesn't load anything from us or from anybody else.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import { weekly } from "../engine/weekly.mjs";
import { SITE } from "./embed-code.mjs";
import { frameFiles, POLICY } from "./embed-pages.mjs";

const here = fileURLToPath(new URL("..", import.meta.url)), read = (f) => readFileSync(join(here, f), "utf8");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** Swap some words, and stop if they aren't there any more. */
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`This isn't in the game any more, so look at scorm.mjs: ${from}`); return text.replace(from, () => to); };

/** What's in the zip: a Map from file name to text. */
export function scormFiles(m, course, { pass } = {}) {
  const lite = { title: course.title, badges: [], types: course.types, worlds: course.worlds.map(({ id, name, place }) => ({ id, name, place })) };
  const code = frameFiles({ "web/missions.mjs": `// Written by scorm.mjs: the one job in this zip.\nexport const how = ${JSON.stringify(pass ? { pass } : {})};\nexport const missions = [${JSON.stringify(m)}];\nexport const course = ${JSON.stringify(lite)};\n` }, ["web/scorm-play.mjs"]);
  let shell = code.get("web/shell.mjs");
  shell = swap(shell, "In this browser, if it lets a page inside a page save anything. It isn't sent anywhere.", "If this is part of a course, the course gets your best score and whether you finished. This page doesn't save anything itself.");
  code.set("web/shell.mjs", swap(shell, "Your score on this job.", "Forgets what you did on this page. A score your course already has stays there."));
  const files = new Map([["imsmanifest.xml", ""], ["index.html", ""]]);
  // Some systems don't know what an .mjs file is and won't let the browser run it. They all know .js
  for (const [f, text] of code) files.set(f.replace(/\.mjs$/, ".js"), text.replace(/^((?:import|export)\b[^"\n]*?from |import )"(\.[^"]+)\.mjs"/gm, '$1"$2.js"'));
  files.set("web/game.css", read("web/game.css")).set("web/embed.css", read("web/embed.css")).set("LICENSE.txt", read("../LICENSE"));
  files.set("index.html", `<!doctype html>
<html lang="en" data-embed="${m.id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta name="referrer" content="no-referrer">
<title>${esc(m.title)} | ${esc(course.title)}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="web/game.css"><link rel="stylesheet" href="web/embed.css">
<script type="module" src="web/scorm-play.js"></script>
</head>
<body>
<div id="app"><main class="wait"><h1>${esc(m.title)}</h1><p>${esc(m.about)}</p><noscript><p>This is a game, so it needs JavaScript.</p></noscript></main></div>
<footer class="by"><a href="${SITE}/play/" target="_blank" rel="noopener noreferrer">${esc(course.title)}<span class="sr"> Opens the full game in a new tab</span></a></footer>
</body>
</html>
`);
  files.set("imsmanifest.xml", `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="overmydeadbot.${m.id}" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">
  <metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>
  <organizations default="course">
    <organization identifier="course"><title>${esc(m.title)}</title>
      <item identifier="job" identifierref="page" isvisible="true"><title>${esc(m.title)}</title>${pass ? `<adlcp:masteryscore>${pass}</adlcp:masteryscore>` : ""}</item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="page" type="webcontent" adlcp:scormtype="sco" href="index.html">
${[...files.keys()].filter((f) => f !== "imsmanifest.xml").map((f) => `      <file href="${f}"/>`).join("\n")}
    </resource>
  </resources>
</manifest>
`);
  return files;
}

const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
export const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** A plain zip. Every file has the same old date on it, so the same job always gives the same zip. */
export function zip(files) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), raw = Buffer.from(text), small = deflateRawSync(raw, { level: 9 }), head = Buffer.alloc(26);
    // needs 2.0, names are UTF-8, squeezed, January 1 1980, checksum, small, big, length of the name, nothing extra
    [[20, 0, 2], [0x800, 2, 2], [8, 4, 2], [0, 6, 2], [0x21, 8, 2], [crc(raw), 10, 4], [small.length, 14, 4], [raw.length, 18, 4], [n.length, 22, 2], [0, 24, 2]].forEach(([v, o, size]) => head.writeUIntLE(v, o, size));
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    list.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), head, tail, n);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), head, n, small);
    at += 30 + n.length + small.length;
  }
  const index = Buffer.concat(list), end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10); end.writeUInt32LE(index.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, index, end]);
}

/** Reads the course, so a job can be asked for by name. */
export function jobs() {
  const course = JSON.parse(read("course.json"));
  return { course, missions: course.missions.map((id) => JSON.parse(read(`missions/${id}.json`))) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf("--pass"), stop = (why) => (console.error(why), process.exit(2));
  const pass = at < 0 ? undefined : Number(args.splice(at, 2)[1]);
  if (at >= 0 && !(Number.isInteger(pass) && pass > 0 && pass <= 100)) stop("--pass takes a whole number from 1 to 100. A job gets its first star at 61.");
  const [name, out = "."] = args, { course, missions } = jobs();
  const some = name === "all" ? missions : missions.filter((m) => m.id === (name === "weekly" ? weekly(missions).mission : name));
  if (!some.length) stop(`Say which job: node academy/web/scorm.mjs the-bank-calls\nOr weekly, or all. The jobs: ${missions.map((m) => m.id).join(", ")}`);
  mkdirSync(out, { recursive: true });
  for (const m of some) {
    const file = join(out, `${m.id}-scorm12.zip`), z = zip(scormFiles(m, course, { pass }));
    writeFileSync(file, z);
    console.log(`${file}   ${m.title}   ${Math.round(z.length / 1024)} KB`);
  }
}
