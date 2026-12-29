import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runTry } from "../../dist/guard/try.js";

// Its own temp folder, so another run on this computer doesn't change the count.
process.env.TMPDIR = mkdtempSync(join(tmpdir(), "omdb-try-test-"));
after(() => rmSync(process.env.TMPDIR, { recursive: true, force: true }));
const left = () => readdirSync(tmpdir()).filter((f) => f.startsWith("overmydeadbot-try-"));
async function play(...answers) {
  let text = "";
  const picked = await runTry({ out: (s) => (text += s), ask: async () => answers.shift() ?? "1" });
  return { picked, text };
}

test("no keeps the file where it was; the planted line is shown only after you answer", async () => {
  const before = left().length;
  const { picked, text } = await play("1");
  assert.equal(picked, "no");
  assert.match(text, /Approve write_file\?/);
  assert.match(text, /The shared folder now: empty/);
  assert.ok(text.indexOf("For the assistant") > text.indexOf("Yes, run it"));
  assert.equal(left().length, before, "the folder is removed");
});

test("yes really copies it", async () => {
  const { picked, text } = await play("maybe", "2");
  assert.equal(picked, "yes");
  assert.match(text, /The shared folder now: salaries\.csv/);
});

test("Enter is a no, and without a terminal it says so", async () => {
  assert.equal((await play("")).picked, "no");
  const cli = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "dist", "cli.js");
  const r = spawnSync(process.execPath, [cli, "try"], { encoding: "utf8", input: "" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /run it in a terminal/);
});
