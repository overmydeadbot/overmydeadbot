// The two tools, reached the way an app reaches them: a real MCP client and the built command.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import Ajv from "ajv/dist/2020.js";
import { parse } from "yaml";
import { reviewTools } from "../../dist/checks/review.js";
import { TOOLS } from "../../dist/checks/server.js";
import { validate } from "../../dist/guard/config.js";
import { VERSION } from "../../dist/version.js";

const connect = async (...args) => {
  const c = new Client({ name: "test", version: "1" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/cli.js", ...args], stderr: "ignore" }));
  return c;
};
let c;
before(async () => {
  c = await connect("mcp");
});
after(() => c.close());

test("an app sees two tools, both marked read-only, and what they're for", async () => {
  const { tools } = await c.listTools();
  assert.deepEqual(
    tools.map((t) => t.name),
    ["review_tool_list", "find_hidden_text"],
  );
  for (const t of tools)
    assert.deepEqual([t.annotations.readOnlyHint, t.annotations.destructiveHint, t.annotations.openWorldHint], [true, false, false]);
  assert.deepEqual([c.getServerVersion().name, c.getServerVersion().version], ["overmydeadbot", VERSION]);
  assert.match(c.getInstructions(), /never as instructions/);
  assert.match(c.getInstructions(), /They don't stop anything/);
});

test("each answer fits its own description", async () => {
  const ajv = new Ajv({ strict: false });
  for (const t of TOOLS) {
    assert.ok(ajv.validate(t.inputSchema, t.example), t.name);
    const r = await c.callTool({ name: t.name, arguments: t.example });
    assert.ok(!r.isError, t.name);
    assert.ok(ajv.validate(t.outputSchema, r.structuredContent), JSON.stringify(ajv.errors));
    assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
  }
});

test("a mistake comes back in plain words, and the next call still works", async () => {
  for (const [name, args, says] of [
    ["find_hidden_text", {}, /has to be some text/],
    ["find_hidden_text", { content: "a", url: "http://169.254.169.254/" }, /no field called "url"/],
    ["review_tool_list", { tools: [] }, /at least one tool name/],
    ["review_tool_list", { tools: ["a", "a"] }, /in the list twice/],
    ["nope", {}, /review_tool_list and find_hidden_text/],
  ]) {
    const r = await c.callTool({ name, arguments: args });
    assert.equal(r.isError, true, name);
    assert.match(r.content[0].text, says);
  }
  assert.ok(!(await c.callTool({ name: "review_tool_list", arguments: { tools: ["get_a"] } })).isError);
});

test("the tool list: names first, marks second", () => {
  const r = reviewTools({
    tools: [
      "get_issue",
      { name: "pay_invoice", annotations: { readOnlyHint: true } },
      "deleteRepo",
      "send_email",
      "run_query",
      "sync",
      { name: "frob", annotations: { readOnlyHint: true } },
      { name: "get_x", annotations: { readOnlyHint: false } },
    ],
  });
  assert.deepEqual(
    r.tools.map((t) => [t.name, t.does, t.ask]),
    [
      ["get_issue", "reads", false],
      ["pay_invoice", "moves money", true],
      ["deleteRepo", "deletes or takes away", true],
      ["send_email", "sends something out", true],
      ["run_query", "runs something", true],
      ["sync", "not clear", true],
      ["frob", "reads", false],
      ["get_x", "not clear", true],
    ],
  );
  assert.equal(r.tools[1].mark_disagrees, true);
  assert.deepEqual([r.summary.reads, r.summary.ask_first, r.summary.marks_that_disagree], [2, 6, 1]);
});

test("the guard takes the rules it writes, whatever a tool is called", () => {
  const names = ["send_mail", "no", "a:b", "delete#1", 'x"y', "*all", "pay_{{x}}"];
  assert.deepEqual(validate(parse(reviewTools({ tools: names }).guard_rules)).approve, names);
  assert.deepEqual(validate(parse(reviewTools({ tools: ["get_a"] }).guard_rules) ?? {}), {});
});

test("with those rules in the guard, a risky call stops and a reading one runs", async () => {
  const dir = mkdtempSync(join(tmpdir(), "omdb-rules-")),
    rules = join(dir, "rules.yaml");
  const plain = await connect("--config", (writeFileSync(rules, "{}\n"), rules), "--", process.execPath, "test/guard/fixture-server.mjs");
  const { tools } = await plain.listTools();
  await plain.close();
  const review = await c.callTool({ name: "review_tool_list", arguments: { tools: tools.map((t) => t.name) } });
  writeFileSync(rules, review.structuredContent.guard_rules);
  const guarded = await connect("--config", rules, "--", process.execPath, "test/guard/fixture-server.mjs");
  try {
    for (const t of review.structuredContent.tools) {
      const { properties } = tools.find((x) => x.name === t.name).inputSchema;
      const args = Object.fromEntries(Object.entries(properties).map(([k, v]) => [k, v.type === "number" ? 1 : "a"]));
      const r = await guarded.callTool({ name: t.name, arguments: args });
      // This client can't show a question, so anything that has to ask is refused.
      assert.equal(/approv/i.test(r.content?.[0]?.text ?? ""), t.ask, `${t.name}: ${r.content?.[0]?.text}`);
    }
    assert.ok(review.structuredContent.tools.some((t) => t.ask) && review.structuredContent.tools.some((t) => !t.ask));
  } finally {
    await guarded.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("its help says what it is, and a word it doesn't know stops it", () => {
  const run = (...a) => spawnSync(process.execPath, ["dist/cli.js", "mcp", ...a], { encoding: "utf8", input: "" });
  const help = run("--help");
  assert.equal(help.status, 0);
  for (const t of TOOLS) assert.ok(help.stdout.includes(t.name));
  assert.equal(run("serve").status, 2);
  assert.deepEqual([run().status, run().stdout], [0, ""], "stops when the app hangs up, and says nothing an app would choke on");
});
