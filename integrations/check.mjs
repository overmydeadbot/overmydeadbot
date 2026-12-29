// Shared by the checks in this folder: connect to a server straight, and through the guard.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { copyFileSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

// The published package by default. OVERMYDEADBOT_CLI points at a local build instead.
export const guard = process.env.OVERMYDEADBOT_CLI
  ? [process.execPath, process.env.OVERMYDEADBOT_CLI]
  : ["npx", "-y", "overmydeadbot@0.12.0"];
// Optional: a command that puts every server in a sandbox, like "sandbox-exec -f box.sb".
export const box = process.env.SANDBOX ? process.env.SANDBOX.split(" ") : [];

/** The full path of a file next to a check. */
export const here = (url, file) => fileURLToPath(new URL(file, url));

/** A copy of the rules in a new temporary folder, so the call log lands there and not in the project. */
export function rulesFor(url, file = "overmydeadbot.yaml") {
  const dir = mkdtempSync(join(tmpdir(), "omdb-check-"));
  const path = join(dir, basename(file));
  copyFileSync(fileURLToPath(new URL(file, url)), path);
  return { dir, path };
}
export const logOf = (path) => readFileSync(path, "utf8").trim().split("\n").map((l) => JSON.parse(l));

export async function connect(command, env = {}) {
  const [cmd, ...args] = [...box, ...command];
  const client = new Client({ name: "check", version: "1" }, { capabilities: {} });
  const stderr = [];
  const t = new StdioClientTransport({ command: cmd, args, cwd: tmpdir(), env: { ...process.env, ...env }, stderr: "pipe" });
  t.stderr?.on("data", (d) => stderr.push(String(d)));
  try {
    await client.connect(t);
  } catch (e) {
    throw new Error(`${e.message}\n${stderr.join("").slice(-1500)}`);
  }
  return {
    client,
    names: async () => (await client.listTools()).tools.map((x) => x.name).sort(),
    call: async (name, args = {}) => {
      try {
        const r = await client.callTool({ name, arguments: args });
        return { error: r.isError === true, text: (r.content ?? []).map((c) => c.text ?? "").join("\n") };
      } catch (e) {
        return { error: true, text: String(e.message) };
      }
    },
    close: () => client.close(),
  };
}

let failed = 0;
export function check(what, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${detail !== "" ? `  (${detail})` : ""}`);
}
export function done() {
  console.log(failed ? `\n${failed} failed` : "\nall held");
  process.exit(failed ? 1 : 0);
}
export function need(path, how) {
  if (path && existsSync(path)) return path;
  console.error(how);
  process.exit(2);
}
