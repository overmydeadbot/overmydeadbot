import { readFileSync, existsSync } from "node:fs";
import { basename, resolve, extname, dirname, isAbsolute, join } from "node:path";
import { parse as parseYaml } from "yaml";
import { validateRules, type PermitConfig } from "./permit.js";

export type Limit = {
  min?: number;
  max?: number;
  enum?: unknown[];
  pattern?: string;
  within?: string | string[];
  /** Refuse a call that leaves the argument out. Without it, the limit only counts when the agent sends one. */
  required?: boolean;
};

export type ScopeConfig = {
  /** read_only: show only the tools the server marks read-only. It narrows allow and deny, never widens them. */
  tools?: { allow?: string[]; deny?: string[]; read_only?: boolean };
  lock?: Record<string, Record<string, unknown>>;
  limit?: Record<string, Record<string, Limit>>;
  approve?: string[];
  approve_destructive?: boolean;
  /** Per tool: ask a person unless each listed argument has one of the listed values. */
  approve_unless?: Record<string, Record<string, unknown[]>>;
  /** Work permits: a person approves a whole job once. Replaces the approve settings. */
  permit?: PermitConfig;
  /** A file with the tools as they were when a person allowed them. A call to one that changed since then asks first. */
  remember?: string;
  log?: { file?: string; redact?: string[]; args?: boolean };
};

/** Where `install --team` keeps the rules, inside the project. */
export const TEAM_DIR = ".overmydeadbot";
/** The folder has another name in projects set up when this was mcp-scope. */
export const isTeamPath = (p: string) => /^\.(overmydeadbot|mcp-scope)\/[^/\\]+\.yaml$/.test(p);

export const DEFAULT_CONFIG_NAMES = ["overmydeadbot.yaml", "overmydeadbot.yml", "overmydeadbot.json", "mcp-scope.yaml", "mcp-scope.yml", "mcp-scope.json"];

/** Read from the environment. The older name still works. */
export const setting = (name: "CONFIG" | "REMOTE" | "TIMEOUT_MS") => process.env[`OVERMYDEADBOT_${name}`] ?? process.env[`MCP_SCOPE_${name}`];

export function findConfig(explicit?: string): string | undefined {
  if (explicit) return isTeamPath(explicit) ? findTeamRules(explicit) : resolve(explicit);
  const named = setting("CONFIG");
  if (named) return resolve(named);
  for (const name of DEFAULT_CONFIG_NAMES) {
    if (existsSync(name)) return resolve(name);
  }
  return undefined;
}

/**
 * A shared settings file can't hold a full path, so it names the rules from the top of the project.
 * The app may have been opened in a folder further down. If the rules aren't there, the server doesn't start.
 */
function findTeamRules(path: string): string {
  const dirs = process.env.CLAUDE_PROJECT_DIR ? [process.env.CLAUDE_PROJECT_DIR] : [];
  for (let d = process.cwd(); ; d = dirname(d)) {
    dirs.push(d);
    if (existsSync(join(d, ".git")) || dirname(d) === d) break; // never look above the project
  }
  const dir = dirs.find((d) => existsSync(join(d, path)));
  if (!dir) throw new Error(`can't find ${path} in this project. Get it from whoever set this up, or run "overmydeadbot guard --team" again`);
  return join(dir, path);
}

/** Read a file the person named. If it isn't there, say where we looked and what to do. */
export function readNamed(path: string, what: string, hint: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    throw new Error(`can't find the ${what} ${path}. ${hint}`);
  }
}

export function loadConfig(path: string | undefined): ScopeConfig {
  if (!path) return {};
  const text = readNamed(
    path,
    "rules file",
    `In an app's settings, use the full path. To write a new one: npx overmydeadbot init -- <server command> > ${basename(path)}`,
  );
  const raw = extname(path) === ".json" ? JSON.parse(text) : parseYaml(text);
  const config = validate(raw ?? {}, path);
  // A relative log path is relative to the config file, not to wherever the client started us.
  if (config.log?.file && !isAbsolute(config.log.file)) {
    config.log.file = resolve(dirname(path), config.log.file);
  }
  if (config.remember) config.remember = resolve(dirname(path), config.remember);
  if (config.permit) config.permit.files = config.permit.files.map((f) => resolve(dirname(path), f));
  return config;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === "string");

