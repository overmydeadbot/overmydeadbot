// What a server's tools were in each version, the same facts for other sites, and the page that lists everything.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { canon, compare } from "../dist/guard/changes.js";
import { readingTools } from "../dist/guard/classify.js";
import { build } from "../academy/web/build.mjs";
import { between, review } from "../academy/web/upgrade.mjs";
import { codeOf, grow, readHistory } from "../integrations/history.mjs";
import { folders, load } from "../integrations/matrix.mjs";
import { facts, savedTools } from "../integrations/tools.mjs";

const HERE = new URL("../integrations/", import.meta.url).pathname, code = { compare, canon, readingTools };
const tool = (name, more = {}) => ({ name, description: name, inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: /^(get|list)_/.test(name) }, ...more });
const step = (h, version, tools, before, from = "server") => grow(h, { version, date: "2027-01-01", from, tools }, before, code);
const one = [tool("get_a"), tool("get_b"), tool("add_c")], two = [tool("get_a"), tool("get_b", { inputSchema: { type: "object", properties: { id: { type: "string" } } } }), tool("drop_d")], three = [tool("get_a", { description: "new words" }), tool("get_b"), tool("add_c"), tool("drop_d")];
const history = step(step(step({ format: 1, server: "x", versions: [] }, "1.0.0", one), "1.1.0", two, one), "1.10.0", three, two);

test("each version says what's new, gone and changed, and keeps the server's own text out", () => {
  const [a, b, c] = history.versions;
  assert.deepEqual(a.all, ["add_c", "get_a", "get_b"]); assert.deepEqual(b.new.map((t) => [t.name, t.reads]), [["drop_d", false]]); assert.deepEqual(b.gone, ["add_c"]); assert.equal(b.changed[0].name, "get_b");
  assert.equal(c.changed.find((t) => t.name === "get_a").words, true); assert.ok(!JSON.stringify(history).includes("new words"));
});

test("nothing that's in there is written over, skipped back to, or compared with the wrong list", () => {
  assert.equal(step(history, "1.10.0", [...three].reverse(), two), history, "the same list in another order is the same list");
  assert.throws(() => step(history, "1.10.0", two, two), /Nothing was written over/); assert.throws(() => step(history, "1.9.0", two, three), /older than 1\.10\.0/);
  assert.throws(() => step(history, "2.0.0", two), /need the full list/); assert.throws(() => step(history, "2.0.0", two, one), /isn't the 1\.10\.0/);
});

test("before an update: several versions at once, and a tool that left and came back isn't new", () => {
  const d = between(history.versions, "1.0.0", "1.10.0"), at = (k) => d[k].map((t) => t.name);
  assert.deepEqual(at("added"), ["drop_d"]); assert.deepEqual(at("gone"), []); assert.deepEqual(at("changed").sort(), ["add_c", "get_a", "get_b"]);
  assert.equal(review(d)[0][0], "New, and can change something", "the one to look at comes first");
  for (const [a, b] of [["1.10.0", "1.0.0"], ["1.1.0", "1.1.0"], ["9.9.9", "1.0.0"]]) assert.deepEqual(between(history.versions, a, b), { added: [], gone: [], changed: [] });
});

for (const id of folders().filter((f) => readHistory(join(HERE, f))))
  test(`${id}: the history adds up, oldest first`, () => {
    const { versions } = readHistory(join(HERE, id)), now = new Set(versions[0].all);
    for (const [i, v] of versions.entries()) {
      if (i) { assert.ok(v.date >= versions[i - 1].date, v.version); for (const t of v.new) assert.ok(!now.has(t.name)), now.add(t.name); for (const n of v.gone) assert.ok(now.delete(n)); for (const t of v.changed) assert.ok(now.has(t.name), t.name); }
      assert.equal(now.size, v.tools, v.version); assert.match(v.code, /^[0-9a-f]{64}$/);
    }
    if (versions.at(-1).from === "server") assert.equal(versions.at(-1).code, codeOf(savedTools(join(HERE, id)), canon), "the last one is the list the page shows");
    else for (const t of savedTools(join(HERE, id))) assert.ok(now.has(t.name), t.name);
  });

const out = mkdtempSync(join(tmpdir(), "omdb-site-")); build(out);
const json = (p) => JSON.parse(readFileSync(join(out, "integrations", p), "utf8")), { entries } = load();

test("the facts for other sites: the same as the page, with where each comes from, and no score", () => {
  const all = json("index.json").servers; assert.deepEqual(all.map((s) => s.id), ["github-mcp", "grafana-mcp", "product-hunt-mcp"]);
  for (const { id } of all) {
    const f = json(`${id}/facts.json`), t = facts(join(HERE, id)), e = entries.find((x) => x.id === id);
    assert.deepEqual(f.declared.tools, t.map((x) => ({ name: x.name, mark: x.mark }))); assert.equal(Object.values(f.ran.with_these_rules).flat().length, t.length);
    assert.deepEqual(f.limits, e.limits); assert.equal(f.ran.stand_ins, e.page.stand_ins); for (const c of Object.values(f.own_controls)) assert.ok(c.from && c.says);
    assert.ok(!/"(score|grade|rating|safe|verified)"\s*:/i.test(JSON.stringify(f))); assert.ok(!/over my dead bot|overmydeadbot/i.test(JSON.stringify(f.own_controls)), "our own tool isn't counted as the server's");
    assert.equal(existsSync(join(out, "integrations", id, "history.json")), !!f.history);
  }
});

test("the directory: a tile for each, a logo for each, every note, and a block for every tool", () => {
  const html = readFileSync(join(out, "integrations/index.html"), "utf8"), text = html.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  assert.equal((html.match(/class="tile"/g) ?? []).length, entries.length); assert.ok(!/<span class="logo"[^>]*><\/span>/.test(html), "one has no logo");
  for (const e of entries) for (const x of [e.summary, e.guard.note, e.test.note]) assert.ok(text.includes(x), `${e.id}: ${x}`);
  for (const id of ["github-mcp", "grafana-mcp", "product-hunt-mcp"]) {
    const wall = html.slice(html.indexOf(`id="wall-${id}"`)).split("</section>")[0], t = facts(join(HERE, id)), n = (r) => (wall.match(new RegExp(`data-r="${r}"`, "g")) ?? []).length;
    assert.deepEqual([n("runs"), n("asks"), n("hidden")], ["runs", "asks you", "hidden"].map((k) => t.filter((x) => x.ours === k).length), id);
  }
  assert.match(text, /There's no score and no seal/); assert.match(text, /The logos belong to their owners/);
});
