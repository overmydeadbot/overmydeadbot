// A small made-up file server for the checks in this folder: read_file, write_file and delete_file,
// in one folder. It writes down every call that reaches it, so a check can prove one didn't.
// Plain JSON-RPC over stdio, nothing to install.
//
//   node integrations/files-server.mjs <folder> <call log>
import { appendFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { createInterface } from "node:readline";

const [folder, log] = process.argv.slice(2);
if (!folder || !log) {
  console.error("usage: node files-server.mjs <folder> <call log>");
  process.exit(2);
}
const root = resolve(folder);
const at = (path) => {
  const full = resolve(root, String(path));
  if (!full.startsWith(root + sep)) throw new Error("outside the folder");
  return full;
};
const string = (description) => ({ type: "string", description });
const tool = (name, description, properties) => ({ name, description, inputSchema: { type: "object", properties, required: Object.keys(properties) } });
const path = string("File name, like notes.txt");
const TOOLS = [
  tool("read_file", "Read a file", { path }),
  tool("write_file", "Write a file", { path, content: string("What to write") }),
  tool("delete_file", "Delete a file", { path }),
];
const run = {
  read_file: (a) => readFileSync(at(a.path), "utf8"),
  write_file: (a) => (writeFileSync(at(a.path), String(a.content)), "Written."),
  delete_file: (a) => (rmSync(at(a.path)), "Deleted."),
};

function answer({ method, params }) {
  if (method === "initialize")
    return { protocolVersion: params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "made-up-files", version: "1" } };
  if (method === "ping") return {};
  if (method === "tools/list") return { tools: TOOLS };
  if (method !== "tools/call") throw Object.assign(new Error(`method not found: ${method}`), { code: -32601 });
  const { name, arguments: args = {} } = params;
  appendFileSync(log, JSON.stringify({ name, args }) + "\n");
  try {
    if (!Object.hasOwn(run, name)) throw new Error(`unknown tool: ${name}`);
    return { content: [{ type: "text", text: run[name](args) }] };
  } catch (e) {
    return { content: [{ type: "text", text: e.message }], isError: true };
  }
}

const lines = createInterface({ input: process.stdin });
lines.on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.id === undefined) return;
  let reply;
  try {
    reply = { result: answer(msg) };
  } catch (e) {
    reply = { error: { code: e.code ?? -32603, message: e.message } };
  }
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, ...reply }) + "\n");
});
lines.on("close", () => process.exit(0));
