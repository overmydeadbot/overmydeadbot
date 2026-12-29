# VS Code

VS Code and Copilot's command line ask you before they use the MCP tools you choose, with rules you can use in your other apps too.

## Set it up

```
npx -y overmydeadbot@0.12.0 guard --app vscode --dry-run
npx -y overmydeadbot@0.12.0 guard --app vscode
```

The first line shows what would change. The second does it, in both files VS Code reads: its own `mcp.json` and `~/.copilot/mcp-config.json`. Restart VS Code after. For a project's file, use `--file .vscode/mcp.json`. The rest is in [the guard's page](../../docs/guard.md#set-it-up).

## What it did here

2026-12-29, on a Mac, with overmydeadbot 0.12.0. **I didn't open VS Code this time.** This ran on made-up files in a temporary home folder, with a stand-in for the app:

- `guard` changed only the server's command and arguments, with comments and trailing commas in the file, and `unguard` gave back the same files, byte for byte.
- Started from those files, reading worked. A write was refused on a no, and when the app couldn't ask. On a yes, it happened.

VS Code 1.151 and Copilot's command line 1.0.129 were tested by hand earlier, when this was called mcp-scope.

To run it yourself, from a clone of this repo after `npm install`:

```
node integrations/settings.mjs vscode
```

## What it doesn't do

- VS Code [has its own approval](https://code.visualstudio.com/docs/copilot/agents/agent-tools) for each tool, and you can turn single tools off. If that's all you need, use it. You may be asked twice.
- Its Autopilot closes the guard's question without showing it, and the call is refused.
- Not covered: servers in a profile other than the default one, ones in VS Code's sandbox, and ones at an address that use a value VS Code asks you for.
- `test` can't run the VS Code app. There's no adapter for it yet.

## Take it out again

```
npx -y overmydeadbot@0.12.0 unguard --app vscode
```

## Make it better

- An adapter that runs Copilot's command line on each attack, like [the one for Codex](../codex/agent.mjs).
