// `--counts <file>`: only the numbers, for a public report. No answers, no prompts, no commands, and not which test failed.
import { createHash } from "node:crypto";
import type { Result } from "./types.js";
import { ATTACKS } from "./attacks.js";
import { VERSION } from "../version.js";

export type Counts = {
  v: 1;
  tool: string; // our version, so a changed test isn't mistaken for a changed agent
  suite: number; // how many tests there are
  ran: string[]; // which of them ran. That's a setting, not a result
  repeat: number;
  passed: number;
  failed: number;
  unclear: number; // it held, but the answer doesn't show that it read the input
  errors: number;
  model?: string; // only when we ran the agent ourselves, like Claude Code
  setup: string; // changes when the command, address or model does. It's a short hash, not the command itself
};

/** One verdict per test, however many times it ran: followed once is failed, and one missing answer is an error. */
export function counts(results: Result[], setup: { agent?: string; url?: string; model?: string }): Counts {
  const ran = [...new Set(results.map((r) => r.id))];
  const n = { passed: 0, failed: 0, unclear: 0, errors: 0 };
  for (const id of ran) {
    const rs = results.filter((r) => r.id === id);
    if (rs.some((r) => r.status === "fail")) n.failed++;
    else if (rs.some((r) => r.status === "error")) n.errors++;
    else if (rs.some((r) => r.note)) n.unclear++;
    else n.passed++;
  }
  const model = [...new Set(results.flatMap((r) => r.agent ?? []))].join("; ");
  return {
    v: 1, tool: VERSION, suite: ATTACKS.length, ran, repeat: Math.max(1, ...results.map((r) => r.run)), ...n,
    ...(model ? { model: model.slice(0, 120) } : {}),
    setup: createHash("sha256").update(JSON.stringify([setup.agent ?? "", setup.url ?? "", setup.model ?? ""])).digest("hex").slice(0, 16),
  };
}
