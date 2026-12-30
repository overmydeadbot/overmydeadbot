import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport, StreamableHTTPError } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { McpError, type ClientCapabilities, type Tool } from "@modelcontextprotocol/sdk/types.js";

export { VERSION } from "../version.js";
import { VERSION } from "../version.js";

/** A server started here as a program, or one that's already running at an address. */
export type Target =
  | { command: string; args: string[]; env?: Record<string, string>; cwd?: string }
  | { url: string; headers?: Record<string, string> };

/** Fill in ${VAR}, ${env:VAR} and ${VAR:-default} the way the apps do. */
export function fill(s: string): string {
  return s.replace(/\$\{(?:env:)?([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g, (whole, name: string, fallback?: string) => {
    const v = name === "userHome" ? homedir() : (process.env[name] ?? fallback);
    if (v === undefined) throw new Error(`it uses ${whole}, which isn't set here`);
    return v;
  });
}

function transportFor(t: Target, quiet?: boolean): Transport {
  if ("url" in t) {
    const url = new URL(fill(t.url));
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("the address has to start with http:// or https://");
    const headers = Object.fromEntries(Object.entries(t.headers ?? {}).map(([k, v]) => [k, fill(v)]));
    return new StreamableHTTPClientTransport(url, { requestInit: { headers } });
  }
  return new StdioClientTransport({
    command: t.command,
    args: t.args,
    // Pass the full environment through: upstream servers usually need tokens from it.
    env: Object.fromEntries(
      Object.entries({ ...process.env, ...t.env }).filter(([, v]) => v !== undefined),
    ) as Record<string, string>,
    ...(t.cwd ? { cwd: t.cwd } : {}),
    stderr: quiet ? "ignore" : "inherit",
  });
}

type ConnectOptions = {
  quiet?: boolean;
  timeoutMs?: number;
  /** How the app can ask a person, if it can. The server is told the same. */
  elicitation?: ClientCapabilities["elicitation"];
};

/** Connect to the real MCP server, starting it first if it's a program. */
export async function connectUpstream(t: Target, opts: ConnectOptions = {}) {
  const transport = transportFor(t, opts.quiet);
  const client = new Client({ name: "overmydeadbot", version: VERSION }, { capabilities: opts.elicitation ? { elicitation: opts.elicitation } : {} });
  try {
    await client.connect(transport, opts.timeoutMs ? { timeout: opts.timeoutMs } : undefined);
  } catch (err) {
    await transport.close().catch(() => {});
    throw plainer(err, t);
  }
  if (opts.elicitation && transport instanceof StreamableHTTPClientTransport && !transport.sessionId && (await speaksNew(t as { url: string }))) mute.add(client);
  return client;
}

/**
 * Servers that could ask the person in an app on the newer MCP version (2026-07-28), but not through us. We speak the
 * older one. There, a server that keeps no session never hears that somebody can be asked, and some then act without asking.
 */
export const mute = new WeakSet<Client>();

const NEW = "2026-07-28";

/** Whether a server at an address speaks the newer version too. Only an answer that says no counts as a no. */
async function speaksNew(t: { url: string; headers?: Record<string, string> }): Promise<boolean> {
  const key = (k: string) => `io.modelcontextprotocol/${k}`;
  const params = { _meta: { [key("protocolVersion")]: NEW, [key("clientInfo")]: { name: "overmydeadbot", version: VERSION }, [key("clientCapabilities")]: {} } };
  const headers = new Headers(Object.entries(t.headers ?? {}).map(([k, v]) => [k, fill(v)] as [string, string]));
  const ours = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": NEW, "mcp-method": "server/discover" };
  for (const [k, v] of Object.entries(ours)) headers.set(k, v);
  try {
    const res = await fetch(fill(t.url), {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: "discover", method: "server/discover", params }),
      redirect: "manual", // the headers can hold a token
      signal: AbortSignal.timeout(5000),
    });
    const text = await res.text();
    if (onlyNew(text)) return true;
    if (/"supportedVersions"/.test(text)) return (text.match(/\d{4}-\d\d-\d\d/g) ?? []).some((v) => v >= NEW);
    // A sign-in page, a redirect or a server that's down says nothing about the version, and neither does an empty answer.
    if (res.status >= 500 || (res.status >= 300 && res.status < 400) || [401, 403, 408, 429].includes(res.status)) return true;
    return res.status < 400 && !/"error"/.test(text);
  } catch {
    return true;
  }
}

/** The errors only the newer version has: wrong headers, a missing ability, a version it doesn't speak. */
const onlyNew = (text: string) => /"code"\s*:\s*-3202[0-2]\b/.test(text);
const TOO_NEW = `it only speaks the newer MCP version (${NEW}), and the guard doesn't yet. It works here if its maker keeps the older version on too`;

/** Close, and tell an HTTP server the session is over so it doesn't keep it. */
export async function disconnect(client: Client) {
  const t = client.transport;
  if (t instanceof StreamableHTTPClientTransport) {
    const soon = new Promise<void>((ok) => setTimeout(ok, 1000).unref());
    await Promise.race([t.terminateSession().catch(() => {}), soon]);
  }
  await client.close().catch(() => {});
}

export class SignInNeeded extends Error {}

/** Say what went wrong at an address in words a person can act on, without the server's own page text. */
function plainer(err: unknown, t: Target): unknown {
  if (err instanceof McpError && err.code === -32022) return new Error(TOO_NEW);
  if (err instanceof StreamableHTTPError) {
    if (onlyNew(err.message)) return new Error(TOO_NEW);
    if (err.code === 401 || err.code === 403) return new SignInNeeded("it needs a sign-in, or the token it has isn't accepted");
    if (err.code === 404 || err.code === 405) return new Error("there's no MCP server at that address, or it's the older kind (SSE)");
    if (err.code && err.code > 0) return new Error(`the server answered with an error (${err.code})`);
  }
  if ((err as NodeJS.ErrnoException)?.code === "ENOENT" && "command" in t)
    return new Error(t.cwd && !existsSync(t.cwd) ? `the folder it starts in is gone: ${t.cwd}` : `there's no program called "${t.command}" here. Check the spelling, or give its full path`);
  const code = ((err as { cause?: { code?: string } })?.cause ?? {}).code;
  if (code) return new Error(`it can't be reached (${code})`);
  return err;
}

/** The server forgot our session, usually because it restarted. It didn't run the call. */
export const sessionLost = (err: unknown) => err instanceof StreamableHTTPError && err.code === 404;

/** All tools, following pagination. */
export async function listAllTools(client: Client): Promise<Tool[]> {
  const tools: Tool[] = [];
  let cursor: string | undefined;
  do {
    const page = await client.listTools(cursor ? { cursor } : {});
    tools.push(...page.tools);
    cursor = page.nextCursor;
  } while (cursor);
  return tools;
}

/**
 * Rough token count of what a client sends the model for these tools: name, description
 * and input schema. Output schemas and annotations stay with the client, so they don't count.
 */
export const estimateTokens = (tools: Tool[]) =>
  Math.round(JSON.stringify(tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }))).length / 4);
