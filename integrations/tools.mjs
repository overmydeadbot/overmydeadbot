// What each tool of a server can do, from the saved list in its folder (tools.json). Facts only, and no score:
// the server's own mark, what its name says, and what our tested rules do with it.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Our own saved file, or a bare list of tools. Nothing when there's no list. */
export function savedTools(dir) {
  const path = join(dir, "tools.json");
  if (!existsSync(path)) return undefined;
  const raw = JSON.parse(readFileSync(path, "utf8"));
  const tools = Array.isArray(raw) ? raw : raw.tools;
  return [...tools].sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** The server's own words about a tool, in ours. MCP says an unmarked tool counts as one that may delete. */
export function mark(t) {
  const a = t.annotations ?? {};
  if (a.readOnlyHint === true) return "only reads";
  if (a.destructiveHint === true) return "can delete or overwrite";
  if (a.readOnlyHint === false && a.destructiveHint === false) return "changes things, deletes nothing";
  if (a.readOnlyHint === false) return "changes things";
  return "no mark";
}

// The guard's own code decides, so a page can't say something else than the guard does. It's there after `npm run build`.
const guard = await Promise.all(["classify.js", "config.js", "policy.js"].map((f) => import(new URL(`../dist/guard/${f}`, import.meta.url)))).catch(() => undefined);

export function facts(dir, rulesFile = "overmydeadbot.yaml") {
  const tools = savedTools(dir);
  if (!tools) return undefined;
  if (!guard) throw new Error("the tables need the guard's code. Run `npm run build` first");
  const [{ readingTools }, { loadConfig }, { Policy }] = guard;
  const reads = readingTools(tools), path = join(dir, rulesFile);
  const policy = existsSync(path) ? new Policy(loadConfig(path)) : undefined;
  const ours = (t) => (!policy ? undefined : !policy.isAllowed(t.name, t) ? "hidden" : policy.needsApproval(t.name, t) ? "asks you" : "runs");
  return tools.map((t) => ({ name: t.name, mark: mark(t), reads: reads.has(t.name), ours: ours(t) }));
}
