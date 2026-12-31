<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# Career-Ops: show a chat app your counts and not the employers

There's a plugin that connects a chat app to your Career-Ops tracker. It only reads, but it still hands over every employer, every role and where your CV files are, and a chat app usually sends what it reads to a model somewhere else.

If all you want is to ask how the search is going, the app only needs the counts. These two lines of rules hide the rest.

**Who it's for.** You track your job search in [Career-Ops](https://github.com/career-ops-hq/career-ops) and use its [workspace-mcp plugin](https://github.com/theridgerugby/career-ops-plugin-workspace-mcp), or want to.

**You need** macOS or Linux, Node 22.19+, a Career-Ops folder, career-ops-plugin-workspace-mcp 0.1.2.

Career-Ops is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/career-ops/), and it says the same.

## Set it up

1. Save these rules as `overmydeadbot.yaml`, somewhere that stays put. The file: [overmydeadbot.yaml](overmydeadbot.yaml)

2. In your app's MCP settings, start the plugin through the guard, in place of the plugin's own entry. Change the four paths to yours.

   ```json
   {
     "mcpServers": {
       "career-ops-workspace": {
         "command": "npx",
         "args": ["-y", "overmydeadbot@0.15.2", "--config", "/full/path/overmydeadbot.yaml", "--",
           "node", "/full/path/career-ops-plugin-workspace-mcp/bin/server.mjs",
           "--code-root", "/full/path/career-ops", "--data-root", "/full/path/my-data"]
       }
     }
   }
   ```

3. Restart the app and ask how many applications you have in each state. Then ask which companies they're at. It shouldn't be able to tell you.

## What happened when I ran it

career-ops-plugin-workspace-mcp 0.1.2, overmydeadbot 0.15.2. macOS, Node 26. 2026-12-31.

| | |
| --- | --- |
| `list_jobs`, straight on the plugin | It gave the employer and the role |
| `workspace_summary`, through the guard | The same counts as without it, and no role, note or path |
| The other three tools, called by name | All refused |
| A row with an employer's name typed into its status | The name came through. See the limits |

The plugin, Career-Ops's own readers and the guard were real. The tracker was made up, and a script was the chat app.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
CAREER_OPS=/path/to/career-ops PLUGIN=/path/to/career-ops-plugin-workspace-mcp node integrations/career-ops/check.mjs
```

## Versions

I ran this on plugin 0.1.2, with Career-Ops from its main branch on 2026-12-31. The rules name the one tool that's allowed, so a tool that a later version adds stays hidden.

## What it doesn't do

- Status labels come through as you wrote them. A row marked "Waiting on Acme" puts Acme in the answer.
- The answer has a little more than counts: the time, a fingerprint of the tracker and inbox, and record IDs when two records match.
- It covers this one connection. An agent that can read files on the same computer can still open the tracker.
- Your chat app may send the counts to the company behind its model.
- I ran it with a script as the app, and a tracker with three made-up rows.

## What it already does

The plugin only reads, so it can't change your tracker. It has no setting for counts only. One is [asked for](https://github.com/career-ops-hq/career-ops/issues/10504), and if it ships, use that.

## If something goes wrong

- **The app shows no tools.** One of the four paths is probably wrong. Run the part after the `--` by itself in a terminal, and the plugin says what it couldn't find.
- **An employer's name still shows up.** It's in a status label. Use one of the usual states and put the name in the notes, which the plugin never sends.
- **The server doesn't start.** Some apps don't find `npx` or `node` by name. Run `which npx` and `which node`, and put those full paths in the settings.

## Take it out again

Put the plugin's own entry back, the one that starts with `node`, and restart the app. Nothing in your tracker was changed.

## Try it as a game first

[Will it fit through the gate?](https://overmydeadbot.com/play/need-to-know/): A customer asks two questions, and you cross out what the AI shouldn't see before it writes back. It's this page as a game, with a garden gate.

## More

- I sent the project the same setup for its plugin guide on 2026-12-30. https://github.com/career-ops-hq/career-ops/pull/10598
- [The request this answers](https://github.com/career-ops-hq/career-ops/issues/10504)
- [Everything the rules file can do](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/guard.md)
