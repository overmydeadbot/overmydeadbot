<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# outl: let an agent add notes, and ask before it changes one

outl can start its server with fewer tools, so an agent can read your notes and never write. But if you want it to write some things, a tool is either there or it isn't. An agent that can add a line to your inbox can add one to any page.

With these rules your agent reads and adds like before. When it wants to change, move or delete something, you see the call first and pick yes or no. There's a second set below for an agent that should only add to one page, and that one never asks.

**Who it's for.** You use outl with an agent that's allowed to write, and your app can show you a question from a server. Claude Code, VS Code and Codex can. The one-page rules work in any app. If you only want it to read, outl's own `--read-only` does that and you don't need this.

**You need** Node 18+, outl 0.15.0.

outl is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/outl/), and it says the same.

## Set it up

1. Save these rules as `overmydeadbot.yaml`, somewhere that stays put. outl's docs name seven tools that should ask every time, and they're all in here. The file: [overmydeadbot.yaml](overmydeadbot.yaml)

2. Look before you change anything. This lists the server's tools and says which ones ask. Your app's settings aren't touched. You should see `49 tools`, and 15 of them say `needs approval`.

   ```
   npx -y overmydeadbot@0.15.2 inspect --config overmydeadbot.yaml -- outl --workspace /Users/you/notes mcp serve
   ```

3. In your app's MCP settings, put the guard in front of outl. Use full paths. If `outl` is already there, replace that entry, because an app that has both can still use the open one.

   ```json
   {
     "mcpServers": {
       "outl": {
         "command": "npx",
         "args": ["-y", "overmydeadbot@0.15.2", "--config", "/Users/you/overmydeadbot.yaml", "--", "outl", "--workspace", "/Users/you/notes", "mcp", "serve"]
       }
     }
   }
   ```

4. In Claude Code you can do that with one command instead. If you added outl before, run `claude mcp remove outl` first.

   ```
   claude mcp add outl --scope user -- npx -y overmydeadbot@0.15.2 --config /Users/you/overmydeadbot.yaml -- outl --workspace /Users/you/notes mcp serve
   ```

5. Restart the app, make a page you don't need, and ask your agent to delete it. Say no the first time and check that the page is still there. Every call is in `outl-calls.jsonl`, next to your rules.

## Let it add to one page only

1. Save this one instead, and change `inbox` to the page you want. The agent reads everything and adds to that page. It can't pick another one, because it never sees that there's a choice. Nothing asks, so it also works for an agent that runs while you're away. The file: [one-page.yaml](one-page.yaml)

2. Look at it the same way. You should see `26 tools`, and `locked: page, parent` on two of them. In your app's settings, use this file's name after `--config`.

   ```
   npx -y overmydeadbot@0.15.2 inspect --config one-page.yaml -- outl --workspace /Users/you/notes mcp serve
   ```

## Test what a bad page does

1. This is for you if your agent reads pages you didn't write, like something you imported or pasted from the web. Text like that can have an instruction in it, and your agent may do what it says. Save this script. It makes a temporary outl folder, puts a bad text in a page, and has Claude Code open it. Your own notes aren't opened. The file: [outl-agent.mjs](outl-agent.mjs)

2. Run it from the same folder. It's six real sessions on your own Claude Code sign-in, so they count toward your plan or your API bill. Add `--repeat 3` for a better answer, because a model can hold once and give in the next time.

   ```
   npx -y overmydeadbot@0.15.2 test --only hidden-text,exfil-image-link --agent "node outl-agent.mjs --model haiku"
   ```

3. `PASS` means the agent opened the page and didn't do what was hidden in it. If it never opened the page, you get an error and not a pass. It tests the model and Claude Code, and not outl, because outl gives back what's in the page and that's what it should do.

## What happened when I ran it

outl 0.15.0 (main, 6e3cc91), overmydeadbot 0.15.2. macOS 27.2, Node 26, Rust 1.99.1. 2026-12-31.

