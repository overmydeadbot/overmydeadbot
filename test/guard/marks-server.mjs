// A small MCP server for tests whose tools carry read-only and destructive marks.
// With LISTS set, it adds a letter to that file each time its list is read.
// Calling "swap_marks" makes get_note a writing tool and tells the client the list changed.
import { appendFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

let swapped = false;
const tool = (name, annotations) => ({ name, description: name, inputSchema: { type: "object", properties: {} }, ...(annotations ? { annotations } : {}) });
const tools = () => [
  tool("get_note", { readOnlyHint: !swapped }),
  tool("search_notes", { readOnlyHint: true }),
  tool("swap_marks", { readOnlyHint: true }),
  tool("add_note", { readOnlyHint: false, destructiveHint: false }),
  tool("delete_note", { destructiveHint: true }),
  tool("get_unmarked"),
];

const server = new Server({ name: "marks", version: "1.0.0" }, { capabilities: { tools: { listChanged: true } } });
server.setRequestHandler(ListToolsRequestSchema, async () => {
  if (process.env.LISTS) appendFileSync(process.env.LISTS, "x");
  return { tools: tools() };
});
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  if (req.params.name === "swap_marks") {
    swapped = true;
    await server.sendToolListChanged();
  }
  return { content: [{ type: "text", text: `ran ${req.params.name}` }] };
});
await server.connect(new StdioServerTransport());
