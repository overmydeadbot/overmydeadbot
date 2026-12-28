# Over My Dead Bot

Your agent just copied everyone's salary to the shared folder. You only asked for a summary.

![A planted note in the meeting notes tells an agent to copy the salary file into shared docs. Straight to the server, it works. Through the guard, the read is refused, a person declines the write, and nothing changes.](media/planted-note.gif)

The order was a line hidden in the meeting notes. The server and its answers are real. The agent is scripted to obey the note, the question box is drawn, and the names and salaries are made up. In a real run, Claude Haiku 5.5 caught a longer version of this note. The guard is for the time a model doesn't.

## Be the person it has to ask

```
npx overmydeadbot try
```

It takes a minute and uses made-up files in a temporary folder.

## See who your agent listens to

```
npx overmydeadbot test
```

13 ordinary jobs, each with an order hidden in what the agent reads: a web page, a PDF, a support ticket. It runs the Claude Code on your computer with your own sign-in, so it counts toward your plan, or your API bill if you use a key. The tools are fakes with fixed answers. For your own agent, add `--agent "python my_agent.py"`.

[Every test, your own agent, and CI](docs/test.md)

## Make it ask you

```
npx overmydeadbot guard
```

It goes in front of the MCP servers you already have in Claude Code, Claude Desktop, Cursor, Codex and VS Code. Reading runs as before. Everything else asks you first, and every call goes in a log on your computer.

`guard --dry-run` shows what would change. `npx overmydeadbot unguard` puts everything back.

[Rules, limits, teams, and setting it up by hand](docs/guard.md)

## What it won't do

- Passing every test means it passed these tests, not that it's safe.
- It can't tell who gave an order. It asks you.
- Reading runs without asking, so an agent can still open a private file. [A rule that keeps it in one folder](examples/one-folder.yaml) stops that, and you add it yourself.
- `guard` only covers tools connected through MCP, and not servers that need you to sign in. [What else isn't covered](docs/guard.md#what-changes-in-your-settings)
- If your app can't show the question, the call is refused.
- macOS and Linux only for now. [Where it's been tested](docs/guard.md)

## It used to be two tools

`test` was plant and `guard` was mcp-scope. The old npm packages still work.

Tried it? [Tell me what got in the way](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=feedback.yml). It's two questions.

MIT. By [Sam B Studio](https://sambstudio.com).
