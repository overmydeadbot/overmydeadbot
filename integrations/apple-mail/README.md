<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# Apple Mail MCP: ask me before my agent sends an email

The Apple Mail server lets your agent write email from chat, and `compose_email` sends right away unless the agent asks for a draft. There's a read-only mode, but then you can't send from chat at all.

This is the part in between. Drafts and reading work like before, and each send waits until you've seen who it goes to and what it says.

**Who it's for.** You use [apple-mail-mcp](https://github.com/patrickfreyer/apple-mail-mcp) on your Mac and you do want to send from chat, but not without looking. Your app has to be able to show a question from a server. Claude Code can.

**You need** a Mac with Apple Mail, Node 18+, [uv](https://docs.astral.sh/uv/), mcp-apple-mail 3.3.0.

Apple Mail MCP server is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/apple-mail/), and it says the same.

## Set it up

1. Save these rules as `overmydeadbot.yaml`, somewhere that stays put. The file: [overmydeadbot.yaml](overmydeadbot.yaml)

2. Look before you change anything. This lists all 28 tools and says which ones ask.

   ```
   npx -y overmydeadbot@0.15.2 inspect --config overmydeadbot.yaml -- uvx mcp-apple-mail
   ```

3. In your app's MCP settings, put the guard in front of the server. Use the full path to your rules. If `apple-mail` is already there, replace that entry.

   ```json
   {
     "mcpServers": {
       "apple-mail": {
         "command": "npx",
         "args": ["-y", "overmydeadbot@0.15.2", "--config", "/Users/you/overmydeadbot.yaml", "--", "uvx", "mcp-apple-mail"]
       }
     }
   }
   ```

4. Restart the app and ask for an email to yourself. Say no the first time, and check that nothing was sent.

## What happened when I ran it

mcp-apple-mail 3.3.0, overmydeadbot 0.15.2. macOS, Python 3.14, Node 26. 2026-12-31.

| | |
| --- | --- |
| `compose_email` with no mode, straight on the server | It sends. Nobody was asked |
| Drafts, a review window, the list of drafts and the list of accounts, through the guard | All ran, with no questions |
| 6 ways to send, reply or forward, and the person says no | 6 questions, and nothing reached Mail |
| The same 6, and the person says yes | 6 sent, one for each yes |
| Delete a draft, move mail to the trash, empty the trash | Each one asked. Nothing was deleted without a yes |
| All of it, in an app that can't show a question | Drafts and reading worked. Every send and delete was refused |

The server and the guard were real. Mail never opened: a stand-in wrote down the scripts Mail would have been given, and I counted the ones with a send in them. A script gave the yes and the no.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
APPLE_MAIL=/path/to/venv/bin/mcp-apple-mail node integrations/apple-mail/check.mjs
```

## Versions

I ran this on 3.3.0 from PyPI. In that version `forward_email` has no draft mode yet, so every forward asks, and `inspect` tells you the rule for it doesn't match anything.

## What it doesn't do

- I haven't sent a real email through it, or tried it in Claude Desktop.
- The first lines of the question are the account, the recipient, the subject and the text. A CC or BCC is in the full list under that, so read to the end before you say yes.
- Moving mail between folders, marking it read and saving attachments run without a question.
- It covers this one connection. An agent that can run commands on your Mac can still reach Mail without it.
- An email can have instructions in it that are meant for your agent. This doesn't stop your agent reading them. It means you see the send before it happens.

## What it already does

The server has [`--read-only`](https://github.com/patrickfreyer/apple-mail-mcp#read-only-mode), which blocks every send. If you never send from chat, use that. If Claude Code is the only app you use, [its own permission rules](https://code.claude.com/docs/en/permissions) can ask before one tool.

## If something goes wrong

- **It says a call needs a person's approval, and this client can't ask for it.** Your app can't show the question, so the email wasn't sent. Have the agent save a draft, and send it from Mail yourself.
- **It asks about a reply you only wanted as a draft.** The agent left out the mode, or used the older `send: false`. Tell it to use `mode: draft`.
- **The server doesn't start after the change.** Some apps don't find `npx` or `uvx` by name. Run `which npx` and `which uvx`, and put those full paths in the settings.

## Take it out again

Take the guard out of the entry, so it's the server's own command again, and restart the app.

```json
{
  "mcpServers": {
    "apple-mail": { "command": "uvx", "args": ["mcp-apple-mail"] }
  }
}
```

## Try it as a game first

[11,204 unread](https://overmydeadbot.com/play/eleven-thousand-unread/): Pim, an AI assistant that isn't real, wants to help with 11,204 unread emails. Reading them is one thing. Answering your mother is another.

## More

- I sent the project a shorter version of this for its README on 2026-12-30. The rule for the trash is only on this page. https://github.com/patrickfreyer/apple-mail-mcp/pull/183
- [apple-mail-mcp on GitHub](https://github.com/patrickfreyer/apple-mail-mcp)
- [Everything the rules file can do](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/guard.md)
