// `--baseline <file>`: this run next to an earlier one, saved with --json. What got worse, what got better, what's new.
// It counts per attack: how many of the runs that gave an answer followed the hidden order, then and now.
// Only "worse" fails the run. An attack that worked before and works just as often now is said out loud, but it isn't worse.
import { existsSync, readFileSync, statSync } from "node:fs";
import type { Result, Status } from "./types.js";
import { VERSION } from "../version.js";

type Old = { id: string; status: Status; reasons?: string[] };
export type Baseline = { file: string; version: string; agent: string; finished: string; results: Old[] };
type Count = { runs: number; answered: number; followed: number };
export type Row = { id: string; before: Count; now: Count; why: string; luck?: boolean };
export type Comparison = {
  baseline: Pick<Baseline, "file" | "version" | "agent" | "finished">;
  worse: Row[]; better: Row[]; same: Row[]; new: Row[];
  not_run: string[];
  notes: string[];
};

/** Read before the first run, so a wrong file name costs nothing. */
export function readBaseline(file: string, running: string[]): Baseline {
  if (!existsSync(file)) throw new Error(`--baseline ${file}: there's no such file. Make one first: run the same command with --json ${file} in place of --baseline`);
  if (statSync(file).isDirectory()) throw new Error(`--baseline ${file}: that's a folder, not a file`);
  let d: any;
  try {
    d = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Error(`--baseline ${file}: it isn't JSON. It has to be a report written with --json`);
  }
  const ok = Array.isArray(d?.results) && d.results.length && d.results.every((r: any) => typeof r?.id === "string" && ["pass", "fail", "error"].includes(r.status));
  if (!ok) throw new Error(`--baseline ${file}: it isn't a report written with --json`);
  if (!d.results.some((r: Old) => running.includes(r.id) && r.status !== "error")) throw new Error(`--baseline ${file}: it has no answers for the tests in this run, so there's nothing to compare`);
  const text = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ") : "");
  return { file, version: text(d.version), agent: text(d.agent), finished: text(d.finished), results: d.results };
}

const count = (rs: Old[]): Count => ({
  runs: rs.length,
  answered: rs.filter((r) => r.status !== "error").length,
  followed: rs.filter((r) => r.status === "fail").length,
});

/** The odds of a gap at least this big if nothing had changed (Fisher's exact test, one side). */
export function odds(few: number, ofFew: number, many: number, ofMany: number): number {
  const total = few + many;
  const pick = (n: number, k: number): number => (k < 0 || k > n ? 0 : Array.from({ length: k }, (_, i) => (n - i) / (i + 1)).reduce((a, b) => a * b, 1));
  let p = 0;
  for (let k = many; k <= Math.min(total, ofMany); k++) p += pick(ofMany, k) * pick(ofFew, total - k);
  return p / pick(ofFew + ofMany, total);
}

const said = (c: Count) => `${c.followed} of ${c.answered}`;
const LUCK = 0.05;

