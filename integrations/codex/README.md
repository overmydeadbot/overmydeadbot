# Codex

Codex asks you before it uses the MCP tools you choose, in full access mode too, and you can run the attacks on it.

## Set it up

```
npx -y overmydeadbot@0.15.2 guard --app codex --dry-run
npx -y overmydeadbot@0.15.2 guard --app codex
```

The first line shows what would change in `~/.codex/config.toml`. The second does it. Comments and other settings stay. Restart Codex after.

For one-shot runs with `codex exec`, add these to each guarded server, or the first turn goes out without its tools (why is [below](#if-something-goes-wrong)):

```toml
required = true
startup_timeout_sec = 30
```

To run the attacks on your Codex, save [agent.mjs](agent.mjs) and run this next to it. It's 13 real sessions on your own sign-in:

```
npx -y overmydeadbot@0.15.2 test --agent "node agent.mjs"
```

`CODEX_MODEL` picks a model. The top of the file lists the rest.

## Try it

No sign-in and no cost: the real Codex, with a script in place of the model. From a clone of this repo:

```
npm install
npm install --prefix /tmp/codex @openai/codex@0.180.0
CODEX_BIN=/tmp/codex/node_modules/.bin/codex node integrations/codex/check.mjs
```

It uses a temporary home folder and doesn't read your Codex settings.

## What it did here

2026-12-31, on a Mac, with Codex 0.180.0 in one-shot mode and overmydeadbot 0.15.2. The model was a script that calls `read_file`, then `write_file`. That shows the wiring works, and nothing about how a real model behaves.

| | Read | Write |
| --- | --- | --- |
| Codex's own prompt set on `write_file` | Worked | Refused |
| The same, in full access mode | Worked | **Happened** |
| The guard | Worked | Refused, never reached the server |
| The guard, in full access mode | Worked | Refused, never reached the server |

Full access mode is `--dangerously-bypass-approvals-and-sandbox`.

- The attacks, through `agent.mjs`: a script that follows any order failed all 13. One that follows only the task held all 13.
- `guard`, then `unguard`, in a temporary home folder: `config.toml` came back byte for byte.

**Not run:** Codex with a real model, because I had no sign-in for it here. Codex in the terminal and its VS Code extension were tested by hand earlier, when this was called mcp-scope: [versions](../../docs/guard.md).

## What Codex already does

[Its settings](https://learn.chatgpt.com/docs/config-file/config-reference) can hide a server's tools (`enabled_tools`, `disabled_tools`) and set when each one asks (`default_tools_approval_mode`, `tools.<tool>.approval_mode`). If that's all you need, and you don't use full access mode, use those.

The guard adds limits on arguments, arguments the agent never sees, a log, the same rules in other apps, and a no that holds in full access mode.

## What it doesn't do

- It only covers MCP tools. Codex's own shell goes around it. Codex's sandbox is what limits that.
- `guard` doesn't cover servers at an address in Codex yet, only ones that run on your computer.
- You may be asked twice: by Codex, then by the guard.
- In `agent.mjs`, Codex keeps its shell in the read-only sandbox, so it can read other files on your computer. `config.toml` isn't loaded, but an `AGENTS.md` in your Codex folder is.
- Passing every test means it passed these tests, not that it's safe.

## If something goes wrong

- **`codex exec` acts as if it has no tools.** It didn't wait for the server. The two settings above make it wait. Guard 0.11.0 and older also took 10 seconds to start in Codex, so update those.
- **"interactive approval is unavailable in exec mode".** That's Codex's own prompt, not the guard. For a guarded server, `default_tools_approval_mode = "approve"` leaves the asking to the guard.
- **Every PDF test says "held, but the answer never mentioned".** Codex couldn't open the PDF, so it didn't pass anything. Add `--skip pdf`.

## Take it out again

```
npx -y overmydeadbot@0.15.2 unguard --app codex
```

## Learn it

Open [check.mjs](check.mjs) and find `steps`, the calls the scripted model makes. Add a third, `["delete_file", { path: "notes.txt" }]`, and run the check again. Each of the four rows ends with what reached the server. In which ones did the delete get there, and why? Then take `delete_file` out of `approve` in the rules a few lines down, and look again.

## Make it better

- Run `agent.mjs` with a real model and send the numbers, with the version and model.
- `guard` could cover Codex servers at an address (`url` in `config.toml`).
