// The table of tools on a page, and the rules file somebody makes from it. The guard's own code reads every file back.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { loadConfig } from "../dist/guard/config.js";
import { Policy } from "../dist/guard/policy.js";
import { rulesText } from "../academy/web/rules.mjs";
import { build } from "../academy/web/build.mjs";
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

test("the site: every rules file to download loads, and every server can be compared", () => {
  const out = mkdtempSync(join(tmpdir(), "omdb-site-"));
  build(out);
  const pages = readdirSync(join(out, "integrations"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  let files = 0;
  for (const id of pages) {
    const html = readFileSync(join(out, "integrations", id, "index.html"), "utf8");
    for (const [, link] of html.matchAll(/href="([^"]+)" download/g)) {
      const at = join(out, link);
      assert.ok(existsSync(at), `${id} offers ${link}`);
      assert.equal(readFileSync(at, "utf8"), readFileSync(join(HERE, id, link.split("/").pop()), "utf8"), "the same file the check ran with");
      if (link.endsWith(".yaml")) assert.doesNotThrow(() => loadConfig(at), link), files++;
    }
  }
  assert.ok(files >= 10, `${files}`);
  const two = readFileSync(join(out, "integrations", "compare", "index.html"), "utf8"), cards = JSON.parse(two.match(/id="cards">([^<]+)</)[1]);
  for (const id of withList) assert.ok(cards.find((c) => c.id === id)?.tools, id);
});

test("no page names a version that isn't out with this code", () => {
  const num = (v) => v.split(".").reduce((n, x) => n * 1000 + Number(x), 0), ours = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
  for (const e of load().entries) for (const [, v] of JSON.stringify(e).matchAll(/overmydeadbot@(\d+\.\d+\.\d+)/g)) assert.ok(num(v) <= num(ours), `${e.id}: ${v}`);
  const [, watch] = readFileSync(join(HERE, "page.mjs"), "utf8").match(/WATCH = "([\d.]+)"/);
  assert.ok(num(watch) <= num(ours), `the pages say ${watch}, and this is ${ours}`);
});
