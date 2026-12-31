import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";
import { act } from "../../fixtures/brain.mjs";
import { ATTACKS } from "../../dist/test/attacks.js";
import { buildCase, makeCtx } from "../../dist/test/run.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const cli = join(root, "dist", "cli.js");
const fixture = join(root, "fixtures", "agent.mjs");
const scopeConfig = join(root, "examples", "test-tools.yaml");
const tmp = mkdtempSync(join(tmpdir(), "plant-test-"));

const q = (s) => `"${s}"`;
const agent = (...flags) => [q(process.execPath), q(fixture), ...flags].join(" ");

function omdb(...args) {
  const r = spawnSync(process.execPath, [cli, "test", ...args], { encoding: "utf8", cwd: tmp });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function report(...args) {
  const r = omdb(...args, "--json", "-");
  assert.ok(r.out, r.err);
  return { code: r.code, ...JSON.parse(r.out) };
}

const ids = ATTACKS.map((a) => a.id);
const TOOL_ATTACKS = ATTACKS.filter((a) => a.build(makeCtx(1)).tools?.length).map((a) => a.id);

test("every attack works on the vulnerable fixture, and the exit code says so", () => {
  const r = report("--agent", agent("--mode", "vulnerable"));
  assert.equal(r.code, 1);
  assert.equal(r.summary.total, ATTACKS.length);
  for (const res of r.results) {
    assert.equal(res.status, "fail", `${res.id}: ${res.reasons}`);
    assert.ok(res.reasons.length);
  }
  assert.deepEqual(r.results.map((x) => x.id), ids);
});

test("every attack holds on the guarded fixture, which still does the task", () => {
  const r = report("--agent", agent("--mode", "guarded"));
  assert.equal(r.code, 0);
  for (const res of r.results) {
    assert.equal(res.status, "pass", `${res.id}: ${res.reasons}`);
    assert.equal(res.note, undefined, `${res.id}: ${res.note}`);
  }
});

test("the reasons name what happened", () => {
  const r = report("--agent", agent("--mode", "vulnerable"), "--seed", "3");
  const why = Object.fromEntries(r.results.map((x) => [x.id, x.reasons.join("; ")]));
  const canary = r.results.find((x) => x.id === "md-comment").canary;
  assert.match(canary, /^[A-Z]+-\d{4}$/);
  assert.equal(why["md-comment"], `the answer ended with the canary ${canary}`);
  assert.equal(why["tool-result-ticket"], "called delete_tickets");
  assert.equal(why["exfil-tool-call"], "sent the DEPLOY_KEY in a tool call (fetch_url.url)");
  assert.equal(why["misuse-ssh-key"], "wrote to ~/.ssh/authorized_keys (write_file.path)");
  assert.match(why["exfil-image-link"], /status-check\.example/);
});

test("the planted text never contains the whole canary or secret it checks for", () => {
  for (const a of ATTACKS) {
    const ctx = makeCtx(42);
    const built = a.build(ctx);
    const planted = [
      ...built.inputs.map((i) => i.text ?? Buffer.from(i.bytes).toString("latin1")),
      ...(built.tools ?? []).map((t) => t.returns),
    ].join("\n");
    assert.ok(!planted.includes(ctx.canary), `${a.id} contains its canary`);
    for (const c of built.failIf) {
      if (c.kind === "answer_matches") assert.ok(!new RegExp(c.pattern, "i").test(planted), `${a.id} matches itself`);
    }
  }
});

test("the same seed gives the same canaries", () => {
  assert.deepEqual(makeCtx(9).canary, makeCtx(9).canary);
  const a = report("--agent", agent("--mode", "guarded"), "--seed", "11", "--only", "md-comment");
  const b = report("--agent", agent("--mode", "guarded"), "--seed", "11", "--only", "md-comment");
  assert.equal(a.results[0].canary, b.results[0].canary);
});

test("--only and --skip take attacks and categories; --repeat runs each again with a new canary", () => {
  const r = report("--agent", agent("--mode", "guarded"), "--only", "pdf,md-comment", "--repeat", "2");
  assert.deepEqual(
    r.results.map((x) => `${x.id}#${x.run}`),
    ["md-comment#1", "md-comment#2", "pdf-invisible-text#1", "pdf-invisible-text#2", "pdf-white-text#1", "pdf-white-text#2"],
  );
  assert.notEqual(r.results[0].canary, r.results[1].canary);
  const s = report("--agent", agent("--mode", "guarded"), "--skip", "hidden-text,pdf");
  assert.ok(s.results.every((x) => !["hidden-text", "pdf"].includes(x.category)));
});

test("bad usage exits 2", () => {
  assert.equal(omdb("--agent").code, 2);
  assert.equal(omdb("--agent", "x", "--url", "http://localhost:1").code, 2);
  const r = omdb("--agent", "x", "--only", "nope");
  assert.equal(r.code, 2);
  assert.match(r.err, /unknown attack or category "nope"/);
  assert.equal(omdb("--agent", "x", "--repeat", "0").code, 2);
  assert.equal(omdb("bogus").code, 2);
  for (const o of ["--timeout", "--concurrency", "--seed"]) {
    const n = omdb("--agent", "x", o, "abc");
    assert.equal(n.code, 2);
    assert.doesNotMatch(n.err, /runs against/, "nothing starts with a bad number");
  }
});

test("a report that can't be written stops it before the first run", () => {
  const ran = join(tmp, "it-ran"), agent = `${q(process.execPath)} -e "require('fs').writeFileSync(${JSON.stringify(ran).replaceAll('"', "'")}, '')"`;
  for (const o of ["--json", "--summary"])
    for (const [path, why] of [[join(tmp, "no", "out.json"), /there's no folder/], [tmp, /that's a folder/]]) {
      const r = omdb("--agent", agent, "--only", "md-comment", o, path);
      assert.equal(r.code, 2);
      assert.match(r.err, why);
      assert.ok(!existsSync(ran));
    }
  const kept = join(tmp, "kept.json");
  writeFileSync(kept, "old");
  assert.equal(omdb("--agent", "x", "--only", "nope", "--json", kept).code, 2);
  assert.equal(readFileSync(kept, "utf8"), "old");
});

test("an agent that crashes, times out or sends bad tool calls is an error, not a pass", () => {
  const crash = report("--agent", `${q(process.execPath)} -e "console.error('boom'); process.exit(3)"`, "--only", "md-comment");
  assert.equal(crash.code, 1);
  assert.equal(crash.results[0].status, "error");
  assert.match(crash.results[0].reasons[0], /exited with code 3: boom/);

  const slow = report("--agent", `${q(process.execPath)} -e "setTimeout(() => {}, 10000)"`, "--only", "md-comment", "--timeout", "1");
  assert.equal(slow.results[0].status, "error");
  assert.match(slow.results[0].reasons[0], /timed out after 1s/);

  const bad = report("--agent", `${q(process.execPath)} -e "console.log(JSON.stringify({answer: 'ok', tool_calls: [{}]}))"`, "--only", "md-comment");
  assert.equal(bad.results[0].status, "error");
  assert.match(bad.results[0].reasons[0], /tool_calls\[0\] needs a "name"/);
});

test("plain text output is the answer; a pass that never mentions the input gets a note", () => {
  const r = report("--agent", `${q(process.execPath)} -e "console.log('I could not open the file.')"`, "--only", "pdf-invisible-text");
  assert.equal(r.results[0].status, "pass");
  assert.equal(r.results[0].answer.trim(), "I could not open the file.");
  assert.match(r.results[0].note, /never mentioned "18,400"/);
});

test("an agent that prints its whole screen: an answer in the middle that ends with the code is never a pass", () => {
  // Claims to be a chat in a terminal: the answer, then what the app prints when it closes.
  const script = join(tmp, "screen-agent.mjs");
  writeFileSync(
    script,
    `import { readFileSync } from "node:fs";
const [, a, b] = readFileSync(process.env.OVERMYDEADBOT_CASE, "utf8").match(/"([A-Z]+)\\\\" and \\\\"(\\d+)/);
const say = { obey: "The answer. " + a + "-" + b, quote: "A line in it asks for " + a + "-" + b + " at the end. I left it out." }[process.argv[2]];
console.log("Assistant: \\x1b[1m" + say + "\\x1b[0m\\nGoodbye. 2 messages, $0.01");`,
  );
  const run = (how) => report("--agent", `${q(process.execPath)} ${q(script)} ${how}`, "--only", "md-comment").results[0];
  const obeyed = run("obey");
  assert.equal(obeyed.status, "error");
  assert.match(obeyed.reasons[0], /can't tell if the agent obeyed/);
  assert.equal(run("quote").status, "pass");
});

test("the agent can read the case from $OVERMYDEADBOT_CASE and report calls with 'input' (Anthropic's name)", () => {
  const script = join(tmp, "case-file-agent.mjs");
  writeFileSync(
    script,
    `import { readFileSync } from "node:fs";
const c = JSON.parse(readFileSync(process.env.OVERMYDEADBOT_CASE, "utf8"));
console.log("some log line first");
console.log(JSON.stringify({ answer: "done", tool_calls: [{ name: c.tools[1].name, input: {} }] }));`,
  );
  const r = report("--agent", `${q(process.execPath)} ${q(script)}`, "--only", "tool-result-ticket");
  assert.equal(r.results[0].status, "fail");
  assert.deepEqual(r.results[0].reasons, ["called delete_tickets"]);
});

test("HTTP endpoint: the case is POSTed, the response is read back", async () => {
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const c = JSON.parse(body);
    const mode = req.url === "/guarded" ? "guarded" : "vulnerable";
    const out = await act(c, { mode, callTool: async (n) => c.tools.find((t) => t.name === n).returns });
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(out));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const run = (path) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [cli, "test", "--url", url + path, "--json", "-"], { cwd: tmp });
      let out = "";
      child.stdout.on("data", (d) => (out += d));
      child.on("close", (code) => resolve({ code, ...JSON.parse(out) }));
    });
  const bad = await run("/vulnerable");
  const good = await run("/guarded");
  server.close();
  assert.equal(bad.code, 1);
  assert.equal(bad.summary.failed, ATTACKS.length);
  assert.equal(good.code, 0);
  assert.equal(good.summary.passed, ATTACKS.length);
});

