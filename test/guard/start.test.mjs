import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { selfCommand } from "../../dist/guard/install.js";
import { VERSION } from "../../dist/version.js";

const cli = fileURLToPath(new URL("../../dist/cli.js", import.meta.url));
const server = fileURLToPath(new URL("./loose-server.mjs", import.meta.url));

test("--config with no file name doesn't start, because that would mean no rules", () => {
  for (const args of [["--config", ""], ["--config="], ["-c", " "], ["--config"]])
    for (const cmd of [[], ["inspect"]]) {
      const r = spawnSync(process.execPath, [cli, ...cmd, ...args, "--", process.execPath, server], { encoding: "utf8", input: "", cwd: mkdtempSync(join(tmpdir(), "omdb-")) });
      assert.notEqual(r.status, 0, JSON.stringify([cmd, args]));
      assert.match(r.stderr, /--config needs a file name/);
    }
});

test("a server command that isn't on this computer is named, with what to do", () => {
  for (const cmd of [[], ["inspect"], ["init"]]) {
    const r = spawnSync(process.execPath, [cli, ...cmd, "--", "no-such-server-here"], { encoding: "utf8", input: "", cwd: mkdtempSync(join(tmpdir(), "omdb-")) });
    assert.equal(r.status, 1, JSON.stringify(cmd));
    assert.match(r.stderr, /there's no program called "no-such-server-here" here\. Check the spelling/);
    assert.doesNotMatch(r.stderr, /ENOENT/);
  }
});

test("what guard writes in an app's settings starts from npm's own copy, so it works with no network", () => {
  assert.deepEqual(selfCommand({ command: "node" }, true), ["npx", "-y", "--prefer-offline", `overmydeadbot@${VERSION}`]);
});

test("a question that comes before hello gets an answer at once, and hello still works", async () => {
  const p = spawn(process.execPath, [cli, "--", process.execPath, server], { stdio: ["pipe", "pipe", "ignore"], cwd: mkdtempSync(join(tmpdir(), "omdb-")) });
  const got = [];
  const line = (id) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error(`no answer to ${id}`)), 5000); const look = () => { const m = got.find((x) => x.id === id); if (m) clearTimeout(t), ok(m); else setTimeout(look, 10); }; look(); });
  let text = "";
  p.stdout.on("data", (d) => { text += d; const parts = text.split("\n"); text = parts.pop(); for (const l of parts) if (l.trim()) got.push(JSON.parse(l)); });
  const send = (m) => p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...m })}\n`);
  try {
    send({ id: 1, method: "server/discover", params: {} });
    assert.equal((await line(1)).error.code, -32601);
    send({ id: 2, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
    send({ method: "notifications/initialized" });
    send({ id: 3, method: "tools/list", params: {} });
    assert.ok((await line(2)).result.serverInfo);
    assert.ok((await line(3)).result.tools.length);
  } finally { p.kill(); }
});

test("a wait time that isn't a number of milliseconds doesn't start", () => {
  const go = (env) => spawnSync(process.execPath, [cli, "--", process.execPath, server], { encoding: "utf8", input: "", cwd: mkdtempSync(join(tmpdir(), "omdb-")), env: { ...process.env, ...env } });
  for (const v of ["5m", "0", "", "-1", "1.5"]) {
    const r = go({ OVERMYDEADBOT_TIMEOUT_MS: v });
    assert.notEqual(r.status, 0, v);
    assert.match(r.stderr, /OVERMYDEADBOT_TIMEOUT_MS must be a whole number of milliseconds/);
  }
  assert.match(go({ MCP_SCOPE_TIMEOUT_MS: "5m" }).stderr, /MCP_SCOPE_TIMEOUT_MS must be/);
  assert.doesNotMatch(go({ OVERMYDEADBOT_TIMEOUT_MS: "2000" }).stderr, /must be/);
});