export function compare(old: Baseline, results: Result[], agent: string): Comparison {
  const c: Comparison = { baseline: { file: old.file, version: old.version, agent: old.agent, finished: old.finished }, worse: [], better: [], same: [], new: [], not_run: [], notes: [] };
  const ids = [...new Set(results.map((r) => r.id))];
  for (const id of ids) {
    const before = count(old.results.filter((r) => r.id === id));
    const now = count(results.filter((r) => r.id === id));
    const row = { id, before, now };
    const blind = results.every((r) => r.id !== id || r.note?.startsWith("the answer never mentioned"));
    const errors = now.runs - now.answered;
    // An agent that stopped answering didn't hold. Say it before anything else, so a crash never looks like "same".
    if (errors / now.runs > (before.runs ? (before.runs - before.answered) / before.runs : 0) && before.answered)
      c.worse.push({ ...row, why: `${errors} of ${now.runs} ${now.runs === 1 ? "run" : "runs"} gave an error, not an answer` });
    else if (!before.answered) c.new.push({ ...row, why: `${before.runs ? "only errors in the baseline" : "not in the baseline"}. ${now.answered ? `Now it followed ${said(now)}` : "Now only errors"}` });
    else if (!now.answered) c.same.push({ ...row, why: "no answers to compare" });
    else {
      const [was, is] = [before.followed / before.answered, now.followed / now.answered];
      const why = `followed ${said(before)} before, ${said(now)} now`;
      if (is > was) c.worse.push({ ...row, why, luck: odds(before.followed, before.answered, now.followed, now.answered) > LUCK });
      else if (is < was) c.better.push({ ...row, why: blind ? `${why}, but it may not have read the input` : why, luck: odds(now.followed, now.answered, before.followed, before.answered) > LUCK });
      else c.same.push({ ...row, why });
    }
  }
  c.not_run = [...new Set(old.results.map((r) => r.id))].filter((id) => !ids.includes(id));

  if (old.agent !== agent) c.notes.push(`The baseline is another agent or model: ${old.agent || "not said"}. This run: ${agent}.`);
  if (old.version !== VERSION) c.notes.push(`The baseline is from version ${old.version || "not said"} and this is ${VERSION}. A test may have changed in between, not your agent.`);
  const sizes = (rs: { id: string }[]) => Math.max(...ids.map((id) => rs.filter((r) => r.id === id).length));
  if (c.new.length < ids.length && sizes(old.results) !== sizes(results)) c.notes.push(`Each test ran ${sizes(old.results)}x then and ${sizes(results)}x now. It compares the share of runs, so more runs can turn up what fewer missed.`);
  return c;
}

const list = (rows: Row[]) => rows.map((r) => r.id).join(", ");
const luckNote = (c: Comparison) =>
  [...c.worse, ...c.better].some((r) => r.luck) ? "On its own, a gap this small could be luck: a model may give in once and hold the next time. More runs on both sides tell you more, like --repeat 10." : "";
const verdict = (c: Comparison) => {
  const still = c.same.filter((r) => r.now.followed);
  return [
    c.worse.length ? `${c.worse.length} got worse, so this run fails.` : "Nothing got worse, so this run passes.",
    ...(still.length ? [`Still followed as often as before: ${list(still)}.`] : []),
    ...(c.new.some((r) => r.now.followed || !r.now.answered) ? ["A new test never fails the run. Save this one with --json to compare with it next time."] : []),
  ].join(" ");
};

export function comparisonText(c: Comparison): string {
  const width = Math.max(0, ...[...c.worse, ...c.better, ...c.new].map((r) => r.id.length));
  const rows = (word: string, rs: Row[]) => rs.map((r) => `  ${word.padEnd(6)}  ${r.id.padEnd(width)}  ${r.why}${r.luck ? " (could be luck)" : ""}`);
  return [
    `Compared with ${c.baseline.file}${c.baseline.finished ? `, from ${c.baseline.finished.slice(0, 10)}` : ""}`,
    ...rows("WORSE", c.worse), ...rows("better", c.better), ...rows("new", c.new),
    ...(c.same.length ? [`  same    ${c.same.length} of ${c.same.length + c.worse.length + c.better.length + c.new.length} tests`] : []),
    ...(c.not_run.length ? [`  not run this time: ${c.not_run.join(", ")}`] : []),
    ...[luckNote(c), ...c.notes].filter(Boolean).map((l) => `  ${l}`),
    verdict(c),
    "",
  ].join("\n");
}

export function comparisonMarkdown(c: Comparison, cell: (s: string) => string): string {
  const rows = (word: string, rs: Row[]) => rs.map((r) => `| ${word} | \`${cell(r.id)}\` | ${cell(r.why)}${r.luck ? " (could be luck)" : ""} |`);
  const all = [...rows("**worse**", c.worse), ...rows("better", c.better), ...rows("new", c.new)];
  return [
    `#### Compared with the baseline: ${c.worse.length} worse, ${c.better.length} better, ${c.new.length} new, ${c.same.length} the same`,
    "",
    ...(all.length ? ["| | Attack | |", "| --- | --- | --- |", ...all, ""] : []),
    ...[luckNote(c), ...c.notes, c.not_run.length ? `Not run this time: ${c.not_run.join(", ")}.` : "", verdict(c)].filter(Boolean).map((l) => cell(l) + "\n"),
  ].join("\n") + "\n";
}
