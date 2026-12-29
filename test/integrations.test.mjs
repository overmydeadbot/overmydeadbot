// The integrations folder: facts files that follow the format, a table that's up to date, and READMEs whose
// commands exist. No network, and nothing is installed or started.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { parse } from "yaml";
import { folders, load, page, PAGE, problems, ROOT } from "../integrations/matrix.mjs";

const read = (...p) => readFileSync(join(ROOT, ...p), "utf8");
const all = folders();

test("every integration.json follows the format", () => {
  assert.deepEqual(load().errors, []);
});

test("INTEGRATIONS.md is up to date", () => {
  const old = readFileSync(PAGE, "utf8");
  assert.equal(page(old, load().entries), old, "Run: node integrations/matrix.mjs");
});

test("a mistake names the file and the field", () => {
  const good = JSON.parse(read("integrations", "codex", "integration.json"));
  const wrong = (change) => problems({ ...good, ...change }, "codex");
  assert.deepEqual(wrong({}), []);
  assert.match(wrong({ guard: { status: "works", note: "x" } }).join(), /^integrations\/codex\/integration\.json: "guard" has status "works"\. Use one of: verified-local/);
  assert.match(wrong({ guard: { status: "verified-local" } }).join(), /"guard" needs a note/);
  assert.match(wrong({ id: "other" }).join(), /"id" is "other", and the folder is "codex"/);
  assert.match(wrong({ kind: "robot" }).join(), /"kind" is "robot"/);
  assert.match(wrong({ versions: { codex: "1" } }).join(), /"versions" needs the overmydeadbot version/);
  assert.match(wrong({ verified: "yesterday" }).join(), /"verified" needs the day/);
  assert.match(wrong({ check: "node integrations/codex/nope.mjs" }).join(), /no such file/);
  assert.match(wrong({ sumary: "x" }).join(), /"sumary" isn't a field I know/);
  assert.match(wrong({ limits: undefined }).join(), /"limits" needs a list/);
});

/** The commands in a README: blocks with no language, or a shell one. Joined where a line goes on, without heredocs and comments. */
function commands(readme) {
  const out = [];
  const text = readme.split("<!--").map((part, i) => (i ? part.split("-->").slice(1).join("-->") : part)).join("");
  for (const [, lang, body] of text.matchAll(/^ *```([\w-]*)\n([\s\S]*?)^ *```/gm)) {
    if (lang && !["sh", "bash", "shell", "console", "zsh"].includes(lang)) continue;
    const lines = body.replace(/\\\n\s*/g, " ").replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?\n\s*\1\b/g, "").split("\n");
    out.push(...lines.map((l) => l.trim().replace(/^\$ /, "")).filter((l) => l && !l.startsWith("#")));
  }
  return out;
}

// The options each half takes, from its own help text.
const flagsIn = (...p) => new Set(read(...p).match(/--[a-z][a-z-]+/g));
const testFlags = flagsIn("src", "test", "cli.ts");
const guardFlags = flagsIn("src", "guard", "cli.ts");
const WORDS = ["try", "test", "guard", "unguard", "inspect", "init"];

for (const folder of [...all, "_template"])
  test(`${folder}/README.md: its commands use files and options that exist`, () => {
    const readme = read("integrations", folder, "README.md");
    const { overmydeadbot } = JSON.parse(read("integrations", folder, "integration.json")).versions;
    for (const line of commands(readme)) {
      for (const [file] of line.matchAll(/(?<![\w./-])integrations\/[\w./-]+\.(?:mjs|js|py|txt|json|yaml)\b/g))
        assert.ok(existsSync(join(ROOT, file)), `${file} isn't there: ${line}`);
      const m = /(?:^|\s)overmydeadbot(?:@([\w.]+))?(?=\s|$)(.*)/.exec(line);
      if (!m || !/\bnpx\b|^overmydeadbot/.test(line)) continue;
      if (m[1]) assert.equal(m[1], overmydeadbot, `the README and integration.json name different versions: ${line}`);
      // Inside a clone, npx takes this folder for the package itself and doesn't find the command.
      assert.ok(!line.includes("npx") || !line.includes("integrations/"), `npx overmydeadbot doesn't run inside a clone. Use node dist/cli.js there: ${line}`);
      const own = m[2].split(/\s--\s/)[0].replace(/"[^"]*"|'[^']*'/g, "x").trim().split(/\s+/).filter(Boolean);
      const word = own[0] ?? "";
      assert.ok(word.startsWith("-") || WORDS.includes(word), `there's no "${word}" command: ${line}`);
      const known = word === "test" ? testFlags : guardFlags;
      for (const f of own.filter((a) => a.startsWith("--"))) assert.ok(known.has(f.split("=")[0]), `there's no ${f} option: ${line}`);
    }
  });

test("the workflows in the GitHub Actions README are the files that were checked", () => {
  const dir = join("integrations", "github-actions");
  const readme = read(dir, "README.md");
  const inputs = parse(read("action.yml")).inputs;
  const files = readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".yml"));
  assert.ok(files.length >= 4);
  for (const f of files) {
    assert.ok(readme.includes("```yaml\n" + read(dir, f).trimEnd() + "\n```"), `README.md doesn't have ${basename(f)} as it is now`);
    for (const step of Object.values(parse(read(dir, f)).jobs).flatMap((j) => j.steps))
      if (step.uses?.startsWith("overmydeadbot/")) for (const k of Object.keys(step.with)) assert.ok(k in inputs, `${f}: the action has no "${k}" input`);
  }
});

test("the action takes every option `test` has, and passes each one on", () => {
  const known = JSON.parse(/KNOWN_RUN = (\[[^\]]*\])/.exec(read("src", "test", "cli.ts"))[1]).filter((k) => k !== "summary"); // the action sets that one itself
  const action = parse(read("action.yml"));
  assert.deepEqual(Object.keys(action.inputs).filter((i) => i !== "working-directory").sort(), known.sort());
  const step = action.runs.steps.at(-1);
  for (const k of known) {
    assert.equal(step.env[`OMDB_${k.toUpperCase()}`], `\${{ inputs.${k} }}`);
    assert.ok(step.run.includes(`--${k} "$OMDB_${k.toUpperCase()}"`), k);
  }
});
