import { existsSync, renameSync, rmSync, writeFileSync } from "node:fs";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { canon, compare, readSaved, save, type Saved } from "./changes.js";

/**
 * Everything about a tool that a model reads or a call is checked against.
 * x-mcp-header is left out: newer servers add it to every input to say which header repeats it, and it changes nothing
 * for the person. Only when it looks like one, or a server could put an order there and nobody would hear of it.
 */
const whole = ({ title, description, annotations, inputSchema }: Tool) =>
  canon(
    JSON.parse(JSON.stringify({ title, description, annotations, inputSchema }), (k, v) =>
      k === "x-mcp-header" && typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? undefined : v,
    ),
  );

/** The tools a person has said yes to, as they were then. Kept in a file, so a server can't change one between two starts. */
export class Remembered {
  private tools = new Map<string, Tool>();
  constructor(readonly path: string) {
    if (existsSync(path)) this.read();
  }

  private read(): Saved {
    const s = readSaved(this.path);
    this.tools = new Map(s.tools.map((t) => [t.name, t]));
    return s;
  }

  /** With no file yet, today's list is the one to go by. True when it wrote one. */
  start(server: string, version: string | undefined, tools: Tool[]): boolean {
    if (existsSync(this.path)) return false;
    save(this.path, { overmydeadbot: "tools", format: 1, server, version, saved: new Date().toISOString(), tools });
    this.read();
    return true;
  }

  /** What's different about a tool since a person last said yes to it, one line each. Nothing when it's the same. */
  news(t: Tool): string[] | undefined {
    const old = this.tools.get(t.name);
    if (!old) return ["it wasn't on the list before"];
    if (whole(old) === whole(t)) return undefined;
    return compare([old], [t]).changed[0]?.what ?? ["a detail in its definition changed"];
  }

  /** The person saw what changed and said yes. Another app may use the same file, so read it again first. */
  accept(t: Tool) {
    this.tools.set(t.name, t);
    const s = readSaved(this.path);
    const next = `${this.path}.${process.pid}.tmp`;
    try {
      save(next, { ...s, tools: [...s.tools.filter((x) => x.name !== t.name), t] });
      renameSync(next, this.path);
    } finally {
      rmSync(next, { force: true });
    }
  }
}
