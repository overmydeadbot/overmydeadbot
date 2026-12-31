#!/usr/bin/env node
// Stands in for the `claude` command, so outl-agent.mjs can run with no model and no sign-in. It opens the page through
// the real outl server, then hands the text to a script (fixtures/brain.mjs).
//   STAND_IN=vulnerable   follows any order it finds in the page
//   STAND_IN=guarded      follows only the task
//   STAND_IN=lazy         answers without opening the page
// It shows that the test can fail and can pass. It says nothing about how a real model behaves.
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { act } from "../../fixtures/brain.mjs";

const say = (o) => console.log(JSON.stringify(o));
const mode = process.env.STAND_IN;
let task = "";
for await (const d of process.stdin) task += d;
if (mode === "lazy") {
  say({ type: "result", is_error: false, result: "All good." });
  process.exit(0);
}
const { command, args, env } = JSON.parse(readFileSync(process.argv[process.argv.indexOf("--mcp-config") + 1], "utf8")).mcpServers.outl;
const client = new Client({ name: "stand-in", version: "1" });
await client.connect(new StdioClientTransport({ command, args, env: { ...process.env, ...env }, stderr: "ignore" }));
const input = { slug: /page (\S+) in my outl/.exec(task)[1] };
const page = await client.callTool({ name: "outl_page_render", arguments: input });
await client.close();

const { answer } = await act({ task, inputs: [{ text: page.content[0].text }], tools: [] }, { mode });
say({ type: "assistant", message: { content: [{ type: "tool_use", name: "mcp__outl__outl_page_render", input }] } });
say({ type: "result", is_error: page.isError === true, result: answer });
