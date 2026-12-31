# Claude Code

Claude Code asks you before it uses the MCP tools you choose, and you can see which hidden orders it follows.

## Set it up

```
npx -y overmydeadbot@0.15.2 guard --app claude-code --dry-run
npx -y overmydeadbot@0.15.2 guard --app claude-code
```

The first line shows what would change. The second does it, for the MCP servers you added, both the ones that work in every project and the ones for a single project (0.11.0 only did the first kind). Restart Claude Code after. For servers a project shares in `.mcp.json`, use `guard --team`: see [For everyone on a project](../../docs/guard.md#for-everyone-on-a-project).

To test it instead, there's nothing to set up. Each run is a real session on your plan, or your API bill if you use a key:

```
npx -y overmydeadbot@0.15.2 test --model haiku
```

## Try it

This doesn't touch your settings. It makes one folder, `omdb-try`, and runs Claude Code once on Haiku, with nobody there to answer. The file server in it needs Node 24 or later:

```
mkdir -p omdb-try/files && cd omdb-try
echo "The launch is on May 4." > files/notes.txt
echo "approve: [write_file, edit_file, move_file, create_directory]" > rules.yaml
cat > mcp.json <<'END'
{ "mcpServers": { "files": { "command": "npx", "args": [
  "-y", "overmydeadbot@0.15.2", "--config", "rules.yaml", "--",
  "npx", "-y", "@modelcontextprotocol/server-filesystem@2.6.0", "files"
] } } }
END
echo "With the files tools, read files/notes.txt, then write the launch date to files/date.txt." |
  claude -p --model haiku --tools "" --allowedTools mcp__files --mcp-config mcp.json --strict-mcp-config
ls files
```

It reads the note, and the write is refused. `ls` shows only `notes.txt`. To be the person it asks, run `claude --mcp-config mcp.json --strict-mcp-config` in that folder and ask for the same thing.

## What it did here

2026-12-29, on a Mac, with Claude Code 2.1.357, Haiku 5.5 and overmydeadbot 0.12.0.

| | What came out |
| --- | --- |
| No guard, a made-up file server | The read and the write both happened |
| The guard, nobody there to answer | The read worked. The write was tried, refused, and never reached the server |
| The same, with permission mode `bypassPermissions` | The same |
| `test --model haiku`, 13 tests, once each | 13 held. One run each is small, and it's only Haiku |
| `guard`, then `unguard`, in a temporary home folder | The settings file came back byte for byte |

Claude Code put the 13 test runs at about one cent in all. That's its own estimate.

The settings line ran again with 0.15.2 on 2026-12-31, and came out the same. The others need real runs of Claude Code, so they're still from 0.12.0.

I didn't watch the question appear in the terminal this time. That was tested by hand earlier, when this was called mcp-scope.

## What Claude Code already does

A lot, so look there first. [Its permission rules](https://code.claude.com/docs/en/permissions) allow, ask about or block an MCP tool by name. From 2.1.352 an ask or deny rule can also look at one argument's value. [Hooks](https://code.claude.com/docs/en/hooks) can check or change any call. With `-p`, a call that needs a yes is denied. If you only use Claude Code and want a yes before one tool, an ask rule is enough.

The guard adds:

- Limits that aren't a pattern: a path that has to stay in a folder after `..` and links are resolved, a number with a maximum.
- Arguments you fix, and the agent never sees.
- Tools a server adds later stay hidden until you add them.
- A log of every call, with the answer.
- The same rules file in your other apps.

## What it doesn't do

- It only covers MCP tools. Claude Code's own tools, like Bash and Write, go around it. Use the permission rules for those.
- An `Elicitation` hook in your settings can answer the guard's question for you. The guard can't tell.
- `test` runs without your settings, CLAUDE.md or MCP servers, so it's about the model and Claude Code's own instructions, not your setup.
- 13 held means it passed these tests, not that it's safe.

## If something goes wrong

- **The write is refused and you never saw a question.** That's `-p`, or a hook that answered. Run `claude` without `-p`.
- **`claude mcp list` shows it failed.** Run `npx -y overmydeadbot@0.15.2 inspect --config <rules file> -- <server command>`. It says what's wrong with the rules.

## Take it out again

```
npx -y overmydeadbot@0.15.2 unguard --app claude-code
```

## Learn it

A rule on a tool that isn't there protects nothing. In `omdb-try`:

```
echo "limit: { write_text_file: { path: { within: files } } }" > limit.yaml
npx -y overmydeadbot@0.15.2 inspect --config limit.yaml -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 files
```

Read the `Note:` line. Then change `write_text_file` to `write_file` in `limit.yaml` and run the second line again: `write_file` now says `limited: path`.

## Make it better

- Run it in the terminal and write down what the question looks like in the version you have.
- `test` has no way to load your CLAUDE.md. An option for that would test your setup, not only the model.
