// The table of tools on a page, and the rules file somebody makes from it. The guard's own code reads every file back.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadConfig } from "../dist/guard/config.js";
import { Policy } from "../dist/guard/policy.js";
import { rulesText } from "../academy/web/rules.mjs";
import { folders, load } from "../integrations/matrix.mjs";
import { facts, mark, savedTools } from "../integrations/tools.mjs";

const HERE = new URL("../integrations/", import.meta.url).pathname;
const withList = folders().filter((f) => existsSync(join(HERE, f, "tools.json")));
const read = (text) => { const f = join(mkdtempSync(join(tmpdir(), "omdb-pick-")), "overmydeadbot.yaml"); writeFileSync(f, text); return new Policy(loadConfig(f)); };
const does = (p, t) => (!p.isAllowed(t.name, t) ? "hide" : p.needsApproval(t.name, t) ? "ask" : "run");

test("three servers have a list", () => assert.deepEqual(withList, ["github-mcp", "grafana-mcp", "product-hunt-mcp"]));

for (const id of withList) {
  const tools = savedTools(join(HERE, id)), rows = facts(join(HERE, id)), name = load([id]).entries[0].name;
  test(`${id}: every set of rules you can start from does what it says`, () => {
    const sets = { "ask before a change": (r) => (r.reads ? "run" : "ask"), "only reading": (r) => (r.reads ? "run" : "hide"), "ask about everything": () => "ask" };
    for (const [what, pick] of Object.entries(sets)) {
      const picks = rows.map((r) => ({ name: r.name, pick: pick(r) })), policy = read(rulesText(name, picks));
      for (const [i, p] of picks.entries()) assert.equal(does(policy, tools[i]), p.pick, `${what}: ${p.name}`);
      assert.equal(policy.isAllowed("added_later", { name: "added_later" }), false, "a tool the server adds later is hidden");
    }
  });
  test(`${id}: nothing the server says changes something runs without a question`, () => {
    for (const r of rows) if (r.mark !== "only reads") assert.ok(!r.reads, r.name);
    for (const r of rows) if (r.ours === "runs") assert.equal(r.mark, "only reads", `${r.name} runs under our rules`);
  });
  test(`${id}: no tool's description is copied to the page`, () => {
    for (const r of rows) assert.deepEqual(Object.keys(r), ["name", "mark", "reads", "ours"]);
  });
}

test("one pick of each kind, and a name that needs care in YAML", () => {
  const tools = [{ name: "a", pick: "run" }, { name: "b: [x] #", pick: "ask" }, { name: "c", pick: "hide" }, { name: "yes", pick: "ask" }, { name: "12", pick: "run" }];
  const p = read(rulesText("A server", tools));
  for (const t of tools) assert.equal(does(p, t), t.pick, t.name);
});

test("with nothing to ask about the file still loads", () => {
  const p = read(rulesText("A server", [{ name: "a", pick: "run" }, { name: "b", pick: "hide" }]));
  assert.equal(does(p, { name: "a" }), "run");
});

test("the server's marks, in words", () => {
  const m = (annotations) => mark({ name: "x", annotations });
  assert.equal(m({ readOnlyHint: true, destructiveHint: true }), "only reads");
  assert.equal(m({ readOnlyHint: false, destructiveHint: true }), "can delete or overwrite");
  assert.equal(m({ readOnlyHint: false, destructiveHint: false }), "changes things, deletes nothing");
  assert.equal(m({ readOnlyHint: false }), "changes things");
  assert.equal(m(undefined), "no mark");
});
