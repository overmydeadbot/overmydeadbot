import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { matchesAny } from "./policy.js";

export const DEFAULT_REDACT = ["*token*", "*secret*", "*password*", "*api_key*", "*apikey*", "authorization", "cookie"];

export type Decision = "allowed" | "blocked" | "rejected" | "approved" | "declined" | "unapproved" | "permitted" | "permit_approved" | "permit_ended";

export type Entry = {
  ts: string;
  tool: string;
  decision: Decision;
  /** The work permit the call ran under. */
  permit?: string;
  reasons?: string[];
  args?: unknown;
  overridden?: string[];
  /** What was different about the tool since a person last said yes to it. */
  changed?: string[];
  /** Arguments the tool doesn't list. The server got them as sent. Only how many, when arguments aren't logged. */
  unlisted?: string[] | number;
  ms?: number;
  is_error?: boolean;
  result_chars?: number;
  error?: string;
};

export function redact(value: unknown, patterns: string[]): unknown {
  if (Array.isArray(value)) return value.map((v) => redact(v, patterns));
  if (value && typeof value === "object") {
    // Built from entries: setting a key called __proto__ on an object drops it, and then nobody is shown it.
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, matchesAny(k, patterns, "i") ? "[redacted]" : redact(v, patterns)]));
  }
  return value;
}

export class CallLog {
  private file?: string;
  private patterns: string[];
  private withArgs: boolean;

  constructor(opts: { file?: string; redact?: string[]; args?: boolean } = {}) {
    this.file = opts.file ? resolve(opts.file) : undefined;
    this.patterns = [...DEFAULT_REDACT, ...(opts.redact ?? [])];
    this.withArgs = opts.args ?? true;
    if (!this.file) return;
    // Find out now, not after a call has run.
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      appendFileSync(this.file, "", { mode: 0o600 });
    } catch (e) {
      throw new Error(`can't write the log: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  write(entry: Omit<Entry, "ts">): Entry {
    const e: Entry = { ts: new Date().toISOString(), ...entry };
    // "row_limit must be at most 500 (got 900)": the value is part of the arguments, so the same rules go for it.
    // A permit names one inside another as headers.authorization, and any part of that can be the secret one.
    const secret = (path: string) => [path, ...path.split(/[.[\]]+/)].some((k) => matchesAny(k, this.patterns, "i"));
    e.reasons &&= e.reasons.map((r) => (!this.withArgs || secret(r.split(" must ")[0]) ? r.replace(/ \(got .*\)$/s, "") : r));
    if (!this.withArgs) {
      delete e.args;
      if (Array.isArray(e.unlisted)) e.unlisted = e.unlisted.length;
    } else if (e.args !== undefined) e.args = redact(e.args, this.patterns);
    if (this.file) appendFileSync(this.file, JSON.stringify(e) + "\n", { mode: 0o600 });
    return e;
  }
}
