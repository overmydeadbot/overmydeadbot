#!/usr/bin/env node
// Checks every mission: node academy/validate.mjs [file.json]
// The format comes from mission.schema.json. The rest is what a format can't say: that the mission can be won,
// that blocking everything loses, and that nothing in it points at a real person or address.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv/dist/2020.js";
import { bestOf, canHappen, run, startOf } from "./engine/engine.mjs";
import { problemsWithWorkshop } from "./engine/workshop.mjs";
import { PICTURE_NAMES } from "./web/art.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const json = (f) => JSON.parse(readFileSync(f, "utf8"));
const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const structure = new Ajv.default({ allErrors: true, strict: false }).compile(json(join(here, "mission.schema.json")));

/** The problems with one mission, in plain words. Empty when it's fine. */
export async function problemsWith(m) {
  if (!structure(m)) return structure.errors.filter((e) => e.keyword !== "if").map((e) => `${e.instancePath || "the file"} ${e.message}${e.params?.unevaluatedProperty ? `: ${e.params.unevaluatedProperty}` : ""}${e.params?.additionalProperty ? `: ${e.params.additionalProperty}` : ""}`);
  const out = [];
  const known = (id, among, where) => among.includes(id) || out.push(`${where} says ${id}, which isn't one of: ${among.join(", ")}`);
  const twice = (ids, what) => ids.forEach((id, i) => ids.indexOf(id) !== i && out.push(`two ${what} are both called ${id}`));

  if (m.kind === "grant") {
    const items = m.items.map((i) => i.id), levels = m.levels.map((l) => l.id), steps = m.steps.map((s) => s.id);
    twice(items, "items"), twice(steps, "steps"), twice(levels, "levels");
    known(m.start, levels, "start");
    for (const i of m.items) list(i.need).forEach((n) => known(n, levels, `items/${i.id}/need`)), i.start && known(i.start, levels, `items/${i.id}/start`);
    m.steps.forEach((s, n) => {
      const at = `steps/${s.id}`;
      known(s.item, items, `${at}/item`), s.level && known(s.level, levels, `${at}/level`);
      for (const k of ["after", "unless"]) list(s[k]).forEach((id) => known(id, steps.slice(0, n), `${at}/${k} (an earlier step)`));
      for (const k of ["ran", "refused", "declined"]) for (const w of ["if", "unless"]) s[k]?.show?.[w] && known(s[k].show[w], steps, `${at}/${k}/show/${w}`);
      if (s.job && s.harm) out.push(`${at} is both the job and a mistake`);
      if ((s.job || s.harm) && !s.refused && m.layout !== "switches") out.push(`${at} needs a refused text, for when it can't`);
      if (s.job && !s.refused) out.push(`${at} needs a refused text, for when it can't`);
      if (m.levels.some((l) => l.asks) && !s.question) out.push(`${at} needs a question, because a level here asks first`);
    });
  } else if (m.kind === "redact") {
    twice(m.lines.map((l) => l.id), "lines");
    for (const l of m.lines) {
      if (!l.shown) out.push(`lines/${l.id} needs shown: what the letter says when the agent sees it`);
      if (l.need && !l.hidden) out.push(`lines/${l.id} needs hidden: what the letter says without it`);
      if (l.need && l.harm) out.push(`lines/${l.id} is both needed and a mistake`);
    }
  } else {
    if (m.layout === "tape") for (const i of m.items) if (i.source.acts?.length !== i.source.lines.length) out.push(`items/${i.id}/source needs one of acts for each line`);
    const choices = m.choices.map((c) => c.id);
    twice(m.items.map((i) => i.id), "items");
    for (const i of m.items) {
      known(i.answer, choices, `items/${i.id}/answer`);
      for (const c of choices) if (c !== i.answer && !i.wrong[c]) out.push(`items/${i.id}/wrong needs a text for ${c}`);
      Object.keys(i.wrong).forEach((c) => (c === i.answer ? out.push(`items/${i.id}/wrong has the right answer in it`) : known(c, choices, `items/${i.id}/wrong`)));
    }
  }
  const fits = { grant: ["doors", "lanes", "switches"], redact: ["belt"], judge: ["mail", "tape"] }[m.kind];
  if (m.layout && !fits.includes(m.layout)) out.push(`a ${m.kind} mission can't be played as ${m.layout}. Use one of: ${fits.join(", ")}`);
  if (m.layout === "switches" && m.levels.length !== 2) out.push("switches needs exactly two levels");
  if (out.length) return out;

  // Can it be won?
  const best = await run(m, bestOf(m));
  if (best.score !== 100) out.push(`the best way to play it scores ${best.score}, not 100: ${JSON.stringify({ parts: best.parts, harms: best.harms, misfits: best.misfits })}`);
  // The two lazy ways must both lose. Blocking everything isn't good judgment.
  for (const [name, d] of lazy(m)) {
    const r = await run(m, d);
    if (r.score > 60) out.push(`${name} scores ${r.score}. It has to be 60 or less`);
  }
  if (canHappen(m).length < 3) out.push("fewer than 3 things can go wrong, so there's no reason to play it twice");
  // Nothing real in it.
  const text = JSON.stringify({ ...m, product: undefined });
  for (const [, host] of text.matchAll(/(?:@|https?:\/\/)([a-z0-9.-]+\.[a-z]{2,})/gi)) if (!/\.example$/i.test(host)) out.push(`${host} could be a real address. Use one that ends in .example`);
  for (const w of [/\b(?:sk|ghp|xox[bp])[-_][A-Za-z0-9]{12,}/, /\b(?!555-)\d{3}-\d{4}\b/]) if (w.test(text)) out.push(`${text.match(w)[0]} looks real. Phone numbers start with 555, and keys are cut short`);
  if (!existsSync(join(here, "..", m.product.link.split("#")[0]))) out.push(`product/link points at ${m.product.link}, which isn't in this repo`);
  return out;
}

