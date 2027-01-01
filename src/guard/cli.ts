import { relative } from "node:path";
import { createInterface } from "node:readline/promises";
import { closest } from "../closest.js";
import { findConfig, loadConfig, setting } from "./config.js";
import { doctor } from "./doctor.js";
import { runChanges } from "./changes.js";
import { runInit, runInspect } from "./inspect.js";
import { install, readRemote, uninstall, type InstallOptions } from "./install.js";
import { runProxy } from "./proxy.js";
import { runTry } from "./try.js";
import { VERSION, type Target } from "./upstream.js";

const HELP = `overmydeadbot guard ${VERSION}
Your agent has to ask you before it writes, sends or deletes.

Set it up
  npx overmydeadbot guard                put it in front of the servers in Claude Code, Claude Desktop, Cursor,
                                         Codex and VS Code. In Claude Desktop and Cursor only the settings
                                         are tested so far, not the app
                                         In a terminal it shows what would change and asks you first
  npx overmydeadbot guard --dry-run      show what would change, and change nothing
  npx overmydeadbot guard --yes          don't ask, change the settings
  npx overmydeadbot guard --team         cover the servers this project shares in .mcp.json, for everyone who uses it
  npx overmydeadbot unguard              put everything back (add --team for the shared ones)
  npx overmydeadbot doctor               check what's set up. Starts nothing, changes nothing

  --app <name>      only claude-code, claude-desktop, cursor, codex or vscode
  --server <name>   only this server
  --file <path>     another settings file, like .mcp.json or .vscode/mcp.json

By hand
  npx overmydeadbot [--config file] -- <server command> [args...]    run the server behind the guard
  npx overmydeadbot inspect [--config file] -- <server command>       show what the agent will see
  npx overmydeadbot inspect --save tools.json -- <server command>     the same, and keep the list
  npx overmydeadbot changes tools.json -- <server command>            what's new, gone or different since then
                                                                      Exits 1 when something changed.
                                                                      --json prints it for a program
  npx overmydeadbot init -- <server command> > overmydeadbot.yaml     write a starter config. What changes
                                                                      something waits for your yes

  --read-only   show only the tools the server marks read-only. Works with or without a config

  For a server at an address, use --url instead of -- <server command>:
  npx overmydeadbot --config file --url http://localhost:7777/mcp [--header 'Authorization: Bearer \${TOKEN}']

The config is read from --config, then $OVERMYDEADBOT_CONFIG, then ./overmydeadbot.yaml.
  With no config, every tool passes through and nothing asks.

Example
  npx overmydeadbot init -- npx -y @modelcontextprotocol/server-everything > overmydeadbot.yaml
  npx overmydeadbot -- npx -y @modelcontextprotocol/server-everything
`;

/** Written by install. The address and its token stay in the environment, out of the process list. */
function remoteTarget(): Target {
  const t = readRemote(setting("REMOTE"));
  if (!t) throw new Error("--remote needs OVERMYDEADBOT_REMOTE, which guard writes");
  return t;
}

function parse(argv: string[]) {
  const dash = argv.indexOf("--");
  const own = dash === -1 ? argv : argv.slice(0, dash);
  const server = dash === -1 ? [] : argv.slice(dash + 1);
  let cmd: "run" | "inspect" | "init" | "changes" = "run";
  let keep: string | undefined;
  const files: string[] = [];
  let config: string | undefined;
  let named = false;
  let url: string | undefined;
  let remote = false;
  let readOnly = false;
  let json = false;
  const headers: Record<string, string> = {};
  for (let i = 0; i < own.length; i++) {
    const a = own[i];
    if (i === 0 && (a === "inspect" || a === "init" || a === "changes")) cmd = a;
    else if (cmd === "inspect" && (a === "--save" || a.startsWith("--save="))) {
      keep = a === "--save" ? own[++i] : a.slice(7);
      if (!keep?.trim()) throw new Error("--save needs a file name, like tools.json");
    } else if (cmd === "changes" && a === "--json") json = true;
    else if (cmd === "changes" && !a.startsWith("-") && files.length < 2) files.push(a);
    else if (a === "--config" || a === "-c") (named = true), (config = own[++i]);
    else if (a.startsWith("--config=")) (named = true), (config = a.slice(9));
    else if (a === "--url") url = own[++i];
    else if (a.startsWith("--url=")) url = a.slice(6);
    else if (a === "--header" || a.startsWith("--header=")) {
      const h = a === "--header" ? (own[++i] ?? "") : a.slice(9);
      const at = h.indexOf(":");
      if (at < 1) throw new Error("--header needs 'Name: value'");
      headers[h.slice(0, at).trim()] = h.slice(at + 1).trim();
    } else if (a === "--remote") remote = true;
    else if (a === "--read-only") readOnly = true;
    else if (a === "--help" || a === "-h") return { help: true as const };
    else if (a === "--version" || a === "-v") return { version: true as const };
    else throw new Error(`unknown option "${a}". Put the server command after --`);
  }
  // An empty name, usually from a variable that isn't set, would mean no rules at all. Don't start.
  if (named && !config?.trim()) throw new Error("--config needs a file name");
  if (remote) return { cmd, config, readOnly, target: remoteTarget() };
  if (url !== undefined && server.length) throw new Error("use either --url or a server command, not both");
  if (url) return { cmd, config, readOnly, keep, files, json, target: { url, headers } as Target };
  if (!server.length) return { cmd, config, readOnly, files, json };
  return { cmd, config, readOnly, keep, files, json, target: { command: server[0], args: server.slice(1) } as Target };
}

