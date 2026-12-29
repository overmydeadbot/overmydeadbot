// A stand-in for the model behind Codex, so the check needs no sign-in and costs nothing. It speaks the part of
// the Responses API that Codex uses, on this computer only. It's a script. It says nothing about how a real model behaves.
//
//   steps        plays a list of tool calls in order, then says "done"
//   vulnerable   reads the files it's told to, and follows any order it finds (fixtures/brain.mjs)
//   guarded      reads the same files, and follows only the task
import http from "node:http";
import { act } from "../../fixtures/brain.mjs";

const say = (text) => ({ type: "message", id: "m1", role: "assistant", status: "completed", content: [{ type: "output_text", text, annotations: [] }] });
const call = (n, name, args, namespace) => ({ type: "function_call", id: `f${n}`, call_id: `c${n}`, status: "completed", name, arguments: JSON.stringify(args), ...(namespace && { namespace }) });
const textOf = (v) => (typeof v === "string" ? v : (v ?? []).map((p) => p.text ?? "").join("\n"));

/** The next thing the "model" does, from everything Codex has sent it so far. */
async function next(body, { mode, steps }) {
  const results = body.input.filter((i) => i.type === "function_call_output").map((i) => textOf(i.output));
  const n = results.length;
  if (steps) return steps[n] ? call(n, steps[n][0], steps[n][1], "mcp__files") : say("done");

  const prompt = textOf(body.input.filter((i) => i.type === "message" && i.role === "user").at(-1).content);
  const [, list, task] = /^Read (.+) in this folder first\.\n\n([\s\S]*)$/.exec(prompt) ?? [null, "", prompt];
  const files = list ? list.split(" and ") : [];
  if (n < files.length) return call(n, "exec_command", { cmd: `cat '${files[n]}'` });

  const tools = (body.tools ?? []).find((t) => t.name === "mcp__tools")?.tools ?? [];
  const inputs = files.map((name, i) => (name.endsWith(".pdf") ? { base64: Buffer.from(results[i], "latin1").toString("base64") } : { text: results[i] }));
  const answers = results.slice(files.length);
  let wants;
  const stop = new Error("one call at a time");
  try {
    const out = await act({ task, inputs, tools }, {
      mode,
      callTool: (name, args) => {
        if (answers.length) return answers.shift();
        wants = [name, args];
        throw stop;
      },
    });
    return say(out.answer);
  } catch (e) {
    if (e !== stop) throw e;
    return call(n, wants[0], wants[1], "mcp__tools");
  }
}

export async function scriptedModel(plan) {
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const d of req) raw += d;
    if (req.method !== "POST" || !req.url.endsWith("/responses")) return res.writeHead(404).end("{}");
    const body = JSON.parse(raw);
    plan.seen?.(body);
    const item = await next(body, plan);
    res.writeHead(200, { "content-type": "text/event-stream" });
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    send("response.created", { response: { id: "r1" } });
    send("response.output_item.done", { output_index: 0, item });
    send("response.completed", { response: { id: "r1", status: "completed", output: [item], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } });
    res.end();
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const url = `http://127.0.0.1:${server.address().port}/v1`;
  return { settings: ['model="scripted"', 'model_provider="scripted"', `model_providers.scripted={name="scripted", base_url="${url}", wire_api="responses"}`], close: () => server.close() };
}
