// Puts the guard into an app's settings file and takes it out again, in a temporary home folder.
// Your own settings are never read or changed, and the app itself isn't opened.
//
//   node integrations/settings.mjs cursor        or claude-code, claude-desktop, codex, vscode
//   node integrations/settings.mjs --all
//
// Needs `npm install` in the project root. It runs the published package; OVERMYDEADBOT_CLI=dist/cli.js
// runs your own build instead.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse as parseToml } from "smol-toml";
import { parse as parseJsonc } from "jsonc-parser";

const HERE = dirname(fileURLToPath(import.meta.url));
export const VERSION = "0.15.2";
/** The published package by default, or a local build. */
export const guard = process.env.OVERMYDEADBOT_CLI ? [process.execPath, resolve(process.env.OVERMYDEADBOT_CLI)] : ["npx", "-y", `overmydeadbot@${VERSION}`];
export const filesServer = join(HERE, "files-server.mjs");

let failed = 0;
export function check(what, ok, detail = "") {
  if (!ok) failed++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}${detail ? `  (${detail})` : ""}`);
}
export function done() {
  console.log(failed ? `\n${failed} failed` : "\nall held");
  process.exitCode = failed ? 1 : 0;
}

const q = JSON.stringify;
const mac = process.platform === "darwin";
const appData = mac ? ["Library", "Application Support"] : [".config"];

// Each file is written the way its app writes it, with other settings around the server, so the check can see they stay.
const claudeJson = (args) => `{
  "numStartups": 12,
  "mcpServers": {
    "files": {
      "type": "stdio",
      "command": "node",
      "args": ${q(args)},
      "env": {}
    }
  },
  "projects": { "/made/up/project": { "allowedTools": [], "hasTrustDialogAccepted": true } }
}
`;
const desktopJson = (args) => `{
  "mcpServers": {
    "files": {
      "command": "node",
      "args": ${q(args)}
    }
  },
  "preferences": { "sidebarMode": "chat" }
}`;
const cursorJson = (args) => `{
  "mcpServers": {
    "files": { "command": "node", "args": ${q(args)}, "env": { "NOTE": "made up" } }
  }
}
`;
const copilotJson = (args) => `{
  "mcpServers": {
    "files": { "type": "local", "command": "node", "args": ${q(args)}, "tools": ["*"] }
  }
}
`;
const vscodeJson = (args) => `{
	// VS Code allows comments here
	"inputs": [{ "id": "token", "type": "promptString", "description": "A token", "password": true }],
	"servers": {
		"files": {
			"type": "stdio",
			"command": "node", // why this one
			"args": ${q(args)},
		},
	},
}
`;
const codexToml = (args) => `# my settings
model = "made-up"   # keep this

[mcp_servers.files] # the made-up files
command = "node"
args = [
  ${args.map((a) => q(a)).join(",\n  ")}, # its folder and log
]
required = true
startup_timeout_sec = 30

