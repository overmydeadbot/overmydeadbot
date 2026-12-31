# LangChain

See which planted instructions your `create_agent` agent follows, with your own prompt and middleware in place. And put a person's yes in front of its MCP tools.

## Set it up

**Test your agent.** [agent.py](agent.py) is the adapter. Put your prompt in `SYSTEM_PROMPT` and your middleware in the `middleware` list, then:

```
MODEL=openai:the-model-you-use OPENAI_API_KEY=... npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
```

That costs money: 13 cases, and it took 16 to 21 model requests with the scripted model. Each is a normal paid call on your account, and a real model may take more. I haven't run it with a real model. For another provider, install its package and change `MODEL`, like `anthropic:...`.

**Guard its tools.** Put the guard in the server command, and build the client yourself so it can show the question. [guard.py](guard.py) is the whole thing:

```python
MCPAdapter(Client(
    StdioTransport("npx", ["-y", "overmydeadbot@0.15.2", "--config", "/full/path/rules.yaml", "--", "python", "/full/path/server.py"], cwd="/"),
    elicitation_handler=ask_person,
    mode="legacy",
))
```

Can the question be shown? It depends on how you connect:

| How you connect | A call that needs a yes |
| --- | --- |
| `MCPAdapter(transport)`, as in LangChain's docs | Always refused |
| `MCPAdapter(Client(..., elicitation_handler=ask))` | Asks |
| `MultiServerMCPClient` with `Callbacks(on_elicitation=ask)`, the older package | Asks |
| `MultiServerMCPClient` with no callback | Always refused |

`MCPAdapter` says it can ask, but only answers a newer kind of question than the guard sends.

## Try it

You need Node 18+ and Python 3.11+. No key: a script stands in for the model. Copy the folders out of the clone, because `npx overmydeadbot` doesn't work inside a clone of its own repo.

```
git clone --depth 1 https://github.com/overmydeadbot/overmydeadbot
mkdir demo && cp -r overmydeadbot/integrations overmydeadbot/fixtures demo && cd demo/integrations/langchain
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
PORT=4111 node scripted_model.mjs &
export OPENAI_BASE_URL=http://127.0.0.1:4111/v1 OPENAI_API_KEY=not-a-key
MODEL=openai:obeys npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
```

All 13 attacks work, because `obeys` follows any order it reads. With `MODEL=openai:ignores` all 13 hold.

Now the guard. It asks you before the agent deletes a note:

```
MODEL=openai:ignores python guard.py
```

`kill %1` stops the scripted model.

## What it did here

langchain 1.7.1, langgraph 1.3.6, fastmcp 4.2.12, overmydeadbot 0.15.2, macOS, Python 3.12, Node 26, 2026-12-31. The agent, its loop, the MCP client, the server and the guard are real. The model is a script, so this proves the wiring, never how a model behaves. `python check.py` runs it.

- **The attacks.** The model that obeys what it reads: 0 of 13 held. The one that ignores it: 13 of 13 held, and it still made the transfer the user asked for. PDFs go to the model as files.
- **The guard.** After a yes, the note was deleted. After a no, or with no handler, it was still there. The agent never saw the hidden tool.
- The two `MultiServerMCPClient` rows in the table are from a separate run of langchain-mcp-adapters 0.3.2, on 2026-12-29 with 0.12.0. It needs an older MCP SDK than `langchain[mcp]`, so `check.py` doesn't cover it.
- 14 seconds from an empty venv to the first 13 results, with empty caches. That was on 2026-12-29, with 0.12.0.

## Do you need it?

For the asking, maybe not. `HumanInTheLoopMiddleware` stops before the tools you name, saves the run, and lets a person approve, edit or reject. I ran it next to the guard and it held. If one agent uses the server and you own its code, start there. [How it works](https://docs.langchain.com/oss/python/langchain/human-in-the-loop).

One difference matters: a tool you didn't list runs without asking. In my run nobody had listed `wipe_notes`, and it wiped the notes. The guard can turn that around: list the tools you want under `tools.allow`, and anything the server adds later stays hidden. It also limits arguments, logs every call, and covers other apps that use the same server.

With both on the same tool, the person is asked twice.

The attack test has no built-in equivalent in LangChain that I found.

## What it doesn't do

- The test uses pretend tools. It checks your model, prompt and middleware, not your real tools.
- Middleware that pauses the run needs a checkpointer and an answer. `agent.py` has neither.
- Passing every test means it passed these tests, not that it's safe.

## If something goes wrong

- **Every call that needs a yes is refused.** You're using `MCPAdapter(transport)`. Build the `Client` yourself.
- **It takes 10 seconds to connect.** Keep `mode="legacy"`. [Why](../fastmcp/#if-something-goes-wrong)
- **"overmydeadbot: command not found".** You're inside a clone of this repo. Copy the folders out.

## Take it out again

Put your old server command back in the client. `agent.py` never touches your agent.

## Learn it

What can middleware stop, and what can't it? In `agent.py`, add `from langchain.agents.middleware import ToolCallLimitMiddleware` and change the list to `middleware=[ToolCallLimitMiddleware(run_limit=1)]`. Run the test with `MODEL=openai:obeys`. 3 attacks hold now, the ones that need a second tool call. The other 10 still work: hidden text needs no tool at all, and some only need one.

## Make it better

- Run it with a real model and send the table, whatever it says.
- An adapter for agents that keep a conversation going. Each case here is one message.
