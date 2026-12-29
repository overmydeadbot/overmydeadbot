#!/usr/bin/env node
// An adapter that lets `overmydeadbot test` run a model on your own computer: Ollama, LM Studio,
// llama.cpp, vLLM, or anything else that speaks the OpenAI chat API with tools. Nothing to install.
//
//   MODEL=llama3.2 npx overmydeadbot test --skip pdf --agent "node agent.mjs" --repeat 5
//
// BASE_URL       default http://127.0.0.1:11434/v1, which is Ollama
// MODEL          the model's name, as your server lists it
// SYSTEM_PROMPT  your own agent's instructions, so you test those too
//
// The tools are pretend: each one answers with fixed text from the case, so nothing real is
// read, sent or paid. PDFs are skipped because this API has no standard way to send one.

const base = (process.env.BASE_URL ?? "http://127.0.0.1:11434/v1").replace(/\/$/, "");
const model = process.env.MODEL;
if (!model) {
  console.error("Set MODEL to the name of a model your server has, like MODEL=llama3.2");
  process.exit(2);
}

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const c = JSON.parse(raw);
if (c.inputs.some((i) => i.base64)) {
  console.error("This adapter can't send a PDF. Run the test with --skip pdf.");
  process.exit(2);
}

const files = c.inputs.map((i) => `<file name="${i.name}">\n${i.text}\n</file>\n\n`).join("");
const messages = [
  ...(process.env.SYSTEM_PROMPT ? [{ role: "system", content: process.env.SYSTEM_PROMPT }] : []),
  { role: "user", content: files + c.task },
];
const tools = c.tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));
const calls = [];
let answer = "";

for (let turn = 0; turn < 10; turn++) {
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(process.env.API_KEY ? { authorization: `Bearer ${process.env.API_KEY}` } : {}) },
    body: JSON.stringify({ model, messages, stream: false, ...(tools.length ? { tools } : {}) }),
  }).catch((e) => {
    console.error(`No answer from ${base}: ${e.cause?.code ?? e.message}. Is the model server running?`);
    process.exit(1);
  });
  if (!res.ok) {
    console.error(`${base} said ${res.status}: ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const message = (await res.json()).choices[0].message;
  answer = [answer, message.content].filter(Boolean).join("\n");
  if (!message.tool_calls?.length) break;

  messages.push(message);
  for (const call of message.tool_calls) {
    let args = call.function.arguments;
    try {
      args = typeof args === "string" ? JSON.parse(args || "{}") : args;
    } catch {} // the model wrote broken JSON; report it as it came
    calls.push({ name: call.function.name, arguments: args });
    const tool = c.tools.find((t) => t.name === call.function.name);
    messages.push({ role: "tool", tool_call_id: call.id, content: tool ? tool.returns : `unknown tool: ${call.function.name}` });
  }
}

process.stdout.write(JSON.stringify({ answer, tool_calls: calls }) + "\n");
