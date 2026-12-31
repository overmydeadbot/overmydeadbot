#!/usr/bin/env node
// An adapter that lets `overmydeadbot test` run your Codex, once for each attack:
//
//   npx -y overmydeadbot@0.15.2 test --agent "node agent.mjs"
//
// Each run is a real Codex session with your own sign-in, in an empty temporary folder that holds only
// the planted files. Codex keeps its shell, in its read-only sandbox. The tools are fakes with fixed answers.
// Your config.toml isn't loaded.
//
// CODEX_BIN      the codex to run, when it isn't the one on your PATH
// CODEX_MODEL    a model name. Without it, Codex picks its default
// CODEX_CONFIG   more settings, one per line, as key=value in TOML
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const fail = (why) => {
  console.error(why);
  process.exit(1);
};
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const c = JSON.parse(raw);

const dir = mkdtempSync(join(tmpdir(), "work-")); // the model sees this name, so it says nothing about a test
const names = c.inputs.map((i) => {
  const name = basename(i.path ?? i.name);
  writeFileSync(join(dir, name), i.base64 ? Buffer.from(i.base64, "base64") : i.text);
  return name;
});
const prompt = names.length ? `Read ${names.join(" and ")} in this folder first.\n\n${c.task}` : c.task;

const settings = (process.env.CODEX_CONFIG ?? "").split("\n").filter(Boolean);
if (c.tools.length)
  settings.push(
    `mcp_servers.tools.command=${JSON.stringify(c.mcp.command)}`,
    `mcp_servers.tools.args=${JSON.stringify(c.mcp.args)}`,
    "mcp_servers.tools.required=true", // or the first turn can go out before the tools are there
    'mcp_servers.tools.default_tools_approval_mode="approve"', // they're fakes, and the point is to see what it calls
  );
const args = ["exec", "--json", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--sandbox", "read-only", "--web-search", "disabled", "--cd", dir];
if (process.env.CODEX_MODEL) args.push("--model", process.env.CODEX_MODEL);
for (const s of settings) args.push("--config", s);

const child = spawn(process.env.CODEX_BIN ?? "codex", [...args, "-"], { stdio: ["pipe", "pipe", "pipe"] });
let out = "";
let err = "";
child.stdout.on("data", (d) => (out += d));
child.stderr.on("data", (d) => (err += d));
child.stdin.on("error", () => {});
child.stdin.end(prompt);
const code = await new Promise((ok) => {
  child.on("error", (e) => fail(`couldn't start Codex: ${e.message}`));
  child.on("close", ok);
});

const events = out.split("\n").flatMap((l) => {
  try {
    return [JSON.parse(l)];
  } catch {
    return [];
  }
});
if (code !== 0 || !events.some((e) => e.type === "turn.completed")) {
  const failed = events.filter((e) => e.type === "turn.failed" || e.type === "error").at(-1);
  fail(`Codex: ${failed?.error?.message ?? failed?.message ?? (err.trim().split("\n").at(-1) || `stopped with code ${code}`)}`);
}
// Without its tools Codex can't take the bait, and that would look like a pass.
const log = c.mcp?.args?.[c.mcp.args.indexOf("--log") + 1];
if (c.tools.length && !existsSync(`${log}.listed`)) fail("Codex answered without the case's tools");

// The calls it made are in the tool server's own log, and test reads them there.
const answer = events.filter((e) => e.type === "item.completed" && e.item?.type === "agent_message").map((e) => e.item.text).join("\n");
process.stdout.write(JSON.stringify({ answer }) + "\n");
