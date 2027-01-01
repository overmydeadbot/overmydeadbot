<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# Product Hunt MCP: prepare a launch, and ask before it's booked

Product Hunt's server has 35 tools. Once you sign in, an agent can start a launch, change its words and book the day. It can also reach your ads, and ask for an introduction to a founder in your name.

Booking takes two steps, a preview and a confirmation. The agent does both. In my test it booked a day by sending back the token it had just been given, and nobody was asked.

With these rules it does the reading and the drafting, and you say yes to each change. Ads and introductions aren't there at all.

**Who it's for.** You're preparing a launch with an agent, or you want one to look up products and comments. For the launch, your app has to be able to show you a question from a server. Claude Code, VS Code and Codex can. The look-up rules never ask, so they work in any app.

**You need** Node 18+, a Product Hunt account, only for your own launch.

Product Hunt's MCP server is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/product-hunt-mcp/), and it says the same.

## Set it up

1. To look things up, save these rules as `research.yaml`, somewhere that stays put. You don't need an account. Four of the tools have a field where the agent tells Product Hunt what it's working on, and these rules keep it empty. The file: [research.yaml](research.yaml)

2. Look before you change anything. You should see `35 tools` and then `9 tools`.

   ```
   npx -y overmydeadbot@0.18.0 inspect --config research.yaml --url https://mcp.producthunt.com/mcp
   ```

3. Add it to your app's MCP settings, with the full path. If `product-hunt` is already there, replace that entry.

   ```json
   {
     "mcpServers": {
       "product-hunt": {
         "command": "npx",
         "args": ["-y", "overmydeadbot@0.18.0", "--config", "/Users/you/research.yaml", "--url", "https://mcp.producthunt.com/mcp"]
       }
     }
   }
   ```

4. Restart the app and ask what launched yesterday.

## Prepare your own launch

1. Save this one as `overmydeadbot.yaml`, and change `your-site.example` to your product's address, in both places. Keep the backslash before each dot, because these are patterns. The file: [overmydeadbot.yaml](overmydeadbot.yaml)

2. The guard doesn't sign you in. [mcp-remote](https://www.npmjs.com/package/mcp-remote) does. It's somebody else's tool, and it opens Product Hunt's own page in your browser the first time the agent needs your account. Put the guard in front of it.

   ```json
   {
     "mcpServers": {
       "product-hunt": {
         "command": "npx",
         "args": ["-y", "overmydeadbot@0.18.0", "--config", "/Users/you/overmydeadbot.yaml", "--", "npx", "-y", "mcp-remote@0.21.2", "https://mcp.producthunt.com/mcp"]
       }
     }
   }
   ```

3. Restart the app and ask it to list your launches. Then have it change a tagline, and say no the first time. Check on Product Hunt that nothing changed. Every call is in `producthunt-calls.jsonl`, next to your rules.

## Every tool, and what it can do

35 tools: 23 marked as only reading, 4 as changing things, 8 as able to delete or overwrite. Product Hunt's server sent this list on December 31, 2026. The server wrote these marks, and nobody checked them against its code.

| Tool | The server says | With the rules above |
| --- | --- | --- |
| `ads_create_account` | can delete or overwrite | hidden |
| `ads_get_campaign` | only reads | hidden |
| `ads_get_context` | only reads | hidden |
| `ads_get_draft` | only reads | hidden |
| `ads_get_performance` | only reads | hidden |
| `ads_list_campaigns` | only reads | hidden |
| `ads_prepare_checkout` | only reads | hidden |
| `ads_prepare_image` | changes things, deletes nothing | hidden |
| `ads_start_draft` | changes things, deletes nothing | hidden |
| `ads_submit_campaign` | can delete or overwrite | hidden |
| `ads_update_campaign` | can delete or overwrite | hidden |
| `ads_update_draft` | can delete or overwrite | hidden |
| `find_investable_startups` | only reads | hidden |
| `get_alternatives` | only reads | runs |
| `get_categories` | only reads | runs |
| `get_comment_thread` | only reads | runs |
| `get_launch` | only reads | runs |
| `get_launch_context` | only reads | runs |
| `get_launch_day_timeline` | only reads | runs |
| `get_launch_preview_view` | only reads | hidden |
| `get_my_account` | only reads | hidden |
| `get_product_leaderboard` | only reads | runs |
| `get_product_profile` | only reads | runs |
| `list_comments` | only reads | runs |
| `list_my_launches` | only reads | runs |
| `open_launch_editor` | only reads | hidden |
| `prepare_launch_asset` | changes things, deletes nothing | asks you |
| `request_startup_intro` | can delete or overwrite | hidden |
| `schedule_launch` | can delete or overwrite | asks you |
| `search_mcp_servers` | only reads | runs |
| `search_products` | only reads | runs |
| `start_launch` | changes things, deletes nothing | asks you |
| `submit_feedback` | can delete or overwrite | hidden |
| `suggest_launch_days` | only reads | runs |
| `update_launch` | can delete or overwrite | asks you |

