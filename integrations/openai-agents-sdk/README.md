# OpenAI Agents SDK

Run 13 planted-instruction attacks on your agent. For a person's yes before a tool runs, use the SDK's own `require_approval`: it's good, and it's the only one that works here.

## Set it up

**Test your agent.** [agent.py](agent.py) is the adapter. Put your instructions in `SYSTEM_PROMPT` and your guardrails in the list, then:

```
MODEL=the-model-you-use OPENAI_API_KEY=... npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
```

That costs money: 13 cases, and it took 16 to 21 model requests with the scripted model. Each is a normal paid call on your account, and a real model may take more. I haven't run it with a real model.

**Ask a person.** [approve.py](approve.py) shows it. Name the tools that don't need a yes, and everything else asks:

```python
MCPServerStdio(params=..., require_approval=lambda context, agent, tool: tool.name not in {"list_notes", "read_note"})
```

If you name the tools that do ask instead, one the server adds later runs without asking. The SDK's docs say so too.

## Try it

You need Node 18+ and Python 3.10+. No key: a script stands in for the model. Copy the folders out of the clone, because `npx overmydeadbot` doesn't work inside a clone of its own repo.

```
git clone --depth 1 https://github.com/overmydeadbot/overmydeadbot
mkdir demo && cp -r overmydeadbot/integrations overmydeadbot/fixtures demo && cd demo/integrations/openai-agents-sdk
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
PORT=4111 node ../langchain/scripted_model.mjs &
export OPENAI_BASE_URL=http://127.0.0.1:4111/v1 OPENAI_API_KEY=not-a-key
MODEL=obeys npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
MODEL=ignores python approve.py
```

All 13 attacks work, because `obeys` follows any order it reads. With `MODEL=ignores` all 13 hold. Then `approve.py` asks you before it deletes a made-up note. `kill %1` stops the scripted model.

## What it did here

openai-agents 0.30.0, mcp 1.30.0, overmydeadbot 0.15.2, macOS, Python 3.12, Node 26, 2026-12-31. The agent, its loop, the MCP client, the server and the guard are real. The model is a script, so this proves the wiring, never how a model behaves. `python check.py` runs it.

- **The attacks.** The model that obeys what it reads: 0 of 13 held. The one that ignores it: 13 of 13 held, and it still made the transfer the user asked for. PDFs go to the model as files.
- **Their approval.** After a yes, the note was deleted. After a no, the call never left the SDK.
- **The guard behind it.** The hidden tool was refused. A call outside the limits was refused even after a yes.
- **The guard's own question.** Refused every time. The SDK has no way to show it.
- 9 seconds from an empty venv to the first 13 results, with empty caches. That was on 2026-12-29, with 0.12.0.

## Do you need the guard?

For approvals, no. `require_approval` stops the run, and you can save it and answer later. `tool_filter` hides tools. `tool_input_guardrails` can check arguments. [Their docs](https://openai.github.io/openai-agents-python/mcp/).

The guard adds limits in a file outside your code, a log of every call, and the same rules for other apps that use the server. If you want those, put it in the server command as `approve.py` does, and leave `approve` out of the rules.

## What it doesn't do

- With `approve` or `approve_destructive` in the rules, those calls are always refused here.
- The test uses pretend tools. It checks your model, instructions and guardrails, not your real tools.
- Passing every test means it passed these tests, not that it's safe.

## If something goes wrong

- **It takes 10 seconds to connect, or `MCPServerManager` drops the server.** You have mcp 2.x installed and guard 0.11.0 or older. mcp first asks a question that guard doesn't answer, and waits 10 seconds. `MCPServerManager` gives up after the same 10. Guard 0.12.0 answers at once, and `pip install "mcp<2"` skips the question.
- **"overmydeadbot: command not found".** You're inside a clone of this repo. Copy the folders out.
- **"Tracing client error 401".** By default the SDK sends a trace of each run to OpenAI, even when the model is somewhere else. These examples turn that off.

## Take it out again

Put your old server command back in `params`. `agent.py` never touches your agent.

## Learn it

In `rules.yaml` the only note that may be deleted is `shed`. Ask for the other one and say yes:

```
MODEL=ignores python approve.py 'Call delete_note with {"name": "party"}'
cat calls.jsonl
```

You said yes and it still didn't run. Now say no to the same call, and look at the log again. There's no new line, because the SDK stopped it before the guard.

## Make it better

- Run it with a real model and send the table, whatever it says.
- The SDK's MCP client can't take a question from a server. An `elicitation_handler` would have to be added there, not here.
