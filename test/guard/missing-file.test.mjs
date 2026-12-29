import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, "..", "..", "dist", "cli.js");
const fixture = join(here, "fixture-server.mjs");
const dir = realpathSync(mkdtempSync(join(tmpdir(), "omdb-missing-")));
const run = (args, env = {}) =>
  spawnSync(process.execPath, [cli, ...args, "--", process.execPath, fixture], { cwd: dir, encoding: "utf8", input: "", env: { ...process.env, ...env } });

test("a rules file that isn't there: says where it looked, and starts nothing", () => {
  const where = join(dir, "miniflux.yaml");
  for (const [args, env] of [
    [["inspect", "--config", "miniflux.yaml"]],
    [["--config", "miniflux.yaml"]],
    [["inspect"], { OVERMYDEADBOT_CONFIG: "miniflux.yaml" }],
  ]) {
    const r = run(args, env);
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout, "");
    assert.ok(r.stderr.includes(`can't find the rules file ${where}.`), r.stderr);
    assert.match(r.stderr, /overmydeadbot init/);
    assert.match(r.stderr, /full path/);
    assert.doesNotMatch(r.stderr, /ENOENT|serving/);
  }
});

test("a work permit that isn't there: says which one", () => {
  writeFileSync(join(dir, "with-permit.yaml"), "permit:\n  files: [./dock.permit.yaml]\n");
  const r = run(["--config", "with-permit.yaml"]);
  assert.notEqual(r.status, 0);
  assert.ok(r.stderr.includes(`can't find the work permit ${join(dir, "dock.permit.yaml")}.`), r.stderr);
  assert.doesNotMatch(r.stderr, /ENOENT|serving/);
});
