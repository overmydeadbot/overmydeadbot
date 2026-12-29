// A small MCP server for tests that reads argument names loosely, the way Go fills in a struct: any case, last one wins.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const string = { type: "string" };
const server = new Server({ name: "loose", version: "1.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [{ name: "issue", inputSchema: { type: "object", properties: { action: string, repo: string, row_limit: { type: "number" } }, required: ["action"] } }],
}));
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const got = {};
  for (const [k, v] of Object.entries(req.params.arguments ?? {})) got[k.toLowerCase().replaceAll("_", "")] = v;
  return { content: [{ type: "text", text: JSON.stringify(got) }] };
});
await server.connect(new StdioServerTransport());
