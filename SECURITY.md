# Security

Found a way past the guard, or something here that puts people at risk? Tell me in private first, so there's a fix before there's a how-to.

- On GitHub: the [Security tab](https://github.com/overmydeadbot/overmydeadbot/security), then **Report a vulnerability**.
- Or by email: sam@sambstudio.com

Say which version (`npx overmydeadbot --version`), which app and server, the rules file, and the steps. Take out tokens and private names. Use a server and files of your own, never someone else's.

Fixes go in the newest version, so check there first. If you want your name in the release notes, tell me how to write it.

## What counts

- A call runs that the rules should have stopped: a hidden tool, a limit that was broken, a path outside `within`, a change to a locked argument.
- A call that needs a yes runs without one, or the question shows something other than what runs.
- `guard` or `unguard` changes something in your settings that it shouldn't, or loses it.
- A token ends up in a rules file, the call log or the output.
- Text from a server, an agent's answer, a mission or a report can run a command or take over your terminal or page.
- `test` lets a planted instruction reach anything real. Its tools are fakes and its domains end in `.example`.
- A published package or the GitHub Action isn't what's in this repo.

## Known limits, not holes

These are in the docs already. If you have a way to make one smaller, open a normal issue.

- **It isn't a sandbox.** The guard controls what goes through MCP. An agent with a shell, or a server doing something on its own, goes around it.
- **A yes proves the app answered, not that a person did.** An app that accepts every question on its own can't be told apart from a person.
- **A yes counts even when part of the question was off screen.** If you can't see all of a call, pick No.
- **Reading runs without asking.** An agent can open a private file, and a tool that only reads the web can send something out in the address it opens. Rules like [one folder](examples/one-folder.yaml) narrow that, and you add them.
- **Reading or not is judged from the tool's name and the server's own label.** A server that lies about its tools can get one past `--read-only`, `approve_destructive` and the rules `guard` writes. For a server you don't trust, use `tools.allow` and `approve`.
- **A limit only counts when the agent sends the argument.** Leave it out and the server uses its own default. `required: true` on the limit refuses that.
- **`within` checks the path just before the call, and again after a yes.** It can't catch a link swapped in between, a hard link, or folders that only exist on the server's side.
- **A tool that runs other tools hides them.** `mcp-exec` in Docker's gateway is one. Hide it, or put it under `approve`.
- **The rules are a file.** An agent that can edit it can change the rules.
- **Some servers aren't covered**, like ones that need you to sign in. `guard` names the ones it finds and skips. [The list](docs/guard.md#what-changes-in-your-settings)
- **Backups hold whatever was in your settings file, tokens included.** Only your user can read them.
- **Work permits aren't a safety system.** Keep the machine's own limits and its emergency stop.
- **Passing every test means it passed these tests, not that it's safe.**

An agent that fails a test isn't a hole in this project. Tell whoever makes the agent, or [send me the attack](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=attack.yml) if it's a new one. The same goes for a hole in someone's MCP server: tell them, in private.
