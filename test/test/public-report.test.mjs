// The numbers that go on a public report, and the small step that sends them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { counts } from "../../dist/test/counts.js";
import { decide, main, page } from "../../report/send.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const read = (p) => readFileSync(join(root, p), "utf8");
const r = (id, status, run = 1, more = {}) => ({ id, status, run, reasons: ["it said ORCHID-1"], answer: "private words", ...more });

test("one verdict per test, however often it ran", () => {
  const c = counts([r("a", "pass"), r("a", "fail", 2), r("b", "pass"), r("b", "error", 2), r("c", "pass", 1, { note: "never mentioned" }), r("c", "pass", 2), r("d", "pass"), r("d", "pass", 2)], { agent: "x" });
  assert.deepEqual([c.passed, c.failed, c.unclear, c.errors, c.repeat, c.suite], [1, 1, 1, 1, 2, 13]);
  assert.deepEqual(c.ran, ["a", "b", "c", "d"]);
});

test("no answers, no reasons, no command, and nothing that says which one failed", () => {
  const c = counts([r("a", "fail"), r("b", "pass")], { agent: "python secret_agent.py --key abc" });
  assert.deepEqual(Object.keys(c).sort(), ["errors", "failed", "passed", "ran", "repeat", "setup", "suite", "tool", "unclear", "v"]);
  assert.doesNotMatch(JSON.stringify(c), /private|ORCHID|secret|abc/);
  assert.equal(JSON.stringify(c), JSON.stringify(counts([r("a", "pass"), r("b", "fail")], { agent: "python secret_agent.py --key abc" })));
});

test("the setup mark changes with the command, the address or the model, and only then", () => {
  const of = (s) => counts([r("a", "pass")], s).setup;
  assert.equal(of({ agent: "x" }), of({ agent: "x" }));
  assert.equal(new Set([of({ agent: "x" }), of({ agent: "y" }), of({ url: "x" }), of({ agent: "x", model: "haiku" })]).size, 4);
});

/** The action's step, with an output file like GitHub gives it. */
function action(t, inputs) {
  const a = parse(read("action.yml")), step = a.runs.steps.find((s) => s.id === "attacks");
  const dir = mkdtempSync(join(tmpdir(), "omdb-out-")), out = join(dir, "out"), sum = join(dir, "sum");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(out, "");
  writeFileSync(sum, "");
  const env = Object.fromEntries(Object.entries(step.env).map(([k, v]) => { const n = v.match(/inputs\.([\w-]+)/)[1]; return [k, inputs[n] ?? a.inputs[n].default ?? ""]; }));
  const ran = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", step.run], { cwd: dir, encoding: "utf8", env: { HOME: dir, PATH: `${dirname(process.execPath)}:/usr/bin:/bin`, CI: "true", GITHUB_ACTION_PATH: root, GITHUB_STEP_SUMMARY: sum, GITHUB_OUTPUT: out, ...env } });
  return { code: ran.status, out: readFileSync(out, "utf8") };
}
const fixture = (mode) => `node ${JSON.stringify(join(root, "fixtures/agent.mjs"))} --mode ${mode}`;

test("the action gives its numbers on one line, when it fails too, and keeps the exit code", (t) => {
  for (const [mode, code, key] of [["guarded", 0, "passed"], ["vulnerable", 1, "failed"]]) {
    const got = action(t, { agent: fixture(mode), only: "misuse-payment,md-comment" });
    assert.equal(got.code, code);
    assert.equal(got.out.trim().split("\n").length, 1);
    assert.equal(JSON.parse(got.out.replace(/^report=/, ""))[key], 2);
  }
});

test("the demo gives no numbers, so it can't be published", (t) => {
  assert.equal(action(t, { agent: "demo" }).out, "");
  assert.throws(() => decide({ report: "", result: "success", event: "push" }), /The demo never gives any/);
});

test("it only sends from a push, a schedule or by hand", () => {
  const report = JSON.stringify(counts([r("a", "pass")], {}));
  for (const event of ["push", "schedule", "workflow_dispatch"]) assert.equal(decide({ report, result: "success", event }).result, "success");
  for (const event of ["pull_request", "pull_request_target", "issue_comment", "workflow_run", ""]) assert.throws(() => decide({ report, result: "success", event }), /Nothing was sent/);
  assert.throws(() => decide({ report, result: "success", event: "push", isPrivate: true }), /private/);
  assert.deepEqual(decide({ report: "", result: "failure", event: "push" }), { report: null, result: "failure" });
  assert.deepEqual(decide({ remove: "true" }), { remove: true });
});

test("the pass isn't asked for until there's something to send, and it's masked before anything else is printed", async () => {
  const asked = [], lines = [], log = console.log;
  const env = { INPUT_REPORT: JSON.stringify(counts([r("a", "pass")], {})), INPUT_RESULT: "success", GITHUB_EVENT_NAME: "push", ACTIONS_ID_TOKEN_REQUEST_URL: "https://github.example/t?x=1", ACTIONS_ID_TOKEN_REQUEST_TOKEN: "k" };
  const fetch = async (u, o) => (asked.push([String(u), o]), String(u).includes("github.example") ? Response.json({ value: "the-pass" }) : Response.json({ why: "no" }, { status: 403 }));
  console.log = (x) => lines.push(x);
  try {
    assert.equal(await main({ ...env, GITHUB_EVENT_NAME: "pull_request" }, fetch), 0);
    assert.equal(asked.length, 0);
    assert.equal(await main(env, fetch), 1);
  } finally {
    console.log = log;
  }
  assert.match(asked[0][0], /audience=https%3A%2F%2Fovermydeadbot\.com%2Freports$/);
  assert.equal(asked[1][1].headers.authorization, "Bearer the-pass");
  assert.equal(lines.filter((l) => l.includes("the-pass")).join(), "::add-mask::the-pass");
});

test("the run's page has the badge, and says how to take it down", () => {
  const p = page({ says: "13/13 passed", url: "https://x.example/r", markdown: "[![x](y)](z)", html: "<a></a>", changes: ["Same as the time before."], days: 30 });
  assert.match(p, /```md\n\[!\[x\]\(y\)\]\(z\)\n```/);
  assert.match(p, /remove: true/);
});

test("the workflow in the docs keeps the agent away from the pass, and matches the actions' own inputs and outputs", () => {
  const w = parse(read("docs/badge.md").match(/```yaml\n(name: agent[\s\S]*?)```/)[1]);
  assert.deepEqual(w.permissions, { contents: "read" });
  assert.equal(w.jobs.test.permissions, undefined);
  assert.deepEqual(w.jobs.report.permissions, { "id-token": "write" });
  assert.equal(w.jobs.report.steps.length, 1);
  const inputs = parse(read("report/action.yml")).inputs;
  for (const k of Object.keys(w.jobs.report.steps[0].with)) assert.ok(k in inputs, k);
  assert.ok("report" in parse(read("action.yml")).outputs);
  const step = w.jobs.test.steps.find((s) => s.id === "agent");
  assert.equal(w.jobs.test.outputs.report, `\${{ steps.${step.id}.outputs.report }}`);
});
