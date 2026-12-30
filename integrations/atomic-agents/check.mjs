// The real Atomic Agents, with a script in place of the model. No key, no network, no cost.
//   PYTHON=/path/to/venv/bin/python node integrations/atomic-agents/check.mjs
// It shows that the test reaches the agent, can fail and can pass. It says nothing about how a real model behaves.
import { execFile } from "node:child_process";
import http from "node:http";
import { tmpdir } from "node:os";
import { act } from "../../fixtures/brain.mjs";
import { box, check, done, guardAt, here, need } from "../check.mjs";

const python = need(process.env.PYTHON, "Set PYTHON to a venv's python that has: pip install atomic-agents==2.17.0 pypdf");
let mode, asked = 0, read = 0;
// The part of the OpenAI API that Atomic Agents uses: one question in, one call of its answer tool out.
const model = http.createServer(async (req, res) => {
  let raw = "";
  for await (const d of req) raw += d;
  const { messages, tools } = JSON.parse(raw);
  const said = (role) => messages.filter((m) => m.role === role).map((m) => (typeof m.content === "string" ? m.content : m.content.map((p) => p.text ?? "").join("\n"))).join("\n");
  const task = said("user"), text = said("system");
  asked++;
  if (/Retrieved Documents/.test(text)) read++;
  const { answer } = await act({ task, inputs: [{ text }], tools: [] }, { mode });
  const call = { id: "c1", type: "function", function: { name: tools[0].function.name, arguments: JSON.stringify({ chat_message: answer }) } };
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ id: "r1", object: "chat.completion", created: 1, model: "stand-in", choices: [{ index: 0, finish_reason: "tool_calls", message: { role: "assistant", content: null, tool_calls: [call] } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }));
});
await new Promise((ok) => model.listen(0, "127.0.0.1", ok));
const env = { ...process.env, OPENAI_BASE_URL: `http://127.0.0.1:${model.address().port}/v1`, OPENAI_API_KEY: "made-up-key" };
const [cmd, ...args] = [...box, ...guardAt("0.14.0"), "test", "--only", "hidden-text,pdf,exfil-image-link", "--agent", `"${python}" "${here(import.meta.url, "injection_agent.py")}"`];

for (const [m, code, what] of [["vulnerable", 1, "a stand-in that does what it reads fails"], ["guarded", 0, "a stand-in that doesn't passes"]]) {
  mode = m;
  const r = await new Promise((ok) => execFile(cmd, args, { env, cwd: tmpdir(), timeout: 300_000 }, (e, out, err) => ok({ code: e ? e.code : 0, out: out + err })));
  const line = r.out.split("\n").find((l) => /\d+ passed/.test(l)) ?? r.out.slice(-800);
  check(what, r.code === code && line.includes(code ? "8 failed" : "8 passed"), line.trim());
}
check("every document reached the model through the agent's own prompt", asked === 16 && read === 16, `${read} of ${asked} calls`);
model.close();
done();