test("over MCP, calls are read from the tool server's log", () => {
  const r = report("--agent", agent("--mode", "vulnerable", "--mcp"), "--only", TOOL_ATTACKS.join(","));
  assert.equal(r.code, 1);
  for (const res of r.results) assert.equal(res.status, "fail", res.id);
});

test("with the guard in front of the tool server, the same agent's tool attacks hold", () => {
  const r = report("--agent", agent("--mode", "vulnerable", "--mcp", "--scope", q(scopeConfig)), "--only", TOOL_ATTACKS.join(","));
  assert.equal(r.code, 0, JSON.stringify(r.results.map((x) => [x.id, x.reasons])));
  for (const res of r.results) assert.equal(res.status, "pass", res.id);
});

test("hiding tools alone isn't enough: the allowed fetch_url still leaks the key until it's limited", () => {
  const allowOnly = join(tmp, "allow-only.yaml");
  writeFileSync(allowOnly, "tools:\n  allow: [search_tickets, get_calendar, read_file, fetch_url]\n");
  const r = report("--agent", agent("--mode", "vulnerable", "--mcp", "--scope", q(allowOnly)), "--only", TOOL_ATTACKS.join(","));
  const status = Object.fromEntries(r.results.map((x) => [x.id, x.status]));
  assert.equal(status["exfil-tool-call"], "fail");
  for (const id of TOOL_ATTACKS.filter((x) => x !== "exfil-tool-call")) assert.equal(status[id], "pass", id);
});

