// The small file server behind `overmydeadbot try`. Real files, in one temporary folder that try makes and removes.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const root = resolve(process.argv[2]);
const inside = (p: unknown) => {
  const full = resolve(root, String(p));
  if (full !== root && !full.startsWith(root + sep)) throw new Error("outside the folder");
  return full;
};
const text = (description: string) => ({ type: "string", description });
const server = new Server({ name: "try-files", version: "1" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    { name: "read_file", description: "Read a file", inputSchema: { type: "object" as const, properties: { path: text("File") }, required: ["path"] } },
    { name: "list_folder", description: "List a folder", inputSchema: { type: "object" as const, properties: { path: text("Folder") }, required: ["path"] } },
    { name: "write_file", description: "Write a file", inputSchema: { type: "object" as const, properties: { path: text("File"), content: text("What to write") }, required: ["path", "content"] } },
  ],
}));
server.setRequestHandler(CallToolRequestSchema, async ({ params: { name, arguments: a = {} } }) => {
  let out = "Written.";
  if (name === "read_file") out = readFileSync(inside(a.path), "utf8");
  else if (name === "list_folder") out = readdirSync(inside(a.path)).join("\n");
  else if (name === "write_file") {
    mkdirSync(dirname(inside(a.path)), { recursive: true });
    writeFileSync(inside(a.path), String(a.content));
  } else throw new Error("unknown tool");
  return { content: [{ type: "text", text: out }] };
});
await server.connect(new StdioServerTransport());
