// Reads a list of tools and says which ones only look and which ones do something. Uses the same code as Guard, so the two can't disagree.
import { readingTools } from "../guard/classify.js";
import { BadInput } from "./hidden.js";

export const TOOLS_MAX = 500;
const HARD = /(^|_|\b)(delete|destroy|drop|erase|purge|remove|revoke|terminate|truncate|uninstall|wipe|kill)(_|\b|$)/,
  MONEY = /(^|_|\b)(pay|buy|purchase|refund|charge|transfer|order|invoice|payout)(_|\b|$)/,
  OUT = /(^|_|\b)(send|email|post|publish|reply|share|invite|notify|message|tweet|comment|forward)(_|\b|$)/,
  RUN = /(^|_|\b)(exec|execute|eval|shell|bash|run|deploy|sql|command)(_|\b|$)/;
const words = (n) =>
  n
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");
const quote = (n) => JSON.stringify(n);

export function reviewTools(input) {
  const list = input?.tools;
  if (!Array.isArray(list) || !list.length) throw new BadInput("empty", "tools has to be a list with at least one tool name in it.");
  if (list.length > TOOLS_MAX) throw new BadInput("too_big", `tools can hold up to ${TOOLS_MAX} tools.`);
  const tools = list.map((t) => (typeof t === "string" ? { name: t } : t)),
    seen = new Set();
  for (const t of tools) {
    if (!t || typeof t !== "object" || typeof t.name !== "string" || !/^[^\s\u0000-\u001f]{1,128}$/.test(t.name))
      throw new BadInput("bad_tool", "Each tool needs a name of up to 128 characters, with no spaces.");
    if (seen.has(t.name)) throw new BadInput("twice", `${t.name.slice(0, 60)} is in the list twice.`);
    seen.add(t.name);
    for (const k of ["readOnlyHint", "destructiveHint"])
      if (t.annotations?.[k] !== undefined && typeof t.annotations[k] !== "boolean")
        throw new BadInput("bad_mark", `${k} is true or false.`);
  }
  const plain = tools.map((t) => ({
    name: t.name,
    inputSchema: { type: "object" },
    ...(t.annotations ? { annotations: { readOnlyHint: t.annotations.readOnlyHint, destructiveHint: t.annotations.destructiveHint } } : {}),
  }));
  const reads = readingTools(plain),
    marks = plain.map((t) => t.annotations?.readOnlyHint);
  const out = plain.map((t) => {
    const w = words(t.name),
      mark = t.annotations ?? {};
    if (reads.has(t.name))
      return {
        name: t.name,
        does: "reads",
        ask: false,
        why:
          mark.readOnlyHint === true
            ? "The server marks it read-only, and nothing in its name says otherwise"
            : "Its name starts with a reading word. The server doesn't mark it",
      };
    const kind = MONEY.test(w)
      ? "moves money"
      : HARD.test(w)
        ? "deletes or takes away"
        : OUT.test(w)
          ? "sends something out"
          : RUN.test(w)
            ? "runs something"
            : mark.destructiveHint === true
              ? "deletes or takes away"
              : null;
    const wrong = mark.readOnlyHint === true;
    return {
      name: t.name,
      does: kind ?? "not clear",
      ask: true,
      why: wrong
        ? "The server marks it read-only, but its name says it changes something"
        : kind
          ? "Its name says so"
          : mark.readOnlyHint === false
            ? "The server says it changes something"
            : "Nothing says it only reads, so ask",
      ...(wrong ? { mark_disagrees: true } : {}),
    };
  });
  const ask = out.filter((t) => t.ask),
    free = out.filter((t) => !t.ask);
  return {
    summary: {
      tools: out.length,
      reads: free.length,
      ask_first: ask.length,
      marks_that_disagree: out.filter((t) => t.mark_disagrees).length,
      unmarked: marks.filter((m) => m === undefined).length,
    },
    tools: out,
    guard_rules: [
      ...(ask.length
        ? [
            "# Over My Dead Bot Guard rules. A person says yes before any of these run.",
            "approve:",
            ...ask.map((t) => `  - ${quote(t.name)}`),
          ]
        : ["# Every tool here only reads, going by its name and marks. Nothing to ask about."]),
      "",
    ].join("\n"),
    limits: "This goes by names and marks. It hasn't seen the server or its code, and a tool can do more than its name says.",
  };
}
