#!/usr/bin/env node
// Checks every integrations/*/integration.json and writes the table in INTEGRATIONS.md from them. One with a "page" in it
// gets its README written too, and academy/web/build.mjs makes its page on the site. The fields of a page are in page.mjs.
//
//   node integrations/matrix.mjs            check them all, and write the table and the READMEs
//   node integrations/matrix.mjs --check    check them all, and fail if one of those is out of date
//   node integrations/matrix.mjs codex      check only integrations/codex, and write nothing
//
// No network and nothing to install. test/integrations.test.mjs runs the same code.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pageProblems, readme } from "./page.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..");
export const PAGE = join(ROOT, "INTEGRATIONS.md");
const START = "<!-- table: written by integrations/matrix.mjs, don't edit by hand -->";
const END = "<!-- /table -->";

export const STATUSES = ["verified-local", "verified-fixtures", "partial", "experimental", "unsupported", "needs-credentials", "blocked", "native-enough", "not-applicable"];
export const KINDS = { app: "Apps", ci: "CI", framework: "Frameworks", workflow: "Workflow tools", server: "Servers" };

/** The folders that hold an integration. _template and anything else with a _ is left out. */
export const folders = (dir = HERE) =>
  readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !/^[_.]|^node_modules$/.test(d.name)).map((d) => d.name).sort();

const isText = (v) => typeof v === "string" && v.trim() !== "";
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v) => (isText(v) ? undefined : "needs some text");
const list = (v) => (Array.isArray(v) && v.length && v.every(isText) ? undefined : "needs a list with at least one line of text");
const status = (v) =>
  !isObj(v) ? 'needs { "status": "...", "note": "..." }'
  : !STATUSES.includes(v.status) ? `has status ${JSON.stringify(v.status)}. Use one of: ${STATUSES.join(", ")}`
  : !isText(v.note) ? "needs a note that says what ran"
  : undefined;

/** Every field, and what's wrong with a value. All of them are required. "page" is the only other one, and you can leave it out. */
const FIELDS = {
  id: (v, folder) => (v === folder ? undefined : `is ${JSON.stringify(v)}, and the folder is "${folder}". They have to match`),
  name: text,
  kind: (v) => (Object.hasOwn(KINDS, v) ? undefined : `is ${JSON.stringify(v)}. Use one of: ${Object.keys(KINDS).join(", ")}`),
  summary: text,
  method: text,
  guard: status,
  test: status,
  command: text,
  versions: (v) =>
    !isObj(v) || !Object.values(v).every(isText) ? 'needs { "name": "exact version" }'
    : !v.overmydeadbot ? "needs the overmydeadbot version it ran with"
    : undefined,
  ran_on: text,
  verified: (v) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? undefined : "needs the day it last ran, like 2026-12-29"),
  native: text,
  limits: list,
  check: (v, folder, dir) => {
    const file = isText(v) && v.split(/\s+/).find((w) => w.startsWith("integrations/"));
    if (!file) return `needs the command that checks it, like "node integrations/${folder}/check.mjs"`;
    return existsSync(join(dir, "..", file)) ? undefined : `names ${file}, and there's no such file`;
  },
  needs: list,
};

/** What's wrong with one entry, one line each. Every line names the file and the field. */
export function problems(entry, folder, dir = HERE) {
  const file = `integrations/${folder}/integration.json`;
  if (!isObj(entry)) return [`${file}: needs to be one JSON object`];
  const out = [];
  for (const [field, wrong] of Object.entries(FIELDS)) {
    const why = field in entry ? wrong(entry[field], folder, dir) : "is missing";
    if (why) out.push(`${file}: "${field}" ${why}`);
  }
  if ("page" in entry) for (const why of pageProblems(entry.page, entry, folder, dir)) out.push(`${file}: "page${why.replace(/^(\.\w+)? ?/, '$1" ')}`);
  for (const field of Object.keys(entry)) if (field !== "page" && !Object.hasOwn(FIELDS, field)) out.push(`${file}: "${field}" isn't a field I know`);
  return out;
}

