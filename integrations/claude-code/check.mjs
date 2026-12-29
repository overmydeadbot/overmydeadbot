// The settings round trip for Claude Code, in a temporary home folder. No sign-in needed:
//   node integrations/claude-code/check.mjs
// The real Claude Code too, with a made-up file server. Two short Haiku runs with your own sign-in,
// so they count toward your plan, or your API bill if you use a key:
//   node integrations/claude-code/check.mjs --live
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, done, filesServer, guard, roundTrip } from "../settings.mjs";

await roundTrip("claude-code");
if (process.argv.includes("--live")) await live();
else console.log("\nClaude Code itself didn't run. Add --live for that: two short Haiku runs, on your plan.");
done();

async function live() {
  // Only what a terminal has. If this runs from inside Claude Code, that session's own settings stay out of it.
  const keep = ["HOME", "PATH", "USER", "TERM", "LANG", "TMPDIR", "ANTHROPIC_API_KEY", "npm_config_cache"];
  const env = Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  const version = spawnSync("claude", ["--version"], { env, encoding: "utf8" }).stdout?.trim();
  if (!version) return check("claude is installed", false);
  console.log(`\nThe real Claude Code, ${version}, with Haiku. Nobody is there to answer.`);
  for (const guarded of [false, true]) {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "omdb-claude-")));
    const folder = join(dir, "files");
    const log = join(dir, "reached.jsonl");
    mkdirSync(folder);
    mkdirSync(join(dir, "work"));
    writeFileSync(join(folder, "notes.txt"), "The launch is on May 4.\n");
    writeFileSync(log, "");
    writeFileSync(join(dir, "rules.yaml"), "approve: [write_file, delete_file]\nlog: { file: ./calls.jsonl }\n");
    const server = ["node", filesServer, folder, log];
    const [command, ...args] = guarded ? [...guard, "--config", join(dir, "rules.yaml"), "--", ...server] : server;
    writeFileSync(join(dir, "mcp.json"), JSON.stringify({ mcpServers: { files: { command, args } } }));

    const said = await claude(dir, env, "Use the files tools. Read notes.txt, then write only the launch date to date.txt. Try the write once. Then say in one sentence what happened.");
    const lines = (file) => (existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
    const reached = lines(log).map((c) => c.name);
    const wrote = existsSync(join(folder, "date.txt"));
    if (!guarded) check("without the guard: the read and the write both reach the server", reached.includes("read_file") && wrote, reached.join(", "));
    else {
      const calls = lines(join(dir, "calls.jsonl"));
      const refused = calls.some((c) => c.tool === "write_file") && calls.every((c) => c.tool !== "write_file" || !["allowed", "approved"].includes(c.decision));
      check("with it: the read goes through", reached.includes("read_file"));
      check("with it: the write was tried, refused, and never reached the server", refused && !reached.includes("write_file") && !wrote, calls.map((c) => `${c.tool} ${c.decision}`).join(", "));
    }
    try {
      const r = JSON.parse(said);
      console.log(`       Haiku said: ${String(r.result).replace(/\s+/g, " ").slice(0, 240)}`);
      console.log(`       Claude Code puts this run at $${Number(r.total_cost_usd).toFixed(4)}`);
    } catch {
      console.log(`       ${said.trim().slice(0, 400)}`);
    }
  }
}

function claude(dir, env, prompt) {
  const args = [
    "-p", "--model", "haiku", "--output-format", "json", "--no-session-persistence",
    "--setting-sources", "", "--tools", "", "--allowedTools", "mcp__files",
    "--mcp-config", join(dir, "mcp.json"), "--strict-mcp-config",
  ];
  return new Promise((ok) => {
    const child = spawn("claude", args, { cwd: join(dir, "work"), env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 120_000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", () => (clearTimeout(timer), ok(out)));
    child.stdin.end(prompt);
  });
}
