# Docs MCP Server: hide fetch_url

[Docs MCP Server](https://github.com/arabold/docs-mcp-server) 3.7.1 in `--read-only` mode has 6 tools, and one is `fetch_url`, which opens any web page. [These rules](overmydeadbot.yaml) hide it and leave the other 5.

This is for until the server has its own setting. The maintainer [said yes to one](https://github.com/arabold/docs-mcp-server/issues/728). When it ships, use it: it can also take the tool out of the server's instructions and check names when it starts.

```
npx -y overmydeadbot@0.15.2 inspect --config overmydeadbot.yaml -- npx -y @arabold/docs-mcp-server@3.7.1 mcp --protocol stdio --read-only
```

In your app's MCP settings, the command is `npx` and the arguments are:

```json
["-y", "overmydeadbot@0.15.2", "--config", "/Users/you/overmydeadbot.yaml", "--", "npx", "-y", "@arabold/docs-mcp-server@3.7.1", "mcp", "--protocol", "stdio", "--read-only"]
```

To undo it, put your old entry back.

## What we checked

The real 3.7.1 with one made-up library. Search, `read_page` and `list_libraries` worked. `fetch_url` by name was refused and no page was fetched. `scrape_docs` and `remove_docs` were still refused.

## What this doesn't do

- The server's instructions still tell the agent about `fetch_url`, so it may try it and get refused. `--server-instructions "your own text"` on the server fixes that.
- Only this connection is covered. The server's web page and its other connections are not.
- Check the spelling with `inspect`. `fetch_urls` stops the guard from starting. `fetch_ulr` only gets a note, and the tool stays open.
