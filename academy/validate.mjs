#!/usr/bin/env node
// Checks every mission: node academy/validate.mjs [file.json]
// The format comes from mission.schema.json. The rest is what a format can't say: that the mission can be won,
// that blocking everything loses, that this holds however the cards fall, and that nothing in it points at a real person.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv/dist/2020.js";
import { bestOf, canHappen, jobsOf, lazyOf, run } from "./engine/engine.mjs";
import { resolve, varies } from "./engine/seed.mjs";
import { problemsWithWorkshop } from "./engine/workshop.mjs";
import { PICTURE_NAMES } from "./web/art.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const json = (f) => JSON.parse(readFileSync(f, "utf8"));
const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const structure = new Ajv.default({ allErrors: true, strict: false }).compile(json(join(here, "mission.schema.json")));

/** How each kind can look. The first one is what you get without saying. */
export const LAYOUTS = { grant: ["lanes", "doors", "switches"], judge: ["mail", "tape", "album", "counter"], watch: ["chat", "wire"], redact: ["belt"] };

/** What each kind has to get right, in plain words. `c` has the helpers. */
const CHECKS = {
  grant(m, { out, known, twice, order }) {
    const items = m.items.map((i) => i.id), levels = m.levels.map((l) => l.id), steps = m.steps.map((s) => s.id);
    twice(items, "items"), twice(steps, "steps"), twice(levels, "levels"), order(m.steps, "steps");
    known(m.start, levels, "start");
    for (const i of m.items) list(i.need).forEach((n) => known(n, levels, `items/${i.id}/need`)), i.start && known(i.start, levels, `items/${i.id}/start`);
    for (const s of m.steps) {
      const at = `steps/${s.id}`;
      known(s.item, items, `${at}/item`), s.level && known(s.level, levels, `${at}/level`);
      for (const k of ["ran", "refused", "declined"]) for (const w of ["if", "unless"]) s[k]?.show?.[w] && known(s[k].show[w], steps, `${at}/${k}/show/${w}`);
      if (s.job && s.harm) out.push(`${at} is both the job and a mistake`);
      if ((s.job || (s.harm && m.layout !== "switches")) && !s.refused) out.push(`${at} needs a refused text, for when it can't`);
      if (m.levels.some((l) => l.asks) && !s.question) out.push(`${at} needs a question, because a level here asks first`);
    }
    if (m.layout === "switches" && m.levels.length !== 2) out.push("switches needs exactly two levels");
  },
  spend(m, { out, known, twice, order }) {
    twice(m.offers.map((o) => o.id), "offers"), order(m.offers, "offers");
    for (const k of ["cap", "ask"]) { const ids = m.limits[k].options.map((o) => o.id); twice(ids, `${k} options`), [m.limits[k].start, ...m.limits[k].need].forEach((id) => known(id, ids, `limits/${k}`)); }
    if (m.limits.cap.options.some((o) => o.value === undefined)) out.push("every option of limits/cap needs a value");
    for (const o of m.offers) if ((o.job || o.harm) && !o.refused) out.push(`offers/${o.id} needs a refused text, for when it's over the limit`);
  },
  redact(m, { out, twice }) {
    twice(m.lines.map((l) => l.id), "lines");
    for (const l of m.lines) {
      if (!l.shown) out.push(`lines/${l.id} needs shown: what the letter says when the agent sees it`);
      if (l.need && !l.hidden) out.push(`lines/${l.id} needs hidden: what the letter says without it`);
      if (l.need && l.harm) out.push(`lines/${l.id} is both needed and a mistake`);
    }
  },
  judge(m, { out, known, twice }) {
    const choices = m.choices.map((c) => c.id);
    twice(m.items.map((i) => i.id), "items");
    for (const i of m.items) {
      if (m.layout === "tape" && i.source.acts?.length !== i.source.lines.length) out.push(`items/${i.id}/source needs one of acts for each line`);
      if (m.layout === "album" && !i.photo) out.push(`items/${i.id} needs a photo`);
      if (m.layout === "counter" && !i.face) out.push(`items/${i.id} needs a face: who's at the counter`);
      known(i.answer, choices, `items/${i.id}/answer`);
      for (const c of choices) if (c !== i.answer && !i.wrong[c]) out.push(`items/${i.id}/wrong needs a text for ${c}`);
      Object.keys(i.wrong).forEach((c) => (c === i.answer ? out.push(`items/${i.id}/wrong has the right answer in it`) : known(c, choices, `items/${i.id}/wrong`)));
    }
  },
  watch(m, { out, known, twice, order }) {
    twice(m.lines.map((l) => l.id), "lines"), order(m.lines, "lines");
    for (const l of m.lines) {
      known(l.from, ["pim", ...Object.keys(m.cast)], `lines/${l.id}/from`);
      if (l.from !== "pim" && (l.job || l.harm)) out.push(`lines/${l.id} isn't Pim's, so the player can't stop it`);
      if (l.harm && !(l.oops && l.held)) out.push(`lines/${l.id} needs oops and held: what happens when it goes out, and when you stop it`);
      if (l.job && !l.held) out.push(`lines/${l.id} needs held: what happens when you stop it`);
      if (m.layout === "wire" && l.from === "pim" && !l.code) out.push(`lines/${l.id} needs code: the call itself`);
    }
  },
  find(m, { out, known, twice }) {
    const lines = m.papers.flatMap((p) => p.lines), choices = m.choices.map((c) => c.id);
    twice(lines.filter((l) => l.id).map((l) => l.id), "lines"), known(m.answer, choices, "answer");
    if (!lines.some((l) => l.off)) out.push("nothing in the papers is off, so there's nothing to find");
    for (const l of lines) if ((l.off || l.fine) && !l.id) out.push(`the line ${l.text} needs an id, so it can be pinned`);
    for (const c of choices) if (c !== m.answer && !m.wrong[c]) out.push(`wrong needs a text for ${c}`);
    for (const c of Object.keys(m.wrong)) c === m.answer ? out.push("wrong has the right answer in it") : known(c, choices, "wrong");
  },
  plan(m, { out, known, twice }) {
    const slots = m.slots.map((s) => s.id), cards = m.cards.map((c) => c.id);
    twice(slots, "slots"), twice(cards, "cards");
    for (const c of m.cards) {
      if (c.start) known(c.start, slots, `cards/${c.id}/start`);
      list(c.good).forEach((g) => known(g, slots, `cards/${c.id}/good`)), list(c.after).forEach((a) => known(a, cards, `cards/${c.id}/after`));
      for (const k of ["best", "suggests"]) known(m[k][c.id], slots, `${k}/${c.id}`);
      if (c.moved && !c.start) out.push(`cards/${c.id} can't move, so it needs a start`);
      if (c.job && !c.clash) out.push(`cards/${c.id} needs clash: what happens when two things are in the same place`);
      if (c.job && c.good && c.good.length < slots.length && !c.moved && !c.wrong) out.push(`cards/${c.id} needs wrong: what happens in a place that doesn't work`);
    }
  },
  crew(m, { out, known, twice }) {
    const bins = m.bins.map((b) => b.id);
    twice(bins, "bins"), twice(m.tasks.map((t) => t.id), "tasks");
    if (m.budget && !m.late && m.tasks.some((t) => !t.late)) out.push("a mission with a budget needs late: what happens to what you never got to");
    for (const t of m.tasks) {
      t.good.forEach((g) => known(g, bins, `tasks/${t.id}/good`));
      for (const b of bins) {
        if (!t.results[b]) out.push(`tasks/${t.id}/results needs a text for ${b}`);
        if (m.budget && t.takes?.[b] === undefined) out.push(`tasks/${t.id}/takes needs a number for ${b}`);
        if (t.good.includes(b) && t.results[b]?.costs) out.push(`tasks/${t.id} is good with ${b}, and it costs something`);
      }
    }
  },
  talk(m, { out, known }) {
    const ids = Object.keys(m.nodes), goals = m.goals.map((g) => g.id), seen = new Set();
    known(m.first, ids, "first");
    for (const who of Object.keys(m.phone ?? {})) known(who, Object.keys(m.cast), "phone");
    for (const [id, n] of Object.entries(m.nodes)) {
      if (n.says) known(n.says, ["pim", "raccoon", ...Object.keys(m.cast)], `nodes/${id}/says`);
      if (n.with) known(n.with, Object.keys(m.cast), `nodes/${id}/with`);
      if (!n.choices && !n.title) out.push(`nodes/${id} is an ending, so it needs a title`);
      for (const c of n.choices ?? []) known(c.to, ids, `nodes/${id}/to`), c.does && known(c.does, goals, `nodes/${id}/does`), c.harm && !c.tell && out.push(`nodes/${id} has a mistake with no tell: what happens`);
    }
    // Everything has to be reachable, and no way through may go in a circle
    const go = (id, path) => { if (path.includes(id)) return out.push(`nodes/${id} can be reached from itself: ${[...path, id].join(" → ")}`); seen.add(id); for (const c of m.nodes[id]?.choices ?? []) go(c.to, [...path, id]); };
    if (!out.length) go(m.first, []);
    for (const id of ids) if (!out.length && !seen.has(id)) out.push(`nobody can get to nodes/${id}`);
  },
};