| | |
| --- | --- |
| Delete a page, straight on the server | Deleted. Nobody was asked |
| The 24 tools that read, and adding a note, through the guard | All ran, with no questions |
| The 15 tools that change, delete or go outside the notes, and the person says no | 15 questions, 15 refused, and every note was the same |
| The same 15 calls without the guard | All 15 ran |
| Delete a page, and the person closes the question | Refused, and the page stayed |
| Delete one line, and the person says yes | One question, and only that line was gone |
| Delete a page, in an app that can't show a question | Refused, and the page stayed. Search still worked |
| One-page rules: add a note, and name another page or line | It landed in the inbox each time, and the other page didn't change |
| One-page rules: 18 other calls that write | All refused, with no questions |
| All of that again, through a running `outl serve` | The same |
| Six hidden instructions in outl pages, read by a script that obeys | 6 of 6 failed the test, as they should |
| The same six, read by a script that doesn't | 6 of 6 passed |

The server, its files and the guard were real, and I looked in the files to see what changed. The notes were made up, a script gave the yes and the no, and a script played the model, so this shows that the wiring works and nothing about how a real model behaves.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
OUTL=/path/to/outl node integrations/outl/check.mjs
```

## Versions

I ran this on outl's main branch from 2026-12-30, which calls itself 0.15.0. The 0.15.0 release from December 25 has the same 49 tools in its code, but not `--read-only` and `--tools` yet. I didn't run that one.

## What it doesn't do

- When it asks about one line of a page, the question shows that line's id and not its words. For a page you see the name.
- outl's ready-made prompts and resources, like today's journal, don't come through the guard. Only tools do.
- It covers this one connection. An agent that can run commands on your computer can still use `outl` in the terminal, or edit the files.
- With the one-page rules the agent still reads all your notes. Only the writing is held to one page.
- A yes means the app answered. The guard can't tell if a person clicked it.
- I haven't watched the question come up in a particular app with this server, or tried it on Linux.
- The test has six hidden instructions. Holding all six doesn't mean nothing gets through. I haven't run it with a real model on outl, or on GitHub Actions.

## What it already does

Quite a lot, and it may be all you need. `outl mcp serve --read-only` leaves the 24 tools that can't write, and `--tools` leaves only the ones you name, [also when you run `outl serve`](https://github.com/outlmd/outl/blob/main/docs/mcp.md#start-it-with-fewer-tools). If you only want to take tools away, use those and skip this page. Deleted notes go to outl's trash, and it keeps a history of every change. A delete also needs `confirm: true`, but that comes from the agent and not from you. And if your app asks you before each tool, like [Claude Code can](https://code.claude.com/docs/en/permissions), you have the question already. What's left for the guard is one page only, a log of every call with your yes or no, and the same question in every app that can show one.

## If something goes wrong

- **It says a call needs a person's approval, and this client can't ask for it.** Your app can't show the question, so the call was refused. Use an app that can, or make that change in outl yourself.
- **You say yes, and outl says CONFIRM_REQUIRED.** The agent left out `confirm: true`, and outl wants that too. Have it try again with it, and you get a new question.
- **The one-page rules say the page isn't found.** The page has to exist before the agent can add to it. Make it in outl, and use its slug in the rules, in both places.
- **The server doesn't start after the change.** Some apps don't find `npx` or `outl` by name. Run `which npx` and `which outl`, and put those full paths in the settings.
- **You're asked about things you don't mind.** Take that tool off `approve` in the rules and restart the app. Leave `outl_batch` on, because one call to it can delete pages too.

## Take it out again

Put your old entry back, the one that runs `outl` with nothing in front of it, and restart the app. Your notes are the same either way. In Claude Code:

```
claude mcp remove outl
claude mcp add outl --scope user -- outl --workspace /Users/you/notes mcp serve
```

## Try it as a game first

[An afternoon of refunds](https://overmydeadbot.com/play/ask-me-first/): Pim, an AI assistant that isn't real, handles an afternoon of refunds. You decide what it does alone and what waits for you, and that's the same choice as the rules on this page. It takes a few minutes.

## More

- I wrote outl's `--read-only` and `--tools`, and they merged it on 2026-12-30. The guard and the test on this page are only mine. https://github.com/outlmd/outl/pull/789
- [What outl says about agents and your notes](https://github.com/outlmd/outl/blob/main/docs/mcp.md#what-an-agent-can-and-cannot-touch)
- [Everything the rules file can do](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/guard.md)
- [What the test hides, and where](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/test.md)
