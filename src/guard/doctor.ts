// `overmydeadbot doctor`: what's set up on this computer, and whether it still holds together.
// It only reads files. It starts no server, not even with --version, and writes nothing.
// Server names, reasons and the guard's own file names are all it prints: no arguments, addresses, headers or variables.
import { accessSync, constants, existsSync, statSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import { findConfig, loadConfig } from "./config.js";
import {
  count, findApps, FOLDER_FILES, installed, isLocal, knownApps, leftAlone, mentionsScope, PACKAGE, parseSettings, plain,
  serversIn, settingsText, short, whyRules, type App, type InstallOptions,
} from "./install.js";
import { loadPermit } from "./permit.js";
import type { Obj } from "./settings.js";
import { VERSION } from "./upstream.js";

const NODE = 18;
const SYSTEMS: Record<string, string> = { darwin: "macOS", linux: "Linux", win32: "Windows" };

function onPath(name: string): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(delimiter).filter(Boolean)) {
    const file = join(dir, name);
    try {
      accessSync(file, constants.X_OK);
      if (statSync(file).isFile()) return file;
    } catch {
      // not in this folder
    }
  }
  return undefined;
}

const when = (d: Date) => {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** The guard's own words in an entry: how it's started and which rules it reads. */
function guardWords(e: { command: string; args?: string[] }) {
  const args = e.args ?? [];
  const dash = args.indexOf("--");
  const own = [e.command, ...(dash === -1 ? args : args.slice(0, dash))];
  const at = own.findIndex((a) => a === "--config" || a === "-c" || a.startsWith("--config="));
  const rules = at < 0 ? undefined : own[at].startsWith("--config=") ? own[at].slice(9) : own[at + 1];
  return { start: at < 0 ? own : own.slice(0, at), rules };
}

/** Whether one server's setup still holds together. Broken means the app can't start it, or can't start it with these rules. */
function check(start: string[], rules: string | undefined): { broken: string[]; notes: string[] } {
  const broken: string[] = [];
  const notes: string[] = [];
  // The first word is a program, and the second is the guard's own file when it runs from a copy of the code.
  if (isAbsolute(start[0]) && !existsSync(start[0])) broken.push(`the program that starts the guard is gone: ${short(plain(start[0]))}. Run guard again.`);
  const file = start.find((a) => isAbsolute(a) && /[\\/]dist[\\/]cli\.js$/.test(a));
  if (file && !existsSync(file)) broken.push(`the copy of the guard it uses is gone: ${short(plain(file))}. Run guard again.`);
  const version = start.map((a) => /^(?:@sambstudio\/mcp-scope|overmydeadbot)@(\d[\w.-]*)$/.exec(a)?.[1]).find(Boolean);
  if (version && version !== VERSION) notes.push(`It runs version ${version}, and this is ${VERSION}. To move it: npx ${PACKAGE} guard`);

  if (!rules) return { broken, notes: [...notes, "No rules file in its settings, so I can't tell which rules it runs with."] };
  if (/\$\{|^~/.test(rules) || (!isAbsolute(rules) && !/^\.(overmydeadbot|mcp-scope)\//.test(rules)))
    return { broken, notes: [...notes, "Its rules file isn't named by its full path, so I can't check it from here."] };
  try {
    const path = findConfig(rules)!;
    if (!existsSync(path)) {
      broken.push(`its rules file is missing: ${short(plain(path))}. The app can't start the server without it.`);
      return { broken, notes };
    }
    const config = loadConfig(path);
    config.permit?.files.forEach(loadPermit);
    notes.push(`Rules: ${short(plain(path))}, and they load${version && version !== VERSION ? ` in ${VERSION}. I can't tell for ${version}` : ""}.`);
    const log = config.log?.file;
    if (!log) notes.push("These rules keep no log.");
    else if (existsSync(log) && statSync(log).size) notes.push(`Last call in its log: ${when(statSync(log).mtime)}`);
    else notes.push("No calls in its log yet.");
  } catch (e) {
    broken.push(`its rules file doesn't load: ${whyRules(e)}`);
  }
  return { broken, notes };
}

/** Prints what it finds, and gives back how many things are broken. */
export function doctor(o: Pick<InstallOptions, "apps" | "file" | "servers" | "out"> = {}): number {
  const out = o.out ?? ((l: string) => void process.stdout.write(l + "\n"));
  let broken = 0;
  let behind = 0;
  let open = 0;
  const bad = (line: string) => {
    broken++;
    out(`${line.replace(/\.?$/, ".")}`);
  };

  out(`overmydeadbot ${VERSION}, Node ${process.versions.node}, ${SYSTEMS[process.platform] ?? process.platform} (${process.arch})`);
  if (Number(process.versions.node.split(".")[0]) < NODE) bad(`BROKEN: it needs Node ${NODE} or later`);
  if (!SYSTEMS[process.platform] || process.platform === "win32") out("guard isn't tested on this system. It works on macOS and Linux.");
  const claude = onPath("claude");
  out(claude ? `Claude Code's command: ${short(claude)}` : `Claude Code's command isn't here. "test" runs it, unless you give it your own agent with --agent.`);
  out("");

  const known = knownApps().map((a) => a.file);
  const apps: App[] = findApps(o);
  if (!o.file && !o.apps?.length)
    for (const f of FOLDER_FILES) if (existsSync(f) && !known.includes(resolve(f))) apps.push({ ...findApps({ file: f })[0], name: `This folder, ${f}` });

  for (const app of apps.filter((a) => existsSync(a.file))) {
    out(app.name);
    let data: Obj;
    try {
      data = parseSettings(app, settingsText(app.file));
    } catch (e) {
      bad(`  BROKEN: ${plain(e instanceof Error ? e.message : String(e))}`);
      out("");
      continue;
    }
    const servers = Object.entries(serversIn(app, data)).filter(([name]) => !o.servers?.length || o.servers.includes(name));
    if (!servers.length) out(app.id === "claude-code" ? "  No servers that work in every project." : "  No servers here.");
    for (const [name, entry] of servers) {
      const ours = isLocal(entry) ? installed(entry) : undefined;
      if (!isLocal(entry) || (!ours && !mentionsScope(entry))) {
        open++;
        const only = app.name.startsWith("This folder") || o.file ? `--file ${short(app.file)}` : `--app ${app.id === "vscode-user" ? "vscode" : app.project !== undefined ? "claude-code" : app.id}`;
        out(`  ${plain(name)}: ${leftAlone(app, entry) ?? `NOT covered. To cover it: npx ${PACKAGE} guard ${only}`}`);
        continue;
      }
      const { start, rules } = guardWords(entry);
      const r = check(start, ours?.rules ?? rules);
      behind++;
      const off = entry.disabled === true || entry.enabled === false ? " It's turned off in the app." : "";
      out(`  ${plain(name)}: behind the guard${ours ? "" : ", set up by hand"}.${off}`);
      for (const b of r.broken) bad(`    BROKEN: ${b}`);
      for (const n of r.notes) out(`    ${n}`);
    }
    out("");
  }

  const none = apps.filter((a) => !existsSync(a.file)).map((a) => (o.file ? a.name : `${a.name} (${short(a.file)})`));
  if (none.length) out(`No settings file for: ${none.join(", ")}\n`);
  out(`${count(behind, "server")} behind the guard, ${open} not.`);
  out(broken ? `${count(broken, "thing")} broken, marked above.` : behind ? "Nothing here is broken." : open ? `Nothing is protected yet. See what would change: npx ${PACKAGE} guard --dry-run` : `There's nothing to protect yet. When an app here has an MCP server: npx ${PACKAGE} guard --dry-run. To see what it does without one: npx ${PACKAGE} try`);
  out("This only read files. A server that doesn't start, or a misspelled tool name, shows up when you run guard again.");
  return broken;
}
