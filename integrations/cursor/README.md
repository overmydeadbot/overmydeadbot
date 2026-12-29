# Cursor

Cursor asks you before it uses the MCP tools you choose, with rules you can use in your other apps too.

## Set it up

```
npx -y overmydeadbot@0.12.0 guard --app cursor --dry-run
npx -y overmydeadbot@0.12.0 guard --app cursor
```

The first line shows what would change in `~/.cursor/mcp.json`. The second does it. Restart Cursor after. For a project's own file, use `--file .cursor/mcp.json`. The rest is in [the guard's page](../../docs/guard.md#set-it-up).

## What it did here

2026-12-29, on a Mac, with overmydeadbot 0.12.0. **I didn't open Cursor**, and it hasn't been tested by hand before either. This ran on a made-up `mcp.json` in a temporary home folder, with a stand-in for the app:

- `guard` changed only the server's command and arguments, and `unguard` gave back the same file, byte for byte.
- Started from that file, reading worked. A write was refused on a no, and when the app couldn't ask. On a yes, it happened.

To run it yourself, from a clone of this repo after `npm install`:

```
node integrations/settings.mjs cursor
```

## What it doesn't do

- [Cursor's docs](https://cursor.com/docs/context/mcp) say it asks before MCP tools by default, and that it can show a server's questions. If its own prompt is all you need, you don't need this. You may be asked twice.
- It only covers MCP tools, not Cursor's own terminal and file edits.
- `test` can't run the Cursor app. There's no adapter for it yet.

## Take it out again

```
npx -y overmydeadbot@0.12.0 unguard --app cursor
```

## Make it better

- Open Cursor with one guarded server, ask for a write, and say what the question looked like, with the version.