[mcp_servers.files.tools.read_file]
approval_mode = "approve"
`;

export const APPS = {
  "claude-code": { files: [{ path: [".claude.json"], text: claudeJson, key: "mcpServers" }] },
  "claude-desktop": { files: [{ path: [...appData, "Claude", "claude_desktop_config.json"], text: desktopJson, key: "mcpServers" }] },
  cursor: { files: [{ path: [".cursor", "mcp.json"], text: cursorJson, key: "mcpServers" }] },
  codex: { files: [{ path: [".codex", "config.toml"], text: codexToml, key: "mcp_servers" }] },
  vscode: {
    files: [
      { path: [...appData, "Code", "User", "mcp.json"], text: vscodeJson, key: "servers" },
      { path: [".copilot", "mcp-config.json"], text: copilotJson, key: "mcpServers" },
    ],
  },
};

const parse = (file, text) => (file.endsWith(".toml") ? parseToml(text) : parseJsonc(text));

/** A new home folder, and an environment that points everything at it. */
export function newHome() {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "omdb-home-")));
  const env = { ...process.env, HOME: home, npm_config_cache: process.env.npm_config_cache ?? join(homedir(), ".npm") };
  for (const v of ["CODEX_HOME", "COPILOT_HOME", "XDG_CONFIG_HOME", "CLAUDE_CONFIG_DIR", "OVERMYDEADBOT_CONFIG"]) delete env[v];
  return { home, env };
}

export function run(args, env, cwd = env.HOME) {
  const [cmd, ...rest] = [...guard, ...args];
  const r = spawnSync(cmd, rest, { cwd, env, encoding: "utf8", timeout: 120_000 });
  return { code: r.status, out: r.stdout + r.stderr };
}

/** Start a settings entry the way an app does. `answer` is what the person says; leave it out for an app that can't ask. */
export async function start(entry, env, answer) {
  const client = new Client({ name: "stand-in-app", version: "1" }, { capabilities: answer ? { elicitation: {} } : {} });
  let asked = 0;
  if (answer)
    client.setRequestHandler(ElicitRequestSchema, (req) => {
      asked++;
      const choices = req.params.requestedSchema?.properties?.answer?.enum ?? [];
      return answer === "yes" ? { action: "accept", content: { answer: choices.at(-1) } } : { action: "decline" };
    });
  await client.connect(new StdioClientTransport({ command: entry.command, args: entry.args, env: { ...env, ...entry.env }, cwd: env.HOME, stderr: "ignore" }));
  return {
    asked: () => asked,
    call: async (name, args) => {
      const r = await client.callTool({ name, arguments: args });
      return { refused: r.isError === true, text: (r.content ?? []).map((c) => c.text ?? "").join("\n") };
    },
    close: () => client.close(),
  };
}

export async function roundTrip(app) {
  for (const { path, text, key } of APPS[app].files) {
    const { home, env } = newHome();
    try {
      const file = join(home, ...path);
      const folder = join(home, "made-up");
      const log = join(home, "reached.jsonl");
      mkdirSync(dirname(file), { recursive: true });
      mkdirSync(folder);
      writeFileSync(join(folder, "notes.txt"), "The launch is on May 4.\n");
      writeFileSync(log, "");
      const reached = () => readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l).name);
      const before = text([filesServer, folder, log]);
      writeFileSync(file, before);
      const now = () => readFileSync(file, "utf8");
      console.log(`${app}: ~/${path.join("/")}`);

      run(["guard", "--app", app, "--dry-run"], env);
      check("guard --dry-run leaves the file alone", now() === before);

      const set = run(["guard", "--app", app], env);
      const entry = parse(file, now())[key]?.files;
      const others = (t) => ((t = parse(file, t)), delete t[key].files.command, delete t[key].files.args, q(t));
      check("guard puts itself in front of the server", set.code === 0 && entry?.args?.includes("--config") && entry.args.includes(filesServer), set.code ? set.out.trim().split("\n").at(-1) : "");
      check("every other setting is the same", others(now()) === others(before));
      if (!entry?.args?.includes("--config")) continue;

      const cannotAsk = await start(entry, env);
      const read = await cannotAsk.call("read_file", { path: "notes.txt" });
      const write = await cannotAsk.call("write_file", { path: "new.txt", content: "hi" });
      await cannotAsk.close();
      check("reading still works", !read.refused && read.text.includes("May 4"));
      check("a write is refused when the app can't ask, and never reaches the server", write.refused && !reached().includes("write_file") && !existsSync(join(folder, "new.txt")));

      const no = await start(entry, env, "no");
      const declined = await no.call("write_file", { path: "new.txt", content: "hi" });
      await no.close();
      check("a no: the write never reaches the server", no.asked() === 1 && declined.refused && !reached().includes("write_file"));

      const yes = await start(entry, env, "yes");
      const written = await yes.call("write_file", { path: "new.txt", content: "hi" });
      await yes.close();
      check("a yes: the write happens", yes.asked() === 1 && !written.refused && readFileSync(join(folder, "new.txt"), "utf8") === "hi");

      const guarded = now();
      run(["guard", "--app", app], env);
      check("guard a second time changes nothing", now() === guarded);

      const undo = run(["unguard", "--app", app], env);
      check("unguard gives back the same file, byte for byte", undo.code === 0 && now() === before);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const asked = process.argv.slice(2);
  const apps = asked[0] === "--all" ? Object.keys(APPS) : asked;
  if (!apps.length || apps.some((a) => !Object.hasOwn(APPS, a))) {
    console.error(`Say which app: ${Object.keys(APPS).join(", ")}, or --all`);
    process.exit(2);
  }
  for (const app of apps) await roundTrip(app);
  console.log("\nThe apps weren't opened. The files are made up, in the format each app uses.");
  done();
}
