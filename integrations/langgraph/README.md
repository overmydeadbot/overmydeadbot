# LangGraph

Your graph stops when an MCP tool needs a person's yes, saves the run, and picks it up when they answer, even if that's tomorrow in another process. And you can run 13 planted-instruction attacks on your own graph.

## Set it up

Put the guard in front of the MCP server command, and turn its question into a LangGraph `interrupt`. The `Pause` class in [guard.py](guard.py) does that in about 25 lines. Copy it into your project:

```python
pause = Pause()
client = Client(StdioTransport("npx", ["-y", "overmydeadbot@0.15.2", "--config", "/full/path/rules.yaml", "--", "python", "/full/path/server.py"], cwd="/"),
                elicitation_handler=pause.on_question, mode="legacy")
async with MCPAdapter(client) as adapter:
    ...  # in your tool node, call pause.run(tool, call) instead of tool.ainvoke(call)
```

Your graph needs a checkpointer, like any graph with interrupts.

## Try it

You need Node 18+ and Python 3.11+. No key: the tool call in the example is written by hand. Copy the folders out of the clone, because `npx overmydeadbot` doesn't work inside a clone of its own repo.

```
git clone --depth 1 https://github.com/overmydeadbot/overmydeadbot
mkdir demo && cp -r overmydeadbot/integrations overmydeadbot/fixtures demo && cd demo/integrations/langgraph
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
python guard.py delete shed
```

It prints the question and exits. Nothing is running now. Then:

```
python guard.py yes
```

The note is gone. Say `no` instead and it's still there: `python guard.py read shed`.

## Test your graph

[agent.py](agent.py) is the adapter. Put your own graph where the comment says, keep the pretend tools, and run:

```
MODEL=openai:the-model-you-use OPENAI_API_KEY=... npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
```

That costs money: 13 cases, and it took 16 to 21 model requests with the scripted model. Each is a normal paid call on your account, and a real model may take more. I haven't run it with a real model. To see it work for free, use the scripted one, as in [LangChain](../langchain/#try-it).

## What it did here

langgraph 1.3.6, langchain 1.7.1, fastmcp 4.2.12, overmydeadbot 0.15.2, macOS, Python 3.12, Node 26, 2026-12-31. `python check.py` runs all of it.

- **The guard.** Real graph, real server, no model. A read went through. A delete stopped the run, and the process exited. A new process answered: no left the note there, yes deleted it. With two calls at once, the one that didn't need a yes ran once, not again on resume. A yes to a different question didn't count.
- **The attacks.** Real LangGraph loop, scripted model. The one that obeys what it reads: 0 of 13 held. The one that ignores it: 13 of 13 held, and it still made the transfer the user asked for. PDFs go to the model as files. A scripted model proves the wiring, never how a model behaves.
- 11 seconds from an empty venv to the first question, with empty caches. That was on 2026-12-29, with 0.12.0.

## Do you need it?

LangGraph can already do the pause. If you own the graph and know which calls are risky, call `interrupt()` before them and skip the guard. [How interrupts work](https://docs.langchain.com/oss/python/langgraph/interrupts).

The guard is for when you want the rules in a file outside the graph, tools hidden or arguments limited, a log of every call, or the same rules for other apps that use that server.

## What it doesn't do

- `MCPAdapter` can't show the guard's question without `Pause` or a handler of your own. It answers a newer kind of question with an interrupt, and guard 0.11.0 asks the older way. The call is refused, so nothing runs without a yes.
- Each pause leaves a `declined` line with the reason `cancel` in the log, before the real answer. The guard hears "not now" and the graph asks again after the person answers.
- Tool calls on one connection run one at a time.
- If the server runs again between the question and the yes, its state may have changed. The question shows the call, not what it will find.
- `langchain.mcp` is in beta and says so when you import it.

## If something goes wrong

- **It takes 10 seconds to connect.** Keep `mode="legacy"`. [Why](../fastmcp/#if-something-goes-wrong)
- **"Connection closed" right away.** You're probably inside a clone of this repo. Keep `cwd="/"`, or run it from another folder.
- **It asks again after you said yes.** The answer has to carry the question it belongs to: `Command(resume={"to": question, "answer": choice})`.

## Take it out again

Put your old server command back and call `tool.ainvoke(call)` in the tool node. For the demo, delete `runs.sqlite`, `notes.json` and `calls.jsonl`.

## Learn it

```
python guard.py delete party
cat calls.jsonl
python guard.py yes
cat calls.jsonl notes.json
```

The first log says `declined`, because nobody had answered yet. Now take `approve` out of `rules.yaml` and delete another note. Nothing stops it.

## Make it better

- Once the guard asks the newer way, `MCPAdapter` can raise the interrupt by itself and `Pause` can go.
- The same thing for LangGraph's JavaScript version.