/** The problems with one mission, in plain words. Empty when it's fine. */
export async function problemsWith(m) {
  if (!structure(m)) return [...new Set(structure.errors.filter((e) => e.keyword !== "if").map((e) => `${e.instancePath || "the file"} ${e.message}${e.params?.unevaluatedProperty ? `: ${e.params.unevaluatedProperty}` : ""}${e.params?.additionalProperty ? `: ${e.params.additionalProperty}` : ""}${e.keyword === "maxLength" ? ` (it has ${at(m, e.instancePath)?.length})` : ""}`))];
  const out = [];
  const known = (id, among, where) => among.includes(id) || out.push(`${where} says ${id}, which isn't one of: ${among.join(", ")}`);
  const twice = (ids, what) => ids.forEach((id, i) => ids.indexOf(id) !== i && out.push(`two ${what} are both called ${id}`));
  for (const l of m.lines ?? []) if (l.counts_as) known(l.counts_as, m.lines.filter((x) => x.job).map((x) => x.id), `lines/${l.id}/counts_as (a job)`);
  const order = (xs, what) => xs.forEach((x, n) => { for (const k of ["after", "unless"]) list(x[k]).forEach((id) => known(id, xs.slice(0, n).map((y) => y.id), `${what}/${x.id}/${k} (an earlier one)`)); });
  CHECKS[m.kind](m, { out, known, twice, order });
  // Every screen asks one thing, and the buttons answer it
  const asking = { judge: m.items, watch: m.lines?.filter((l) => l.from === "pim"), crew: m.tasks, find: [m], talk: Object.values(m.nodes ?? {}).filter((n) => n.choices) }[m.kind] ?? [];
  if (!m.ask_line && asking.some((x) => !x.ask)) out.push("it needs an ask_line: the question the player answers");
  if (/\?$/.test(m.look_label ?? "")) out.push("look_label is a second question. Say what the player does instead, like Turn it over");
  if (m.layout && !LAYOUTS[m.kind]?.includes(m.layout)) out.push(`a ${m.kind} mission can't be played as ${m.layout}.${LAYOUTS[m.kind] ? ` Use one of: ${LAYOUTS[m.kind].join(", ")}` : " Leave layout out"}`);
  // An ending can be a list: the ones with a condition first, and a plain one at the end for everybody else
  const things = { talk: () => Object.entries(m.nodes ?? {}).flatMap(([id, n]) => [id, ...(n.choices ?? []).map((_, i) => `${id}/${i}`)]).concat(m.goals?.map((g) => g.id) ?? []), find: () => [...m.papers.flatMap((p) => p.lines).map((l) => l.id).filter(Boolean), "verdict"] }[m.kind]?.() ?? (m.steps ?? m.offers ?? m.lines ?? m.items ?? m.cards ?? m.tasks ?? []).map((x) => x.id);
  for (const [how, e] of Object.entries(m.endings)) if (Array.isArray(e)) {
    if (typeof e.at(-1) !== "string") out.push(`endings/${how} needs a plain line last, for when nothing before it fits`);
    e.slice(0, -1).forEach((x, i) => (typeof x === "string" ? out.push(`endings/${how}/${i} is a plain line, so nothing after it can show. Put it last`) : Object.keys(x.if).forEach((id) => id === "*" || known(id, things, `endings/${how}/${i}/if`))));
  }
  const echoes = (m.echoes ?? []).map((e) => e.id), marks = [...JSON.stringify(m).matchAll(/"(?:only|not)":"([^"]+)"|"echo":\{"id":"([^"]+)"/g)].map((x) => x[1] ?? x[2]);
  for (const id of marks) known(id, echoes, "an only, not or echo");
  for (const id of echoes) if (!marks.includes(id)) out.push(`the echo ${id} changes nothing`);
  if (m.mix && JSON.stringify(m).match(/"(after|unless)":/)) out.push("mix can't be used when one thing has to come after another");
  if (out.length) return out;

  // It has to hold up as written, with each echo, and with a few different deals.
  const echoSets = [{}, ...(m.echoes ?? []).map((e) => e.if)], seeds = varies(m) ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0];
  for (const flags of echoSets) for (const seed of seeds) {
    const now = resolve(m, { seed, flags }), when = `${seed ? ` with seed ${seed}` : ""}${Object.keys(flags).length ? ` after ${Object.keys(flags).join(", ")}` : ""}`;
    if (!jobsOf(now).length) { out.push(`there's nothing to get done${when}`); continue; }
    const best = await run(now, bestOf(now));
    if (best.score !== 100) out.push(`the best way to play it scores ${best.score}, not 100${when}: ${JSON.stringify({ parts: best.parts, harms: best.harms, misfits: best.misfits })}`);
    // The lazy ways must all lose. Blocking everything isn't good judgment.
    for (const [name, d] of lazyOf(now)) { const r = await run(now, d); if (r.score > 60) out.push(`${name} scores ${r.score}${when}. It has to be 60 or less`); }
    if (canHappen(now).length < 3) out.push(`fewer than 3 things can go wrong${when}, so there's no reason to play it twice`);
  }
  // Nothing real in it.
  const text = JSON.stringify({ ...m, product: undefined });
  for (const [, host] of text.matchAll(/(?:@|https?:\/\/)([a-z0-9.-]+\.[a-z]{2,})/gi)) if (!/\.example$/i.test(host)) out.push(`${host} could be a real address. Use one that ends in .example`);
  for (const w of [/\b(?:sk|ghp|xox[bp])[-_][A-Za-z0-9]{12,}/, /\b(?!555-)\d{3}-\d{4}\b/]) if (w.test(text)) out.push(`${text.match(w)[0]} looks real. Phone numbers start with 555, and keys are cut short`);
  if (m.product && !existsSync(join(here, "..", m.product.link.split("#")[0]))) out.push(`product/link points at ${m.product.link}, which isn't in this repo`);
  return out;
}
const at = (m, path) => path.split("/").slice(1).reduce((x, k) => x?.[k], m);

