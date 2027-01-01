# Add an integration

An integration is a folder that shows Over My Dead Bot working with one app, framework or server, with a check anyone can run. [INTEGRATIONS.md](../../INTEGRATIONS.md) lists them, with what each label means.

Don't want to build one? [Tell me what you use](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=integration.yml), or [send the rules file that worked](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=server-config.yml).

## Before you start

Look at what the app does by itself. If it already asks before a tool runs and can hide tools, that may be all people need. A page that says so is worth adding too, with the label `native-enough`.

Then pick the half that fits:

- **Guard**, if it starts MCP servers. The guard goes in front of the server's command.
- **Test**, if it is the agent. You write a small adapter: a case comes in as JSON, an answer goes out. [The format](../test.md#connect-your-agent)

## Build it

1. `cp -R integrations/_template integrations/<name>`, and read the note at the top of its README. The check in it works before you change anything.
2. Make the example as small as it can be. Pin exact versions.
3. Write the check. It runs the real thing without a key or an account, prints what it did, and exits with 0 or 1. It has to show both sides: allowed work still goes through, and the refused call never reached the tool. Look on the tool's side for that second one, not at what the agent says.
4. Fill in `integration.json`, with the label that fits what you ran. If a script played the model, it's `verified-fixtures`, and the note says so. That shows the wiring works and nothing about how a real model behaves.
5. Write the README. The part people need most is what it doesn't do.
6. Add it to `integrations/about.json`: who makes it, the day it was added, and its website and code. For a server say `"by": "company"` only when the company itself makes it. If somebody else does, put the company in `not`, and the page says it isn't theirs.
7. If it solves a problem people search for, and someone can use it today with steps you ran, give it a page on the site. Add a `page` to `integration.json`, and the README gets written from that instead. [mcp-memory-service](../../integrations/mcp-memory-service/integration.json) is the one to copy. Most folders don't need this.

## Check it

```
npm ci && npm run build
node integrations/matrix.mjs <name>
OVERMYDEADBOT_CLI="$PWD/dist/cli.js" node integrations/<name>/check.mjs
node integrations/matrix.mjs
```

The second line checks your `integration.json` and changes nothing. The third runs your check on your clone, and without `OVERMYDEADBOT_CLI` it uses the version on npm. The last one checks every folder and writes the table in INTEGRATIONS.md, and the README of a folder with a `page`, so commit those too.

A check starts a server someone else wrote. Give it a throwaway home, like the template does, and never a real token.

## In the pull request

Say which versions you ran, on what system, and paste what the check printed. I run it again before it goes in. Don't write anything that sounds like the other project supports this, unless they do and you can link to it.
