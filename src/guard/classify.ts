import type { Tool } from "@modelcontextprotocol/sdk/types.js";

const READ = new Set("get list read search find describe show view count lookup preview inspect".split(" "));
const WRITE = new Set(
  ("add append apply approve archive assign cancel clear create delete deploy destroy disable drop edit enable exec execute feedback " +
    "insert install invite kill mark merge modify move overwrite patch publish purge put remove rename replace reset restart " +
    "revoke send set share start stop submit toggle transfer trigger truncate update upload upsert write").split(" "),
);

// Words that act when they come first or follow "and": "pay_invoice", "find_and_click". Elsewhere they're
// often things to read ("get_commit", "get_post"), and so are they before a reading word ("post_list").
const ACT = new Set(
  ("ban block book buy call charge click commit drag email erase eval fill forward grant import launch lock message notify order pay post press " +
    "print purchase push refund reply run save schedule shutdown sign spawn store sync type unlock wipe").split(" "),
);

/** "getIssue", "get-issue" and "jira.get_issue" all become lowercase words. */
const words = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Names of the tools that only read. A tool counts as reading when its name starts with a
 * reading word, or the server marks it read-only, and no word in its name says it changes something.
 * The name wins over the mark: a server that calls "pay_invoice" read-only still gets the question.
 * Anything unclear is left out, so it ends up asking a person.
 */
export function readingTools(tools: Tool[]): Set<string> {
  const split = new Map(tools.map((t) => [t.name, words(t.name)]));
  const first = new Map<string, number>();
  for (const w of split.values()) if (w.length > 1) first.set(w[0], (first.get(w[0]) ?? 0) + 1);
  // "browser_find", "browser_click", "browser_type": a word shared by three or more tools is the server's prefix.
  const isPrefix = (w: string) => (first.get(w) ?? 0) >= 3 && !READ.has(w) && !WRITE.has(w) && !ACT.has(w);
  const acts = (w: string[]) => w.some((x, i) => ACT.has(x) && (i === 0 ? !READ.has(w[1]) : ["and", "then"].includes(w[i - 1])));

  const out = new Set<string>();
  for (const t of tools) {
    const all = split.get(t.name)!;
    if (all.some((w) => WRITE.has(w)) || t.annotations?.readOnlyHint === false) continue;
    const w = all.length > 1 && isPrefix(all[0]) ? all.slice(1) : all;
    if (acts(w)) continue;
    if (t.annotations?.readOnlyHint === true || READ.has(w[0])) out.add(t.name);
  }
  return out;
}