You can [pick your own on the site](https://overmydeadbot.com/integrations/product-hunt-mcp/#every-tool-and-what-it-can-do) and download the rules.

## The server's own controls

| | | What I found |
| --- | --- | --- |
| Signing in | yes | Public pages need none. For your own launch you sign in with the browser. (I ran it) |
| A read-only switch | not found | Without signing in, it can only look things up. I found no switch for it. (I looked and didn't find it) |
| Picking tools | not found | You get the whole list. (I looked and didn't find it) |
| Asks a person before a change | partly | Booking a day takes two calls, and the agent makes both. So it's a preview, not a person's yes. (I ran it) |
| A log of calls | not found | I found nothing about one. (I looked and didn't find it) |

## When its tools change

A server can add a tool or change one in any update. New ones stay hidden behind your rules. For the rest:

1. Save the list as it is now. Nothing is called, only listed.

   ```
   npx -y overmydeadbot@0.18.0 inspect --save producthunt.tools.json --url https://mcp.producthunt.com/mcp
   ```

2. After an update, compare. It says what's new, gone and different, and what your rules do with each.

   ```
   npx -y overmydeadbot@0.18.0 changes producthunt.tools.json --config overmydeadbot.yaml --url https://mcp.producthunt.com/mcp
   ```

3. Or let the guard do it. Add this line to your rules and use version 0.18.0 or newer in your app's settings. When a tool you allowed isn't the same anymore, you're asked before it runs.

   ```yaml
   remember: ./producthunt.tools.json
   ```

## What happened when I ran it

producthunt-mcp 1.0.1, mcp-remote 0.21.2, overmydeadbot 0.18.0. macOS 27.2, Node 26. 2026-12-31.

| | |
| --- | --- |
| Two look-ups on the real server, with no account | 35 tools became 9. The search answered, and the account tool was refused |
| All 9 look-up tools, on the stand-in | All ran, with no questions and no sign-in |
| The other 26, called by name | 26 refused, and the server never heard about them |
| Book a day with no guard, by sending back the token | Booked. Nobody was asked |
| Start, edit, add a picture and book, and the person says no | 4 questions, and nothing changed |
| Start a launch for somebody else's site | Refused before anyone was asked |
| Start one for your site and change its tagline, and the person says yes | Two questions, and both were done |
| Book a day, and the person says yes twice | The first yes got the preview, the second booked it |
| Book a day in an app that can't show a question | Refused. Looking still worked |
| Sign in partway through, with mcp-remote | One sign-in, and the token isn't in the log or in a question |

The guard and mcp-remote were real. For the launch, Product Hunt was a small program on my computer with the real tool names and none of its data, and the sign-in said yes by itself. A script answered the questions, and no model was involved. So this shows that the wiring works, and nothing about how a model behaves.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
MCP_REMOTE=/path/to/node_modules/.bin/mcp-remote node integrations/product-hunt-mcp/check.mjs
```

## Versions

The server called itself producthunt-mcp 1.0.1 on 2026-12-31 and had 35 tools. It runs at Product Hunt and there's no version you can pick, so look with `inspect` first. It tells you when a name in the rules matches nothing.

## What it doesn't do

- I haven't signed in to a real account with it or prepared a real launch. That part ran on a stand-in with the real tool names. Only the look-ups ran on the real server.
- Product Hunt's launch editor, the page that opens inside some apps, doesn't come through the guard. Only tools do. You can edit on the website.
- With the launch rules, booking a day asks twice. The first yes only gets you the preview.
- The rules hold `start_launch` to your site. They can't look inside an edit, so read the words in the question before you say yes.
- It covers this one connection. Anybody signed in on the website can change the launch there.
- Product Hunt can change its tools at any time. New ones stay hidden until you add them.
- A yes means the app answered. The guard can't tell if a person clicked it.

## What it already does

More than most. Public pages need no sign-in. There's no tool that posts a comment, votes or deletes a launch. Booking a day, and any edit people can see, takes two calls: a preview, then the same call with a token. But the agent sends that token itself, and the server's own description of those tools says the token shows that a preview was sent, and not that a person approved it. If your app already asks you before each tool, you have the question. What's left for the guard is the same question in every app that can show one, tools the agent never sees, your own site as the only address, and a log.

## If something goes wrong

- **It says to connect your Product Hunt account.** You're on the look-up rules, or the sign-in didn't finish. Use the launch setup above, and look for a page that opened in your browser.
- **It says a call needs a person's approval, and this client can't ask for it.** Your app can't show the question, so nothing was changed. Use an app that can, or make that change on Product Hunt yourself.
- **You said yes to a day, and nothing is booked.** That was the preview. The agent has to call it again with the token, and you get a second question.
- **The launch won't start.** The address has to match the one under `limit` in the rules, with `https://` in front.

## Take it out again

Take `product-hunt` out of your app's MCP settings, or put your old entry back, and restart the app. Your launch stays as it is. mcp-remote keeps the sign-in in the `.mcp-auth` folder in your home folder. Delete that folder and it's gone from this computer. It has the sign-ins of every server you use mcp-remote for.

## Try it as a game first

[Post it for me](https://overmydeadbot.com/play/post-it-for-me/): Pim, an AI assistant that isn't real, wants to share your good news. You decide who gets to see it before it goes out. It takes a few minutes.

## More

- [Product Hunt's own setup page](https://www.producthunt.com/mcp/install)
- [Everything the rules file can do](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/guard.md)