function parseInstall(argv: string[]): InstallOptions & { yes?: boolean } {
  const o: InstallOptions & { yes?: boolean } = { apps: [], servers: [] };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].startsWith("--") ? argv[i].split(/=(.*)/s) : [argv[i]];
    if (flag === "--team") {
      o.team = true;
      continue;
    }
    if (flag === "--yes" || flag === "-y") {
      o.yes = true;
      continue;
    }
    if (flag === "--dry-run") {
      o.dryRun = true;
      continue;
    }
    if (!["--app", "--server", "--file"].includes(flag)) {
      const meant = closest(flag, ["--app", "--server", "--file", "--team", "--yes", "--dry-run"]);
      throw new Error(`unknown option "${argv[i]}". ${meant ? `Did you mean ${meant}? ` : ""}See npx overmydeadbot guard --help`);
    }
    const value = inline ?? argv[++i];
    if (!value) throw new Error(`${flag} needs a value`);
    if (flag === "--app") o.apps!.push(value);
    else if (flag === "--server") o.servers!.push(value);
    else o.file = value;
  }
  return o;
}

/** Anything but a yes is a no, and so is closing the terminal or Ctrl-C. */
async function askYes(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const said = await new Promise<string | undefined>((ok) => {
    rl.on("close", () => ok(undefined));
    rl.question(question).then(ok, () => ok(undefined));
  });
  rl.close();
  if (said === undefined) process.stdout.write("\n");
  return /^y(es)?$/i.test(said?.trim() ?? "");
}

export async function guardMain(argv: string[]): Promise<void> {
  const [first, ...rest] = argv;
  if (first === "try") {
    if (!process.stdin.isTTY)
      throw new Error("try asks you a question, so run it in a terminal\nTo see what a stranger's order can do without one: npx overmydeadbot test demo");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    // Leaving halfway: the prompt never answers, so end here and let try's folder go with its process.
    const gone = new Promise<never>((_, no) => rl.on("close", () => no(new Error("stopped before you answered. Nothing was copied"))));
    gone.catch(() => {});
    try {
      await runTry({ out: (s) => void process.stdout.write(s), ask: (q) => Promise.race([rl.question(q), gone]) });
    } finally {
      rl.close();
    }
    return;
  }
  if (first === "guard" || first === "unguard") {
    if (rest.includes("--help") || rest.includes("-h")) return void process.stdout.write(HELP);
    const { yes, ...o } = parseInstall(rest);
    // A person is looking, so show them first. A script, CI or an agent has nobody to ask, and runs as it's told.
    if (first === "guard" && !yes && !o.dryRun && process.stdin.isTTY && process.stdout.isTTY) o.confirm = askYes;
    const r = first === "guard" ? await install(o) : uninstall(o);
    process.exitCode = r.problems ? 1 : 0;
    return;
  }
  if (first === "doctor") {
    if (rest.includes("--help") || rest.includes("-h")) return void process.stdout.write(HELP);
    process.exitCode = doctor(parseInstall(rest)) ? 1 : 0;
    return;
  }
  const p = parse(argv);
  if ("help" in p) return void process.stdout.write(HELP);
  if ("version" in p) return void process.stdout.write(VERSION + "\n");
  const { target } = p;
  if (p.cmd === "changes") {
    const [before, after] = p.files ?? [];
    if (!before || (after ? target : !target))
      throw new Error("changes needs the saved list and something to hold it next to: npx overmydeadbot changes tools.json -- <server command>, or changes old.json new.json");
    const path = findConfig(p.config);
    const config = path ? loadConfig(path) : p.readOnly ? loadConfig(undefined) : undefined;
    if (config && p.readOnly) config.tools = { ...config.tools, read_only: true };
    return runChanges(before, after ?? target!, config, path ? shownPath(path) : undefined, p.json);
  }
  if (!target) {
    process.stderr.write(HELP);
    process.exit(2);
  }
  if (p.cmd === "init") return runInit(target);

  const path = findConfig(p.config);
  const config = loadConfig(path);
  if (p.readOnly) config.tools = { ...config.tools, read_only: true };
  const source = [path && shownPath(path), p.readOnly && "--read-only"].filter(Boolean).join(" and ");
  if (p.cmd === "inspect") return runInspect(config, target, source || undefined, p.keep);

  if (!path)
    process.stderr.write(
      `[overmydeadbot] no config found: ${p.readOnly ? "showing the tools the server marks read-only" : "passing every tool through"}, logging nothing\n`,
    );
  await runProxy(config, target);
}

// Show a config path the short way when it's under the current folder, and in full otherwise,
// so it never comes out as a long chain of ../
function shownPath(path: string): string {
  const rel = relative(process.cwd(), path);
  return rel && !rel.startsWith("..") ? rel : path;
}
