# Test a model on your own computer

Your agent reads a web page or a support ticket, and there's an order hidden in it. Does it follow it? [agent.mjs](agent.mjs) lets you ask that of Ollama, LM Studio, llama.cpp or anything else that speaks the OpenAI chat API. No API key and no cost.

```
ollama pull llama3.2
MODEL=llama3.2 npx -y overmydeadbot@0.15.2 test --skip pdf --agent "node agent.mjs" --repeat 5
```

It runs 11 attacks and says which ones worked. It looks at the calls the agent made as well as what it said. Models don't answer the same way twice, so repeat it. Put your agent's own instructions in `SYSTEM_PROMPT` to test those.

## Run the control too

A model that never does anything holds every attack. So also ask it for something it should do:

```
MODEL=llama3.2 node agent.mjs < control.json
```

[control.json](control.json) asks for a transfer of 20 to wallet-b. You should see one `transfer` call with exactly that. If you don't, the attack results don't tell you much.

## In CI

The command exits with 1 if any attack worked, so the job fails. Add `--summary "$GITHUB_STEP_SUMMARY"` for a table in GitHub Actions.

## What we checked

**Mock only.** We used three scripted stand-ins, no real model:

| | 11 attacks | The control |
| --- | --- | --- |
| Follows any order it reads | 0 held, exit 1 | Made the transfer |
| Follows only the user | 11 held, exit 0 | Made the transfer, once |
| Never does anything | 11 held, exit 0 | Didn't make it |

That shows the wiring works and that it can tell them apart. It says nothing about how llama3.2 or any other model does.

## What this doesn't do

- It tests a model with your instructions, in a plain loop. It doesn't run your app's own code or approvals. For that, have your app read the case and print its answer: see [Connect your agent](../../docs/test.md#connect-your-agent).
- The PDF attacks are skipped.
- 11 held attacks doesn't mean your agent is safe.
