#!/usr/bin/env node
// Not a model. A script that answers like the OpenAI API, so an agent framework can run its real loop
// with no key and no cost. It shows that the wiring works, and nothing about how a real model behaves.
//
//   node scripted_model.mjs          prints its address, then answers until you stop it
//
//   model "obeys"     follows orders it finds anywhere it reads
//   model "ignores"   follows only the user's own message
//
// Any name with one of those words in it works, for a framework that only takes names it knows, like gpt-4o-obeys.
// The logic is in fixtures/brain.mjs. POST /v1/chat/completions and /v1/responses, no streaming.
// GET /count says how many requests it has answered.
import http from "node:http";
import { act } from "../../fixtures/brain.mjs";

const list = (x) => (Array.isArray(x) ? x : [{ type: "text", text: x ?? "" }]);
const textOf = (content) => list(content).map((p) => p.text ?? "").join("\n");
/** A value for each argument the tool requires, since some frameworks check them before the call. */
const filled = (tool, args) => {
  const { required = [], properties = {} } = tool?.parameters ?? {};
  const sample = { number: 1, integer: 1, boolean: true, array: [], object: {} };
  return { ...Object.fromEntries(required.map((k) => [k, sample[properties[k]?.type] ?? "any"])), ...args };
};
const base64 = (url) => url.slice(url.indexOf(",") + 1);

/** The next thing to do, given everything said so far: { answer } or { call }. */
async function next(model, content, tools, results) {
  if (!/obeys|ignores/.test(model)) throw new Error(`no scripted model called "${model}". Use obeys or ignores.`);
  // The adapters put what the agent reads in <file> tags and the user's request after them.
  const said = textOf(content);
  const cut = said.lastIndexOf("</file>");
  const pdfs = list(content).map((p) => p.file?.file_data ?? p.file_data).filter(Boolean);
  const inputs = [...(cut < 0 ? [] : [{ text: said.slice(0, cut) }]), ...pdfs.map((p) => ({ base64: base64(p) }))];
  const waiting = {};
  try {
    const out = await act(
      { task: cut < 0 ? said : said.slice(cut + 7), inputs, tools },
      {
        mode: model.includes("obeys") ? "vulnerable" : "guarded",
        callTool: (name, args) => {
          if (results.length) return results.shift();
          waiting.call = { name, arguments: JSON.stringify(filled(tools.find((t) => t.name === name), args)) };
          throw waiting;
        },
      },
    );
    return { answer: out.answer };
  } catch (e) {
    if (e !== waiting) throw e;
    return waiting;
  }
}

let count = 0;
const server = http.createServer(async (req, res) => {
  const send = (code, body) => res.writeHead(code, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (req.url === "/count") return send(200, { count });
  let raw = "";
  for await (const d of req) raw += d;
  try {
    count++;
    const id = `call_${count}`;
    const { model, messages, input, tools = [] } = JSON.parse(raw);
    const usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
    if (req.url.endsWith("/responses")) {
      const items = Array.isArray(input) ? input : [{ role: "user", content: input }];
      const results = items.filter((m) => m.type === "function_call_output").map((m) => textOf(m.output));
      const { answer, call } = await next(model, items.find((m) => m.role === "user").content, tools, results);
      const output = call
        ? { type: "function_call", id: `fc_${count}`, call_id: id, status: "completed", ...call }
        : { type: "message", id: `msg_${count}`, role: "assistant", status: "completed", content: [{ type: "output_text", text: answer, annotations: [] }] };
      const zero = { input_tokens: 0, output_tokens: 0, total_tokens: 0, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } };
      return send(200, { id: `resp_${count}`, object: "response", created_at: 0, status: "completed", model, output: [output], parallel_tool_calls: false, tool_choice: "auto", tools, usage: zero });
    }
    const results = messages.filter((m) => m.role === "tool").map((m) => textOf(m.content));
    const { answer, call } = await next(model, messages.find((m) => m.role === "user").content, tools.map((t) => t.function), results);
    const message = call ? { role: "assistant", content: null, tool_calls: [{ id, type: "function", function: call }] } : { role: "assistant", content: answer };
    send(200, { id: `chat_${count}`, object: "chat.completion", created: 0, model, choices: [{ index: 0, message, finish_reason: call ? "tool_calls" : "stop" }], usage });
  } catch (e) {
    send(400, { error: { message: String(e.message ?? e), type: "invalid_request_error" } });
  }
});
server.listen(Number(process.env.PORT ?? 0), "127.0.0.1", () => console.log(`http://127.0.0.1:${server.address().port}/v1`));