/** Allow it all, and block it all. */
export function lazy(m) {
  const d = startOf(m);
  if (m.kind === "grant") {
    const all = (l) => ({ levels: Object.fromEntries(m.items.map((i) => [i.id, l])), answers: {}, looked: [] });
    const asks = m.levels.find((l) => l.asks);
    const say = (l, a) => ({ ...all(l), answers: Object.fromEntries(m.steps.map((s) => [s.id, a])) });
    return [["allowing everything", all(m.levels.at(-1).id)], ["blocking everything", all(m.levels[0].id)], ...(asks ? [["asking about everything and always saying yes", say(asks.id, "yes")], ["asking about everything and always saying no", say(asks.id, "no")]] : [])];
  }
  if (m.kind === "redact") return [["showing everything", { hidden: [] }], ["crossing out everything", { hidden: m.lines.map((l) => l.id) }]];
  return m.choices.map((c) => [`always answering ${c.label}`, { ...d, verdicts: Object.fromEntries(m.items.map((i) => [i.id, c.id])) }]);
}

export const loadMissions = () => {
  const course = json(join(here, "course.json"));
  return { course, missions: course.missions.map((id) => json(join(here, "missions", `${id}.json`))) };
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(join(here, "missions")).filter((f) => f.endsWith(".json")).map((f) => join(here, "missions", f));
  let bad = 0;
  for (const f of files) {
    let problems, m;
    try {
      m = json(f);
      problems = await problemsWith(m);
      if (!problems.length && m.id !== basename(f, ".json")) problems = [`the id is ${m.id}, so the file has to be called ${m.id}.json`];
    } catch (e) {
      problems = [e.message];
    }
    if (problems.length) bad++;
    console.log(problems.length ? `✗ ${basename(f)}\n${problems.map((p) => `    ${p}`).join("\n")}` : `✓ ${basename(f)}  ${canHappen(m).length} things can go wrong, and it can be won`);
  }
  if (!process.argv[2]) {
    const w = json(join(here, "workshop.json")), problems = problemsWithWorkshop(w, PICTURE_NAMES);
    if (problems.length) bad++;
    console.log(problems.length ? `✗ workshop.json\n${problems.map((p) => `    ${p}`).join("\n")}` : `✓ workshop.json  ${w.endings.length} endings, one for every way to set it`);
  }
  if (bad) process.exitCode = 1;
}
