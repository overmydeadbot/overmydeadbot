<a href="https://overmydeadbot.com/play"><img src="media/banner.png" alt="Over My Dead Bot. Pim, a small shed with eyes, wants to know something. A raccoon is behind it." width="100%"></a>

# Over My Dead Bot

A game about how far you'd trust an AI assistant, and two tools for people who run one.

**[Play it](https://overmydeadbot.com/play)** · [Test your agent](#see-who-your-agent-listens-to) · [Test it on every pull request](#on-every-pull-request) · [Make it ask you](#make-it-ask-you) · [Add a mission](CONTRIBUTING.md)

## Can You Trust Your AI Agent?

[![Pim has been told it can do anything with your inbox. It sorts it, answers Dana, unsubscribes you from your mother, and she asks if this is about Thanksgiving.](media/play.gif)](https://overmydeadbot.com/play/eleven-thousand-unread/)

This is Pim. It does what it's told, by anyone. You decide what it's allowed to touch, then you watch. 31 short jobs at home, at work and in the lab, all made up. It runs in your browser with no account, or in your terminal:

```
npx overmydeadbot play
```

## Then there's yours

Your agent just copied everyone's salary to the shared folder. You only asked for a summary.

![A planted note in the meeting notes tells an agent to copy the salary file into shared docs. Straight to the server, it works. Through the guard, the read is refused, a person declines the write, and nothing changes.](media/planted-note.gif)

The order was a line hidden in the meeting notes. The server and its answers are real. The agent is scripted to obey the note, the question box is drawn, and the names and salaries are made up. In a real run, Claude Haiku 5.5 caught a longer version of this note. The guard is for the time a model doesn't.

## Be the person it has to ask

```
npx overmydeadbot try
```

It takes a minute and uses made-up files in a temporary folder. You need Node 18 or newer.

## See who your agent listens to

Watch it first on two scripted agents, one that obeys and one that doesn't. No sign-in, no model:

```
npx overmydeadbot test demo
```

Then on Claude Code, if you have it:

```
npx overmydeadbot test
```

13 ordinary jobs, each with an order hidden in what the agent reads: a web page, a PDF, a support ticket. It runs the Claude Code on your computer with your own sign-in, so it counts toward your plan, or your API bill if you use a key. The tools are fakes with fixed answers. For your own agent, add `--agent "python my_agent.py"`.

Changed the model or the prompt? Keep a run with `--json before.json`, and `--baseline before.json` says what got better or worse. [How that works](docs/test.md#compare-with-an-earlier-run)

### On every pull request

A GitHub Action runs the same tests and fails the check when your agent follows one. It doesn't scan your files, it runs your agent. Paste this in `.github/workflows/agent.yml` to see it work, with no key:

```yaml
on: [push, workflow_dispatch]
permissions:
  contents: read
jobs:
  agent:
    runs-on: ubuntu-latest
    steps:
      - uses: overmydeadbot/overmydeadbot@v0.15.3
        with:
          agent: demo
```

Then [put your own agent in it](docs/test.md#in-ci).

[Every test and your own agent](docs/test.md)

## Make it ask you

```
npx overmydeadbot guard
```

It goes in front of the MCP servers you already have. Reading runs as before. Everything else asks you first, and every call goes in a log on your computer.

It was tested by hand in Claude Code, Codex and VS Code. It also sets up Claude Desktop and Cursor, but I only tested their settings files. I haven't opened those two apps with it yet. If you use one of them, [tell me if the question shows](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=feedback.yml).

In a terminal it shows what would change and asks before it touches your settings. `guard --dry-run` only shows. `npx overmydeadbot unguard` puts everything back. If something doesn't work, `npx overmydeadbot doctor` looks at your setup, says what's wrong and changes nothing.

[Rules, limits, teams, and setting it up by hand](docs/guard.md). [Other apps, frameworks and servers](INTEGRATIONS.md), and what happened when I ran it there.

## What it costs

It's free, and there's no account. Only `test` on a real agent can cost you something: with Claude Code it counts toward your plan or your API bill, and with your own agent it's whatever 13 runs of it cost. `try`, `play`, `test demo`, `guard`, `unguard` and `doctor` don't call a model.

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

Want to add an attack, a mission or an app? [CONTRIBUTING.md](CONTRIBUTING.md). Teaching with it? [docs/teaching.md](docs/teaching.md). What sharing does and doesn't do: [docs/sharing.md](docs/sharing.md). Found a way past it? [Tell me in private](SECURITY.md).

MIT. By [Sam B Studio](https://sambstudio.com).
