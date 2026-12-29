# Claude Desktop

The guard goes in front of the local servers in Claude Desktop's settings file. Whether you see its question there is an open question: try one write before you count on it.

## Set it up

```
npx -y overmydeadbot@0.12.0 guard --app claude-desktop --dry-run
npx -y overmydeadbot@0.12.0 guard --app claude-desktop
```

The first line shows what would change in `claude_desktop_config.json`. The second does it. Quit and reopen Claude Desktop after. The rest is in [the guard's page](../../docs/guard.md#set-it-up).

## What it did here

2026-12-29, on a Mac, with overmydeadbot 0.12.0. **I didn't open Claude Desktop**, and it hasn't been tested by hand before either. This ran on a made-up settings file in a temporary home folder, with a stand-in for the app:

- `guard` changed only the server's command and arguments, and `unguard` gave back the same file, byte for byte.
- Started from that file, reading worked. A write was refused on a no, and when the app couldn't ask. On a yes, it happened.

To run it yourself, from a clone of this repo after `npm install`:

```
node integrations/settings.mjs claude-desktop
```

## What it doesn't do

- [Anthropic's page on these questions](https://claude.com/docs/connectors/building/elicitation) is about servers at an address, and says not to rely on them with the older protocol the guard speaks. If the question doesn't show, the call is refused. It never runs unasked.
- Connectors and extensions you add inside the app aren't covered. Only servers in the settings file are.
- [Claude Desktop asks before it uses a local server's tool](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers), too. If that's all you need, you don't need this.
- `test` can't run the app. For Claude Code, [there's nothing to write](../claude-code/).

## If something goes wrong

- **Every write is refused and you saw no question.** The app didn't show it. Take that tool off the `approve` list in the rules file, or hide it.

## Take it out again

```
npx -y overmydeadbot@0.12.0 unguard --app claude-desktop
```

## Make it better

- Open it with one guarded server, ask for a write, and say whether the question showed, with the version.