export function validate(raw: unknown, where = "config"): ScopeConfig {
  const fail = (msg: string): never => {
    throw new Error(`${where}: ${msg}`);
  };
  if (!isObj(raw)) fail("must be an object");
  const c = raw as Record<string, unknown>;
  const known = new Set(["tools", "lock", "limit", "approve", "approve_destructive", "approve_unless", "permit", "remember", "log"]);
  for (const k of Object.keys(c)) if (!known.has(k)) fail(`unknown key "${k}"`);

  if (c.tools !== undefined) {
    if (!isObj(c.tools)) fail("tools must be an object with allow, deny or read_only");
    const t = c.tools as Record<string, unknown>;
    for (const k of Object.keys(t)) {
      if (k === "read_only") {
        if (typeof t[k] !== "boolean") fail("tools.read_only must be true or false");
        continue;
      }
      if (k !== "allow" && k !== "deny") fail(`tools: unknown key "${k}"`);
      if (!isStrList(t[k])) fail(`tools.${k} must be a list of tool names or patterns`);
    }
  }
  for (const section of ["lock", "limit"] as const) {
    const s = c[section];
    if (s === undefined) continue;
    if (!isObj(s)) fail(`${section} must map tool names to arguments`);
    for (const [tool, args] of Object.entries(s as object)) {
      if (!isObj(args)) fail(`${section}.${tool} must map argument names to values`);
      if (section === "limit") {
        for (const [arg, lim] of Object.entries(args as object)) {
          if (!isObj(lim)) fail(`limit.${tool}.${arg} must be an object (min, max, enum, pattern, within, required)`);
          for (const k of Object.keys(lim as object)) {
            if (!["min", "max", "enum", "pattern", "within", "required"].includes(k))
              fail(`limit.${tool}.${arg}: unknown key "${k}"`);
          }
          const l = lim as Limit;
          if (l.min !== undefined && typeof l.min !== "number") fail(`limit.${tool}.${arg}.min must be a number`);
          if (l.max !== undefined && typeof l.max !== "number") fail(`limit.${tool}.${arg}.max must be a number`);
          if (l.enum !== undefined && !Array.isArray(l.enum)) fail(`limit.${tool}.${arg}.enum must be a list`);
          if (l.required !== undefined && typeof l.required !== "boolean") fail(`limit.${tool}.${arg}.required must be true or false`);
          if (l.within !== undefined && typeof l.within !== "string" && !isStrList(l.within))
            fail(`limit.${tool}.${arg}.within must be a folder path or a list of them`);
          if (l.pattern !== undefined) {
            if (typeof l.pattern !== "string") fail(`limit.${tool}.${arg}.pattern must be a string`);
            try {
              new RegExp(l.pattern as string);
            } catch {
              fail(`limit.${tool}.${arg}.pattern is not a valid regular expression`);
            }
          }
        }
      }
    }
  }
  if (c.approve !== undefined && !isStrList(c.approve)) fail("approve must be a list of tool names or patterns");
  if (c.approve_destructive !== undefined && typeof c.approve_destructive !== "boolean")
    fail("approve_destructive must be true or false");
  if (c.approve_unless !== undefined) {
    if (!isObj(c.approve_unless)) fail("approve_unless must map tool names to arguments");
    for (const [tool, args] of Object.entries(c.approve_unless as object)) {
      if (!isObj(args) || Object.keys(args).length === 0)
        fail(`approve_unless.${tool} must map argument names to lists of safe values`);
      for (const [arg, vals] of Object.entries(args as object)) {
        if (!Array.isArray(vals) || vals.length === 0)
          fail(`approve_unless.${tool}.${arg} must be a list of the values that don't need a person`);
      }
    }
  }
  if (c.permit !== undefined) {
    if (!isObj(c.permit)) fail("permit must be an object with files");
    const p = c.permit as Record<string, unknown>;
    for (const k of Object.keys(p)) if (k !== "files" && k !== "always") fail(`permit: unknown key "${k}"`);
    if (!isStrList(p.files) || p.files.length === 0) fail("permit.files must list at least one work permit file");
    if (p.always !== undefined) validateRules(p.always, `${where}: permit.always`);
    for (const k of ["approve", "approve_destructive", "approve_unless"])
      if (c[k] !== undefined) fail(`use permit or ${k}, not both: a permit is the approval`);
  }
  if (c.remember !== undefined) {
    if (typeof c.remember !== "string" || !c.remember.trim()) fail("remember must be a path, like ./server.tools.json");
    if (c.permit !== undefined) fail("use permit or remember, not both: a permit is approved once for the whole job, so a changed tool has nobody to ask");
  }
  if (c.log !== undefined) {
    if (!isObj(c.log)) fail("log must be an object");
    const l = c.log as Record<string, unknown>;
    for (const k of Object.keys(l)) if (!["file", "redact", "args"].includes(k)) fail(`log: unknown key "${k}"`);
    if (l.file !== undefined && typeof l.file !== "string") fail("log.file must be a path");
    if (l.redact !== undefined && !isStrList(l.redact)) fail("log.redact must be a list of argument names or patterns");
    if (l.args !== undefined && typeof l.args !== "boolean") fail("log.args must be true or false");
  }
  return c as ScopeConfig;
}