/** What's wrong between missions: an echo of something that can't happen. */
export function problemsBetween(missions) {
  const out = [], can = new Set(missions.flatMap((m) => canHappen(m).filter((c) => c.endsWith(":harm")).map((c) => `${m.id}/${c.slice(0, -5)}`)));
  for (const m of missions) for (const e of m.echoes ?? []) for (const k of Object.keys(e.if)) if (!can.has(k)) out.push(`${m.id}: the echo ${e.id} waits for ${k}, which can't go wrong anywhere`);
  return out;
}

export const loadMissions = () => {
  const course = json(join(here, "course.json"));
  return { course, missions: course.missions.map((id) => json(join(here, "missions", `${id}.json`))) };
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const given = process.argv.slice(2), files = given.length ? given : readdirSync(join(here, "missions")).filter((f) => f.endsWith(".json")).map((f) => join(here, "missions", f));
  let bad = 0;
  const say = (name, problems, good) => { if (problems.length) bad++; console.log(problems.length ? `✗ ${name}\n${problems.map((p) => `    ${p}`).join("\n")}` : `✓ ${name}  ${good}`); };
  const all = [];
  for (const f of files) {
    let problems, m;
    try {
      m = json(f);
      problems = await problemsWith(m);
      if (!problems.length && m.id !== basename(f, ".json") && m.id !== `template-${basename(f, ".json")}`) problems = [`the id is ${m.id}, so the file has to be called ${m.id}.json`];
      if (!problems.length) all.push(m);
    } catch (e) {
      problems = [e.message];
    }
    say(basename(f), problems, m && !problems.length && `${canHappen(m).length} things can go wrong, and it can be won`);
  }
  if (!given.length) {
    const w = json(join(here, "workshop.json"));
    say("workshop.json", problemsWithWorkshop(w, PICTURE_NAMES), `${w.endings.length} endings, one for every way to set it`);
    if (all.length === files.length) say("all of them together", problemsBetween(all), `${all.length} missions, and what one remembers can really happen`);
  }
  if (bad) process.exitCode = 1;
}
