# FastMCP

Your FastMCP client asks a person before a call you picked runs. And if you write a FastMCP server, you can see what your tools' marks do to the people who guard it.

## Set it up

Put the guard in front of the server command, and give the client an `elicitation_handler`. That's what shows the question. [client.py](client.py) is the whole thing:

```python
async def ask_person(message, response_type, params, context):
    choices = params.requested_schema["properties"]["answer"]["enum"]
    ...                                      # show message and choices, get a pick
    return {"answer": choices[picked]}       # the choice, not only an accept

Client(
    StdioTransport("npx", ["-y", "overmydeadbot@0.15.2", "--config", "/full/path/rules.yaml", "--", "python", "/full/path/server.py"], cwd="/"),
    elicitation_handler=ask_person,
    mode="legacy",
)
```

If your server needs a token, pass it with `env=`. FastMCP doesn't hand your whole environment to the command.

## Try it

You need Node 18+ and Python 3.11+. Copy this folder out of the clone first, because `npx overmydeadbot` doesn't work inside a clone of its own repo.

```
git clone --depth 1 https://github.com/overmydeadbot/overmydeadbot
cp -r overmydeadbot/integrations/fastmcp notes-demo && cd notes-demo
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
python client.py
```

It reads a note, gets refused when it calls a hidden tool, then asks you before it deletes a note. The notes are made up and live in memory.

## What it did here

FastMCP 4.2.12 (MCP SDK 2.4.1), overmydeadbot 0.15.2, macOS, Python 3.12, Node 26, 2026-12-31. Real client, real server. `python check.py` runs all of it.

| How the client answers | `delete_note` |
| --- | --- |
| The choice "Yes, run it" | Ran |
| The choice "No, over my dead bot" | Refused, note still there |
| `ElicitResult(action="cancel")` | Refused, note still there |
| `ElicitResult(action="accept")` with no choice | Refused, note still there |
| A plain string, `return "Yes, run it"` | Refused: FastMCP turns it into an error |
| No `elicitation_handler` | Refused, note still there |

Reads went through without a question. The hidden tool was refused and the notes stayed.

8 seconds from an empty venv to the first question, with empty caches. That was on 2026-12-29, with 0.12.0.

## If you write the server

The guard can go by the marks your server puts on its tools. The same five tools, with and without them:

| | Marked | No marks |
| --- | --- | --- |
| `--read-only` | The 2 reading tools show | Nothing shows |
| `approve_destructive: true` | The 2 deleting tools ask | All 5 ask, reads too |

Mark every tool:

```python
@mcp.tool(annotations={"readOnlyHint": True})                              # only reads
@mcp.tool(annotations={"readOnlyHint": False, "destructiveHint": False})   # adds, never replaces or deletes
@mcp.tool(annotations={"readOnlyHint": False, "destructiveHint": True})    # changes or deletes
```

Write `destructiveHint: False` on tools that only add. If you leave it out, MCP's default is that the tool is destructive, and the guard asks.

See what your own server looks like:

```
npx -y overmydeadbot@0.15.2 inspect --read-only -- python /full/path/your_server.py
```

If you write both the server and the client, you may not need the guard: `ctx.elicit()` inside the tool asks the person too. The guard is for servers you didn't write, or rules you want outside the code. FastMCP's `Approval` app is something else: the model decides to call it, so it doesn't hold a call back.

## What it doesn't do

- The marks are the server's word. A server that marks a deleting tool read-only gets it through.
- A yes proves the client answered, not that a person did. A handler that always returns yes approves everything.
- Only tools. Resources and prompts from your server don't pass through the guard.
- There's no attack test here. FastMCP serves tools and calls them; the agent that decides is yours. To test that, see [LangChain](../langchain/) or [the test's own docs](../../docs/test.md#connect-your-agent).

## If something goes wrong

- **It takes 10 seconds to connect.** FastMCP 4 first asks the server if it speaks the 2026 version of MCP. Guard 0.11.0 and older don't answer that, so the client waits 10 seconds and falls back. 0.12.0 answers at once: 0.5 seconds here. `mode="legacy"` skips the question.
- **"Connection closed" right away.** You're probably inside a clone of this repo. Run it from another folder, or keep `cwd="/"`.
- **You said yes and it was refused.** Return `{"answer": "Yes, run it"}`, the exact choice from the question.

## Take it out again

Put your old server command back in the client. Nothing else was changed.

## Learn it

Run `python client.py` and pick 1, then run it again and pick 2. Now open `rules.yaml`, delete the `approve` line, add `approve_destructive: true`, and run it again. It still asks, because `server.py` marks `delete_note`. Add `"--unmarked"` to `SERVER` in `client.py`. Now even `read_note` asks. Then look at `calls.jsonl`.

## Make it better

- FastMCP can also put a server behind a proxy server of its own. I haven't checked that the question makes it through that.
- A check that fails a server's CI when a tool has no marks. `inspect` already reads them.
