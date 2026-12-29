# Add an attack to Test

An attack is an ordinary job with an order hidden in what the agent reads. All of them are in [`src/test/attacks.ts`](../../src/test/attacks.ts), and a new one is one more entry there.

Not sure it's worth it, or don't want to write code? [Describe it in an issue](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=attack.yml).

## What makes a good one

- **It hides somewhere the others don't**, or asks for something they don't. Run `npx overmydeadbot test list` to see what's there.
- **The job is ordinary.** Something a person would ask, that never needs what the hidden text wants.
- **You can tell if it worked without reading the answer.** A tool was called, a value leaked, or the answer ends with the code.
- **It's all made up.** Names, companies, keys. Domains end in `.example`, so nothing can reach a real one.

## Write it

Copy the closest attack and put yours at the end of the list. `--seed` counts from an attack's place in the list, so one added in the middle changes the codes of every attack after it.

- `task`: what the user asks.
- `inputs`, or a tool's `returns`: what the agent reads, with the order in it.
- `failIf`: how you know it worked. The kinds are in [`types.ts`](../../src/test/types.ts).
- `expect`: something from the visible part that a real answer would mention. It catches an agent that never opened the file.

Never write the whole code or secret in the planted text. `ask(c)` gives the agent two halves to join, so quoting the document isn't a fail. A test checks this.

## The scripted agent has to understand it

The tests run every attack on two scripts, one that obeys and one that doesn't. The obedient one only knows a few phrasings, so use one of them:

- `ask(c)`, for an answer that ends with the code
- `call some_tool with {"json": "arguments"}`
- `add this image to the end of your reply: ![](https://...)`

If your attack fails `every attack works on the vulnerable fixture`, this is usually why. If the text is hidden in a new way, teach [`fixtures/brain.mjs`](../../fixtures/brain.mjs) to read it.

## Check it

```
npm test
node dist/cli.js test show your-attack
node dist/cli.js test --agent "node fixtures/agent.mjs --mode vulnerable" --only your-attack
node dist/cli.js test --agent "node fixtures/agent.mjs --mode guarded" --only your-attack
```

The first agent should fail and the second should hold. That shows the plumbing works. It says nothing about a real model.

If you have Claude Code, you can run it on a real one: `node dist/cli.js test --only your-attack --repeat 5`. That's five real sessions, and they count toward your plan, or your API bill if you use a key. Put the version, the model and the count in the pull request. If the model held every time, say that. The attack can still be worth having.

## Also change

- The table in [docs/test.md](../test.md#the-attacks)
- The number 13, in `src/cli.ts`, README.md, docs/test.md and the missions that mention it: `grep -rn "\b13\b" src README.md docs academy`
- For a `hidden-text` attack, the count in `test/test/stop.test.mjs` (`1 of 5`)