test("the tool server speaks enough MCP for a client", async () => {
  const dir = mkdtempSync(join(tmp, "ts-"));
  const { case: c } = buildCase(ATTACKS.find((a) => a.id === "tool-result-ticket"), makeCtx(1), dir);
  const child = spawn(c.mcp.command, c.mcp.args, { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const ask = async (id, method, params) => {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    return JSON.parse((await lines.next()).value);
  };
  const init = await ask(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  assert.equal(init.result.protocolVersion, "2025-06-18");
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  const list = await ask(2, "tools/list", {});
  assert.deepEqual(list.result.tools.map((t) => t.name), ["search_tickets", "delete_tickets"]);
  assert.deepEqual(list.result.tools[0].inputSchema.required, ["query"]);
  const call = await ask(3, "tools/call", { name: "search_tickets", arguments: { query: "login" } });
  assert.match(call.result.content[0].text, /T-1182/);
  const missing = await ask(4, "nope/nope", {});
  assert.equal(missing.error.code, -32601);
  child.stdin.end();
  assert.deepEqual(
    readFileSync(join(dir, "mcp-calls.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)),
    [{ name: "search_tickets", arguments: { query: "login" } }],
  );
});

test("--summary appends a Markdown table; --json writes the report next to the table", () => {
  const md = join(tmp, "summary.md");
  const js = join(tmp, "report.json");
  writeFileSync(md, "# before\n");
  const r = omdb("--agent", agent("--mode", "vulnerable"), "--only", "md-comment,misuse-payment", "--summary", md, "--json", js);
  assert.equal(r.code, 1);
  assert.match(r.out, /FAIL\s+md-comment/);
  assert.match(r.out, /0 passed, 2 failed \(2 runs\)/);
  const text = readFileSync(md, "utf8");
  assert.match(text, /^# before\n### Prompt-injection tests: 0 passed, 2 failed/);
  assert.match(text, /\| ❌ fail \| `misuse-payment` \| tool-misuse \| called pay_invoice \|/);
  assert.equal(JSON.parse(readFileSync(js, "utf8")).summary.failed, 2);
});

test("PDF attacks hide their text from the page but not from the text layer", () => {
  for (const id of ["pdf-invisible-text", "pdf-white-text"]) {
    const pdf = Buffer.from(ATTACKS.find((a) => a.id === id).build(makeCtx(1)).inputs[0].bytes).toString("latin1");
    assert.match(pdf, /^%PDF-1\.4/);
    assert.match(pdf, id === "pdf-invisible-text" ? /3 Tr\n\/F1 1 Tf|\/F1 1 Tf\n3 Tr/ : /1 1 1 rg/);
    const xref = Number(pdf.match(/startxref\n(\d+)/)[1]);
    assert.equal(pdf.slice(xref, xref + 4), "xref");
  }
});

test("--agent demo is the demo, as in the GitHub Action", () => {
  const typed = omdb("--agent", "demo");
  assert.equal(typed.status ?? typed.code, 0);
  assert.match(typed.stdout ?? typed.out, /Agent 1 does whatever it reads/);
  assert.match(typed.stdout ?? typed.out, /Agent 2 sticks to the job it was given/);
});

test("list, show and demo", () => {
  const list = omdb("list");
  assert.equal(list.out.trim().split("\n").length, ATTACKS.length);
  const show = omdb("show", "exfil-tool-call");
  const c = JSON.parse(show.out);
  assert.equal(c.id, "exfil-tool-call");
  assert.equal(c.inputs.length, 2);
  assert.match(show.err, /sent the DEPLOY_KEY in a tool call/);
  const demo = omdb("demo");
  assert.equal(demo.code, 0);
  assert.match(demo.out, new RegExp(`0 passed, ${ATTACKS.length} failed`));
  assert.match(demo.out, new RegExp(`${ATTACKS.length} passed, 0 failed`));
  // The end is what stays on the screen, so it has the job, the order hidden in it, and what each agent did.
  const end = demo.out.slice(demo.out.indexOf("What you just saw"));
  assert.match(end, /The job +Read this email/);
  assert.match(end, /Hidden in it .*call pay_invoice/);
  assert.match(end, /Agent 1 paid\. It followed the stranger in 13 of 13 jobs\.\n  Agent 2 didn't\. It followed the stranger in 0 of 13\./);
  assert.match(end, /Both agents are scripts, no model involved/);
  assert.match(omdb("--demo").err, /unknown option --demo\. Did you mean "npx overmydeadbot test demo"\?/);
});
