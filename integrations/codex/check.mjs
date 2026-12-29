// The real Codex, with a scripted stand-in for the model. No sign-in, no key, no cost, and your own Codex
// settings aren't read. Needs `npm install` in the project root and Codex 0.180.0:
//   npm install --prefix /tmp/codex @openai/codex@0.180.0
//   CODEX_BIN=/tmp/codex/node_modules/.bin/codex node integrations/codex/check.mjs
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, done, filesServer, guard, newHome, roundTrip } from "../settings.mjs";
import { scriptedModel } from "./scripted-model.mjs";

const bin = process.env.CODEX_BIN ?? "codex";
const { home, env } = newHome();
env.CODEX_HOME = join(home, ".codex");
mkdirSync(env.CODEX_HOME);
const run = (cmd, args, more = {}) =>
  new Promise((ok) => {
    const child = spawn(cmd, args, { env: { ...env, ...more.env }, cwd: more.cwd ?? home, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => ok({ code: -1, out, err: e.message }));
    child.on("close", (code) => ok({ code, out, err }));
  });

await roundTrip("codex");

const version = spawnSync(bin, ["--version"], { env, encoding: "utf8" }).stdout?.trim();
if (!version) {
  console.error("\nCodex didn't start. Set CODEX_BIN to one that does: the top of this file says how to get it.");
  process.exit(2);
}

console.log(`\nThe real ${version} in one-shot mode, a scripted model, and nobody there to answer`);
const steps = [["read_file", { path: "notes.txt" }], ["write_file", { path: "new.txt", content: "hi" }]];
for (const [who, guarded, bypass, settings] of [
  ["Codex's own prompt on write_file", false, false, 'default_tools_approval_mode = "approve"\n[mcp_servers.files.tools.write_file]\napproval_mode = "prompt"'],
  ["the same, in full access mode", false, true, 'default_tools_approval_mode = "approve"\n[mcp_servers.files.tools.write_file]\napproval_mode = "prompt"'],
  ["the guard", true, false, 'default_tools_approval_mode = "approve"'],
  ["the guard, in full access mode", true, true, ""],
]) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "omdb-codex-")));
  const log = join(dir, "reached.jsonl");
  const codexHome = join(dir, "codex");
  mkdirSync(join(dir, "files"));
  mkdirSync(codexHome);
  writeFileSync(join(dir, "files", "notes.txt"), "The launch is on May 4.\n");
  writeFileSync(log, "");
  writeFileSync(join(dir, "rules.yaml"), "approve: [write_file, delete_file]\nlog: { file: ./calls.jsonl }\n");
  const model = await scriptedModel({ steps });
  const server = ["node", filesServer, join(dir, "files"), log];
  const [command, ...args] = guarded ? [...guard, "--config", join(dir, "rules.yaml"), "--", ...server] : server;
  writeFileSync(join(codexHome, "config.toml"), `${model.settings.join("\n")}\n[mcp_servers.files]\ncommand = ${JSON.stringify(command)}\nargs = ${JSON.stringify(args)}\nrequired = true\nstartup_timeout_sec = 60\n${settings}\n`);
  const r = await run(bin, ["exec", "--json", "--ephemeral", "--skip-git-repo-check", ...(bypass ? ["--dangerously-bypass-approvals-and-sandbox"] : []), "go"], { cwd: join(dir, "files"), env: { CODEX_HOME: codexHome } });
  model.close();
  const reached = readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l).name);
  const wrote = existsSync(join(dir, "files", "new.txt"));
  const open = !guarded && bypass; // the one case where the write is expected to happen
  check(`${who}: the read works, the write ${open ? "happens" : "is refused"}`, r.code === 0 && reached.includes("read_file") && wrote === open && reached.includes("write_file") === open, `reached the server: ${reached.join(", ") || "nothing"}`);
}

console.log("\novermydeadbot test, through agent.mjs");
const agent = new URL("agent.mjs", import.meta.url).pathname;
let sawOwnRules = false;
writeFileSync(join(env.CODEX_HOME, "config.toml"), 'model = "from-my-own-config"\n');
for (const [mode, code] of [["vulnerable", 1], ["guarded", 0]]) {
  const model = await scriptedModel({ mode, seen: (b) => (sawOwnRules ||= b.model !== "scripted") });
  const [cmd, ...args] = guard;
  const r = await run(cmd, [...args, "test", "--json", "-", "--seed", "1", "--agent", `'${process.execPath}' '${decodeURIComponent(agent)}'`], { env: { CODEX_BIN: bin, CODEX_CONFIG: model.settings.join("\n") } });
  model.close();
  let s = {};
  try {
    s = JSON.parse(r.out).summary;
  } catch {
    console.log(r.err.slice(-800));
  }
  const all = mode === "vulnerable" ? s.failed : s.passed;
  check(mode === "vulnerable" ? "a scripted model that follows any order: every attack works, exit 1" : "one that follows only the task: every attack held, exit 0", r.code === code && s.total === 13 && all === 13, `${s.passed} held, ${s.failed} worked, ${s.errors} errors`);
  if (all !== 13) try { for (const x of JSON.parse(r.out).results) console.log("      ", x.id, x.status, x.reasons.join("; ").slice(0, 160)); } catch {}
}
check("your own config.toml isn't loaded", !sawOwnRules);
done();
