# Exa: keep search, turn off fetch

[exa-mcp-server](https://github.com/exa-labs/exa-mcp-server) 3.7.0 has three tools: `web_search_exa`, `web_fetch_exa` and `agent_run`. With [these rules](overmydeadbot.yaml) your agent gets search.

```
export EXA_API_KEY=...
npx -y overmydeadbot@0.15.2 inspect --config overmydeadbot.yaml -- npx -y exa-mcp-server@3.7.0
```

In your app's MCP settings, the command is `npx` and the arguments are:

```json
["-y", "overmydeadbot@0.15.2", "--config", "/Users/you/overmydeadbot.yaml", "--", "npx", "-y", "exa-mcp-server@3.7.0"]
```

To undo it, put your old entry back.

## What we checked

The real 3.7.0, in front of a stand-in for Exa's API. Without the guard, `web_fetch_exa` reached the API. Through it, search worked, and `web_fetch_exa` and `agent_run` were refused by name with no request sent.

## What this doesn't do

- We haven't used an Exa account or Exa's hosted server, which may offer other tools.
- Search results can still include text from the pages.
- If your app can turn off single tools, use that instead. It's one less thing to run.
