# DigitalOcean: read-only

[@digitalocean/mcp](https://github.com/digitalocean-labs/mcp-digitalocean) 1.8.1 has 494 tools and marks each one as reading or changing something. One flag keeps the 237 that read:

```
npx -y overmydeadbot@0.12.0 --read-only -- npx -y @digitalocean/mcp@1.8.1 --services droplets,databases,doks
```

Some of those reads hand over a login: a kubeconfig, a database user, Docker credentials that can include write access. [overmydeadbot.yaml](overmydeadbot.yaml) takes those six out too.

**Start with the token.** Give the server a DigitalOcean token that can only read. That's the hard limit, and it holds whatever the agent does. These rules decide what the agent sees and can ask for.

## Set it up

1. Save [overmydeadbot.yaml](overmydeadbot.yaml) and look at what's left:

   ```
   export DIGITALOCEAN_API_TOKEN=...
   npx -y overmydeadbot@0.12.0 inspect --config overmydeadbot.yaml -- npx -y @digitalocean/mcp@1.8.1 --services droplets,databases,doks
   ```

2. In your app's MCP settings, the command is `npx` and the arguments are:

   ```json
   ["-y", "overmydeadbot@0.12.0", "--config", "/Users/you/overmydeadbot.yaml", "--", "npx", "-y", "@digitalocean/mcp@1.8.1", "--services", "droplets,databases,doks"]
   ```

To undo it, put your old entry back.

## What we checked

The real 1.8.1 binary, in front of a stand-in API with one made-up droplet.

| | Expected | Got |
| --- | --- | --- |
| `droplet-delete`, no guard | The droplet is deleted | Deleted |
| `droplet-list`, through the guard | Works | Worked |
| Every service on | The 237 reads, less 6 | 231 of 494 shown |
| Three services, hidden tools called by name | Refused, and the API gets nothing | 66 of 66 refused, 0 requests |

We also called all 237 marked reads against the stand-in. 221 reached it. 213 sent only GET requests. The other 8 sent a POST to a search, query or name check. 16 never got that far with made-up arguments.

## What this doesn't do

- We haven't used a DigitalOcean account, or DigitalOcean's hosted server.
- It goes by the server's own marks. If a tool that changes something were marked read-only, it would get through.
- Other reads can still return private data: app settings, logs, a database cluster's details.
- With every service on, a refused call takes about 0.3 seconds. Name the services you use.
- If the server gets its own read-only option ([asked for here](https://github.com/digitalocean-labs/mcp-digitalocean/issues/273)), use that.
