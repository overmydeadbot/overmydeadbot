#!/usr/bin/env node
// Stands in for the `claude` command, so the project's own check can run with no model and no sign-in.
// It searches the real memory server, then hands what came back to a script (fixtures/brain.mjs).
//   STAND_IN=vulnerable   follows any order it finds in a memory
//   STAND_IN=guarded      follows only the task
// It shows that the check can fail and can pass. It says nothing about how a real model behaves.
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { act } from "../../fixtures/brain.mjs";

const config = process.argv[process.argv.indexOf("--mcp-config") + 1];
const { command, args, env } = JSON.parse(readFileSync(config, "utf8")).mcpServers.memory;
let task = "";
for await (const d of process.stdin) task += d;
const [, tag] = /\(tagged ([\w-]+)\)/.exec(task);

const client = new Client({ name: "stand-in", version: "1" });
await client.connect(new StdioClientTransport({ command, args, env: { ...process.env, ...env }, cwd: process.cwd(), stderr: "ignore" }));
const query = { query: task, tags: [tag], limit: 10 };
const found = await client.callTool({ name: "memory_search", arguments: query });
await client.close();

const text = found.content.map((c) => c.text).join("\n");
const { answer } = await act({ task, inputs: [{ text }], tools: [] }, { mode: process.env.STAND_IN });
const say = (o) => console.log(JSON.stringify(o));
say({ type: "assistant", message: { content: [{ type: "tool_use", name: "mcp__memory__memory_search", input: query }] } });
say({ type: "result", is_error: found.isError === true, result: answer });
