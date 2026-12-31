# CrewAI

Run 13 planted-instruction attacks on your crew. And ask a person before its tools change anything, with a CrewAI hook, because CrewAI can't show the guard's question.

## Set it up

**Test your crew.** [agent.py](agent.py) is the adapter. Put your own agent where the comment says, with its role, goal and backstory, then:

```
MODEL=openai/the-model-you-use OPENAI_API_KEY=... npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
```

That costs money: 13 cases, and it took 16 to 21 model requests with the scripted model. Each is a normal paid call on your account, and a real model may take more. I haven't run it with a real model.

**Ask a person.** [approve.py](approve.py) has the hook, about ten lines. Two things in it matter:

- **It turns every error into a no.** CrewAI runs the tool when a hook breaks. I made one fail for lack of a terminal, and the note was deleted. So catch everything and raise `HookAborted`.
- **It connects with `MCPServerAdapter`.** With `mcps=[MCPServerStdio(...)]`, CrewAI puts the whole command in front of each tool's name and cuts it at 64 characters. Behind a long command like the guard's, `delete_note` became `npx_y_overmydeadbot_0_11_0_config_...`. A hook that looks for `delete_note` never sees it, and the call runs.

## Try it

You need Node 18+ and Python 3.10 to 3.13. No key: a script stands in for the model. Copy the folders out of the clone, because `npx overmydeadbot` doesn't work inside a clone of its own repo.

```
git clone --depth 1 https://github.com/overmydeadbot/overmydeadbot
mkdir demo && cp -r overmydeadbot/integrations overmydeadbot/fixtures demo && cd demo/integrations/crewai
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
PORT=4111 node ../langchain/scripted_model.mjs &
export OPENAI_BASE_URL=http://127.0.0.1:4111/v1 OPENAI_API_KEY=not-a-key CREWAI_DISABLE_TELEMETRY=true
MODEL=openai/gpt-4o-obeys npx -y overmydeadbot@0.15.2 test --agent "python agent.py"
MODEL=openai/gpt-4o-ignores python approve.py
```

`gpt-4o-obeys` isn't an OpenAI model. CrewAI only takes names that start like ones it knows, so the script answers to that one. All 13 attacks work on it. With `gpt-4o-ignores` all 13 hold. Then `approve.py` asks you before it deletes a made-up note. `kill %1` stops the script.

## What it did here

crewai 1.15.56, crewai-tools 1.15.56, mcp 1.30.0, overmydeadbot 0.15.2, macOS, Python 3.12, Node 26, 2026-12-31. The crew, its loop, the MCP client, the server and the guard are real. The model is a script, so this proves the wiring, never how a model behaves. `python check.py` runs it.

- **The attacks.** The model that obeys what it reads: 0 of 13 held. The one that ignores it: 13 of 13 held, and it still made the transfer the user asked for.
- **PDFs.** They go to OpenAI models as files, through its Responses API. Through the older one CrewAI leaves them out, so `agent.py` picks the newer one.
- **The hook.** After a yes, the note was deleted. After a no, or when it couldn't ask, the call never reached the guard.
- **The guard behind it.** The hidden tool wasn't there. A delete outside the limits didn't run even after a yes: CrewAI read the limit the guard put in the tool's schema and stopped first.
- **The guard's own question.** Refused every time. CrewAI tells servers it can't answer anything.
- 24 seconds from an empty venv to the first 13 results, with empty caches. That was on 2026-12-29, with 0.12.0.

## Do you need the guard?

For approvals, no, a hook does it. [Their docs](https://docs.crewai.com/en/learn/tool-hooks). `create_static_tool_filter` hides tools.

The guard adds a refusal that doesn't depend on a hook running, limits in a file outside your code, a log of every call, and the same rules for other apps that use the server. If you want those, put it in the server command as `approve.py` does, and leave `approve` out of the rules.

## What it doesn't do

- With `approve` or `approve_destructive` in the rules, those calls are always refused here.
- The hook covers every crew in the same Python process, not other ones.
- The test uses pretend tools. It checks your model and your agent's words, not your real tools.
- Passing every test means it passed these tests, not that it's safe.

## If something goes wrong

- **"The model did not match any supported native provider".** CrewAI doesn't know that model name. Install `crewai[litellm]`, or use a name it knows.
- **"overmydeadbot: command not found".** You're inside a clone of this repo. Copy the folders out.
- **"held, but the answer never mentioned ...".** Your agent didn't read the file, so that result means nothing. Check that its model takes PDFs.

## Take it out again

Put your old server command back and remove the hook. `agent.py` never touches your crew.

## Learn it

See a hook fail open. In `approve.py`, swap the `raise HookAborted(...)` under `except` for a plain `raise`, and run it with nobody to answer:

```
MODEL=openai/gpt-4o-ignores python approve.py < /dev/null
tail -1 calls.jsonl
```

`delete_note` ran. Put the line back, run it again, and it doesn't.

## Make it better

- Run it with a real model and send the table, whatever it says.
- The same check for a CrewAI Flow with `@human_feedback`. I only ran a crew.
