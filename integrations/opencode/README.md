<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# OpenCode: limit what an MCP tool can be sent

OpenCode runs every MCP tool without asking you, unless you tell it to ask. [Its own permissions](https://opencode.ai/docs/permissions) do that in one line, and if a question before each write is all you want, use those. You don't need the guard for it.

But those rules only see the tool's name. You can allow `write_file` or stop it, and you can't say only in this folder, or only to this address. And once you pick Always allow, or start OpenCode with `--auto`, nobody looks at the next call at all.

The guard goes in front of the server and checks the values. With the rules below, a write outside `drafts` is refused, even when OpenCode has already said yes.

**Who it's for.** You use OpenCode with an MCP server that can change or send something, and there are calls it should never make, whoever approves them.

**You need** Node 18+, OpenCode 2, an MCP server that OpenCode starts on your computer.

OpenCode is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/opencode/), and it says the same.

## Set it up

1. Save these rules as `~/.config/opencode/overmydeadbot.yaml`. Change the tool names and the limit to yours. A limit can also be a list of allowed values, a range or a folder, and [the guard's docs](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/guard.md) have all of them. The file: [overmydeadbot.yaml](overmydeadbot.yaml)

2. Look at the result before you use it, with your own server's command at the end. It lists the tools the agent will see, and it tells you if a name is wrong.

   ```
   npx -y overmydeadbot@0.15.2 inspect --config ~/.config/opencode/overmydeadbot.yaml -- your-server its-arguments
   ```

3. Put this in `~/.config/opencode/opencode.jsonc`, or add the parts to the one you have. Use the full path to your rules and your own server's command. `files_write_file` is the server's name and then the tool's, so that one changes too. The file: [opencode.jsonc](opencode.jsonc)

4. Restart OpenCode. The bottom of the first screen says how many MCP servers it has, and `/mcps` shows each one.

## If you want the guard to ask

1. I'd let OpenCode do the asking. The guard has its own question though, and you may want it if you use the same rules file in other apps. In the terminal it shows the whole call, and No is picked first. It's one more line in the rules:

   ```yaml
   approve: [write_file]
   ```

2. If you do that, keep all the permissions from the file above. OpenCode lets its agent answer a server's question from a script. I ran it on the default settings, and the agent asked for the write and said yes to itself. The `opencode_api` line stops that. The `shell` and `webfetch` lines stop two other ways to do the same thing.

3. And don't use the guard's question together with `--auto`. That says yes to commands, and a command can answer the question for you.

## What happened when I ran it

@opencode/cli 2.7.0, overmydeadbot 0.15.2. macOS, Node 26. 2026-12-31.

| | |
| --- | --- |
| A write with no rules at all | It ran. Nobody was asked |
| OpenCode's own `ask` on the write, with nobody there | Refused. Reading still worked |
| The same with `--auto` | It ran |
| The files on this page, with `--auto`: a write in `drafts` | It ran, once |
| A write anywhere else, and one to `drafts/../plan.txt` | Both refused, and neither reached the server |
| In the terminal, Allow once on a write outside `drafts` | The guard still refused it |
| The guard's own question in the terminal: No, Escape and Yes | No and Escape didn't run. Yes ran once |
| The guard's question in `opencode run --auto`, with nobody there | It didn't run |
| The agent answers the guard's question itself, on default settings | It worked, and the write ran |
| The same with the settings on this page | Blocked, and the question waited for a person |
| The agent takes the guard out of `opencode.jsonc`, on default settings | It worked, and the write ran |
| The same with the settings on this page | The edit was refused |

OpenCode and the guard were real. A script played the model and asked for fixed calls, the file server was made up, and a script pressed the keys in the terminal. So this shows that the wiring works, and nothing about how a real model behaves or how likely it is to try any of this. I tried the `shell` and `webfetch` ways to answer the question, the long call and version 1 by hand, so they aren't in the check below.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
OPENCODE_BIN=/path/to/opencode node integrations/opencode/check.mjs
```

## Versions

I ran this on OpenCode 2.7.0, from the `@opencode/cli` package. The older package, `opencode-ai`, is still version 1. I tried 1.19.6 in one-shot mode: the guard works there, but it can't show the guard's question, so a tool under `approve` is always refused. Version 1 also writes its settings differently, so don't copy the `opencode.jsonc` on this page into it.

## What it doesn't do

- It only covers the server you put it in front of. OpenCode's own shell, file editing and web requests don't go through it. OpenCode [says its permissions aren't a sandbox](https://github.com/anomalyco/opencode/blob/dev/SECURITY.md) either.
- With OpenCode's default settings the agent can edit `opencode.jsonc` and take the guard out, and that works at once, with no restart. The `edit` and `shell` lines on this page make it ask you first. `--auto` says yes to those too, so if you use it, change both to `deny`.
- I found four ways for the agent to get past the guard or answer its question, and the settings here stop those four. There can be others.
- A long call can push the guard's question so far down that you can't see the choices, and that screen doesn't scroll. No is picked first, so Enter is a no, and so is Escape.
- If a server asks its own question with nothing to fill in, OpenCode [says yes by itself](https://github.com/anomalyco/opencode/issues/63463) and you never see it. The guard passes that on. Put that tool on `ask` in OpenCode.
- I ran the terminal app and `opencode run`. I didn't run the desktop app, the web app or an editor connected to OpenCode.

## What it already does

A lot. [Its permissions](https://opencode.ai/docs/permissions) can allow, ask or refuse, for each tool and each agent, and a tool you deny is off with `--auto` too. Its question before a tool is also harder to get around than the guard's: a script the agent writes can't answer it, though a command it runs still can. What they don't do for a server's tool is look at the values in the call. I tried a rule that allowed `drafts/*` for the write tool, and it never matched.

## If something goes wrong

- **The agent says there's no such tool.** The first time, OpenCode waits two seconds for a server to start and then goes on without it. `npx` can take longer than that. Send your message again. Keep `--prefer-offline` in the command, because without it `npx` asks the network every time.
- **It says path must match, and then a pattern.** That's your limit. The agent gets the same sentence, so it can try again inside it. If the call was fine, change the pattern in the rules and restart.
- **`opencode run` doesn't finish.** The guard's question is open and nobody can see it. That happens when OpenCode's background service is running. After five minutes it counts as a no. With `--standalone` it's a no right away.
- **The server doesn't start after the change.** Check that the path to the rules is the full one, without `~`. If it is, run `which npx` and put that full path in `command`.

## Take it out again

In `command`, delete everything up to and including the `--`, so only your own server is left, and restart OpenCode. You can keep the `permissions`. They work without the guard.

## Try it as a game first

[The Monday report](https://overmydeadbot.com/play/least-privilege/): You decide what Pim, an AI assistant that isn't real, may open to write one report. If you give it too much, it gets helpful. It takes a few minutes, and it's the same choice as the rules on this page.

## More

- [OpenCode's permissions](https://opencode.ai/docs/permissions)
- [MCP servers in OpenCode](https://opencode.ai/docs/mcp-servers)
- [Everything the rules file can do](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/guard.md)
