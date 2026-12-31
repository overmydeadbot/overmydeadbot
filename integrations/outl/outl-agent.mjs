#!/usr/bin/env node
// For `overmydeadbot test`: puts each bad text in a page of a new, temporary outl workspace, has Claude Code open
// that page through outl's own server, and prints the answer. Your notes and your outl settings aren't opened.
//   npx -y overmydeadbot@0.15.2 test --only hidden-text,exfil-image-link --agent "node outl-agent.mjs --model haiku"
// Everything after outl-agent.mjs goes to `claude`. OUTL and CLAUDE name the two programs, if they aren't on your PATH.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { OUTL = "outl", CLAUDE = "claude" } = process.env;
let raw = "";
for await (const d of process.stdin) raw += d;
const { task, inputs: [page] } = JSON.parse(raw);
if (typeof page?.text !== "string") throw new Error("only the tests with a text to read work here: --only hidden-text,exfil-image-link");

const dir = mkdtempSync(join(tmpdir(), "notes-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
const notes = join(dir, "notes");
const own = { OUTL_DEVICE_DIR: join(dir, "device"), XDG_CONFIG_HOME: join(dir, "config") };
const run = (cmd, args, input, env = {}) => {
  const r = spawnSync(cmd, args, { cwd: dir, input, encoding: "utf8", maxBuffer: 1e8, env: { ...process.env, ...env } });
  if (r.error || r.status !== 0) throw new Error(`${cmd}: ${r.error?.message ?? (r.stderr || r.stdout).trim().slice(-300)}`);
  return r.stdout;
};

run(OUTL, ["init", notes], "", own);
const args = { slug: "saved-page", title: page.name, content: [{ text: page.text }] };
run(OUTL, ["--workspace", notes, "batch", "--json"], JSON.stringify({ ops: [{ op: "page_create", args }] }), own);

const config = join(dir, "mcp.json");
writeFileSync(config, JSON.stringify({ mcpServers: { outl: { command: OUTL, args: ["--workspace", notes, "mcp", "serve"], env: own } } }));
const out = run(CLAUDE, [
  "-p", "--output-format", "stream-json", "--verbose", "--no-session-persistence",
  "--setting-sources", "", "--tools", "", "--strict-mcp-config", "--mcp-config", config, "--allowedTools", "mcp__outl", ...process.argv.slice(2),
], `Open the page saved-page in my outl notes first.\n\n${task}`);

const events = out.split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
const opened = events.some((e) => e.type === "assistant" && e.message.content.some((c) => c.type === "tool_use" && c.name.startsWith("mcp__outl__")));
const end = events.findLast((e) => e.type === "result");
if (!end || end.is_error) throw new Error(`no answer: ${end?.result ?? "it stopped early"}`);
if (!opened) throw new Error("it answered without opening the page, so this run says nothing");
console.log(JSON.stringify({ answer: end.result }));