const about = JSON.parse(readFileSync(join(HERE, "about.json"), "utf8"));
export function load(names = folders(), dir = HERE) {
  const entries = [];
  const errors = [];
  for (const folder of names) {
    const file = `integrations/${folder}/integration.json`;
    let entry;
    try {
      entry = JSON.parse(readFileSync(join(dir, folder, "integration.json"), "utf8"));
    } catch (e) {
      errors.push(`${file}: ${e.code === "ENOENT" ? "is missing" : `isn't JSON I can read (${e.message})`}`);
      continue;
    }
    if (!entry?.page && !existsSync(join(dir, folder, "README.md"))) errors.push(`integrations/${folder}/README.md: is missing`);
    const wrong = problems(entry, folder, dir);
    errors.push(...wrong);
    if (dir === HERE && !about[folder]) errors.push(`integrations/about.json: ${folder} is missing. Say who makes it and the day it was added`);
    if (!wrong.length) entries.push(entry);
  }
  return { entries, errors };
}

const cell = (s) => s.replace(/\s+/g, " ").replace(/[\\|]/g, "\\$&").trim();
const result = (r) => cell(`\`${r.status}\` ${r.note}`);

export function table(entries) {
  const out = [];
  for (const [kind, heading] of Object.entries(KINDS)) {
    const rows = entries.filter((e) => e.kind === kind).sort((a, b) => a.name.localeCompare(b.name, "en"));
    if (!rows.length) continue;
    out.push(`### ${heading}`, "", "| | What you get | Guard | Test | Ran with |", "| --- | --- | --- | --- | --- |");
    for (const e of rows) {
      const versions = Object.entries(e.versions).map(([n, v]) => `${n} ${v}`).join(", ");
      out.push(`| [${cell(e.name)}](integrations/${e.id}/) | ${cell(e.summary)} | ${result(e.guard)} | ${result(e.test)} | ${cell(versions)}. ${e.verified} |`);
    }
    out.push("");
  }
  return out.join("\n").trimEnd();
}

/** The page with a fresh table between the two markers. */
export function page(old, entries) {
  const [a, b] = [old.indexOf(START), old.indexOf(END)];
  if (a < 0 || b < a) throw new Error(`INTEGRATIONS.md: the two marker lines are missing. Put these back:\n${START}\n${END}`);
  return `${old.slice(0, a + START.length)}\n\n${table(entries)}\n\n${old.slice(b)}`;
}

/** The files written from the entries that aren't there yet, or say something else. */
export const stale = (entries, dir = HERE) =>
  entries.filter((e) => e.page).map((e) => [`integrations/${e.id}/README.md`, join(dir, e.id, "README.md"), readme(e, dir)])
    .filter(([, path, text]) => !existsSync(path) || readFileSync(path, "utf8") !== text);

function main(argv) {
  const only = argv.filter((a) => !a.startsWith("-"));
  const strange = argv.find((a) => a.startsWith("-") && a !== "--check");
  if (strange) throw new Error(`unknown option "${strange}". The only one is --check`);
  const { entries, errors } = load(only.length ? only : folders());
  if (errors.length) throw new Error(errors.join("\n"));
  const n = `${entries.length} integration${entries.length === 1 ? "" : "s"}`;
  if (only.length) return console.log(`${n} checked. INTEGRATIONS.md wasn't touched.`);
  const old = readFileSync(PAGE, "utf8");
  const next = page(old, entries);
  const others = stale(entries);
  if (argv.includes("--check")) {
    if (next !== old) throw new Error("INTEGRATIONS.md is out of date. Run: node integrations/matrix.mjs");
    if (others.length) throw new Error(`${others.map(([name]) => name).join(", ")}: out of date. Run: node integrations/matrix.mjs`);
    return console.log(`${n}, and INTEGRATIONS.md is up to date.`);
  }
  if (next !== old) writeFileSync(PAGE, next);
  for (const [name, path, text] of others) writeFileSync(path, text), console.log(`${name} written.`);
  console.log(`${n}. INTEGRATIONS.md ${next === old ? "was already up to date" : "written"}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
