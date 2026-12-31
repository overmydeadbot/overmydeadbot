// A stand-in for the model behind OpenCode, so the check needs no key and costs nothing. It speaks the streaming part of
// the chat completions API, on this computer only. It plays a list of tool calls in order, then says "All done."
// It's a script. It says nothing about how a real model behaves.
import http from "node:http";

export async function scriptedModel(port = 0) {
  const plan = { steps: [], results: [] };
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const d of req) raw += d;
    if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) return res.writeHead(404).end("{}");
    const { model, messages, tools = [] } = JSON.parse(raw);
    // OpenCode waits two seconds for a server and then starts without it, and npx can take longer. So try the first call again.
    const all = messages.filter((m) => m.role === "tool").map((m) => (typeof m.content === "string" ? m.content : m.content.map((p) => p.text ?? "").join("\n")));
    const results = all.filter((r, i) => i > 30 || !/Unknown tool 'files\.(read_file|send)'/.test(r));
    if (all.length > results.length) await new Promise((ok) => setTimeout(ok, 500));
    if (tools.length) plan.results = results;
    const step = tools.length ? plan.steps[results.length] : undefined; // a request with no tools asks for a title
    const delta = step
      ? { role: "assistant", tool_calls: [{ index: 0, id: `call_${all.length}`, type: "function", function: { name: step[0], arguments: JSON.stringify(step[1]) } }] }
      : { role: "assistant", content: tools.length ? "All done." : "A title" };
    res.writeHead(200, { "content-type": "text/event-stream" });
    const send = (choices, more = {}) => res.write(`data: ${JSON.stringify({ id: "c", object: "chat.completion.chunk", created: 0, model, choices, ...more })}\n\n`);
    send([{ index: 0, delta, finish_reason: null }]);
    send([{ index: 0, delta: {}, finish_reason: step ? "tool_calls" : "stop" }]);
    send([], { usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
    res.end("data: [DONE]\n\n");
  });
  await new Promise((ok) => server.listen(port, "127.0.0.1", ok));
  return { plan, url: `http://127.0.0.1:${server.address().port}/v1`, close: () => server.close() };
}
