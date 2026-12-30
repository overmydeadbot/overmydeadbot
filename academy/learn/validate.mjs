#!/usr/bin/env node
// Checks the page behind each job: node academy/learn/validate.mjs
// The format comes from page.schema.json. The rest is what a format can't say: every job has one, no two share a
// sentence, nothing in an example is real, and nobody who played at home or at work is handed a developer tool.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Ajv from "ajv/dist/2020.js";
import { loadMissions } from "../validate.mjs";
import { loadPages, plain, sentences } from "./learn.mjs";

const format = new Ajv.default({ allErrors: true, strict: false }).compile(JSON.parse(readFileSync(new URL("page.schema.json", import.meta.url), "utf8")));
const words = (s) => s.split(/\s+/).filter(Boolean).length;
export const LONG = 8, WORDS = [180, 350];
/** Everything someone reads on a page, as separate pieces. */
export const textOf = (p) => [p.about, ...p.why.p, ...p.example.lines, p.example.then, ...p.today.steps].map(plain);

/** What's wrong with one page, in plain words. */
export function problemsWithPage(p, missions) {
  if (!format(p)) return format.errors.map((e) => `${e.instancePath || "the file"} ${e.message}${e.params?.additionalProperty ? `: ${e.params.additionalProperty}` : ""}`);
  const out = [], m = missions.find((x) => x.id === p.id), text = textOf(p), all = text.join(" "), n = words(all);
  if (!m) return [`there is no job called ${p.id}`];
  if (n < WORDS[0] || n > WORDS[1]) out.push(`it has ${n} words. Keep it between ${WORDS.join(" and ")}`);
  const to = p.related.map((r) => r.id);
  for (const id of to) if (id === p.id || !missions.some((x) => x.id === id)) out.push(`related says ${id}, which isn't another job`);
  if (new Set(to).size !== to.length) out.push("related has the same job twice");
  for (const [, , url] of JSON.stringify(p.today).matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) if (!p.sources.some((s) => s.url === url)) out.push(`${url} is linked in the text, so it has to be one of the sources too`);
  // Someone who ran a command at the end of the job has had their next step. Everyone else gets a link here
  const command = m.world === "lab" && m.product?.command;
  if (!command && !p.next) out.push("it needs next: what the link after the job says");
  if (command && p.next) out.push("next is never shown, because this job ends with a command");
  if (m.world !== "lab" && /\bnpx\b|overmydeadbot|\bMCP\b|\bGuard\b/.test(JSON.stringify({ ...p, $schema: undefined }))) out.push("it talks about developer tools, and this job isn't for developers");
  // Nothing real in an example. The two official addresses for reporting something are in the steps on purpose
  for (const [host] of p.example.lines.concat(p.example.name).join(" ").matchAll(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|gov|co|dev|ai)\b/gi)) out.push(`${host} could be a real address. Use one that ends in .example`);
  if (/\b(?!555-)\d{3}-\d{4}\b/.test(all)) out.push("a phone number in it could be real. Start it with 555");
  if (/[—–]/.test(JSON.stringify(p))) out.push("it has a long dash in it");
  return out;
}

/** What's wrong between pages: one that's missing, or a sentence that's on two of them. */
export function problemsBetweenPages(pages, missions) {
  const out = [], seen = new Map(), titles = new Map();
  for (const m of missions) if (!pages[m.id]) out.push(`${m.id} has no page`);
  for (const p of Object.values(pages)) {
    if (titles.has(p.title)) out.push(`${p.id} and ${titles.get(p.title)} have the same title`);
    titles.set(p.title, p.id);
    for (const s of new Set([...textOf(p), ...p.related.map((r) => r.why), ...p.sources.map((x) => x.says)].flatMap(sentences))) {
      if (words(s) < LONG) continue;
      if (seen.has(s) && seen.get(s) !== p.id) out.push(`${p.id} and ${seen.get(s)} both say: ${s}`);
      seen.set(s, p.id);
    }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { missions } = loadMissions(), pages = loadPages();
  let bad = 0;
  const say = (name, problems, good) => { bad += problems.length; console.log(problems.length ? `✗ ${name}\n${problems.map((p) => `    ${p}`).join("\n")}` : `✓ ${name}  ${good}`); };
  for (const p of Object.values(pages)) say(p.id, problemsWithPage(p, missions), p.title ?? "");
  if (!bad) say("all of them together", problemsBetweenPages(pages, missions), `${Object.keys(pages).length} pages, one for each job`);
  if (bad) process.exitCode = 1;
}
