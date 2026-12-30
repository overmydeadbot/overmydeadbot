# Integrations

One folder for each app, framework, workflow tool or server. [INTEGRATIONS.md](../INTEGRATIONS.md) has the table: what works with what, and what was a stand-in. None of these are official.

## Check one yourself

From the project root, after `npm install`:

```
node integrations/settings.mjs --all
```

That one puts the guard into the settings files of five apps and takes it out again, in temporary home folders. The apps aren't opened and your own settings aren't touched.

Each folder has its own check. The top of the file says what it needs, and the `check` line in `integration.json` is the command. They use the published package. To check your own build instead, run `npm run build` and put `OVERMYDEADBOT_CLI="$PWD/dist/cli.js"` in front.

The checks for the servers (Miniflux, DigitalOcean, Exa, Docs MCP Server) run code written by other people. `SANDBOX` puts a command in front of each one, for example `SANDBOX="sandbox-exec -f my.sb"` on a Mac.

## Add yours

```
cp -R integrations/_template integrations/your-folder-name
node integrations/your-folder-name/check.mjs
```

It passes before you change anything. Then follow the comment at the top of [its README](_template/README.md).

## The table and the pages

`integration.json` in each folder is where the table comes from.

```
node integrations/matrix.mjs
node integrations/matrix.mjs --check
```

The first writes [INTEGRATIONS.md](../INTEGRATIONS.md). The second only fails if it's out of date, and CI runs it.

A folder with enough in it to help someone who came from a search can have a page of its own, like [MCP Memory Service](mcp-memory-service/integration.json). Add a `page` to its `integration.json`: the problem, the steps to set it up, what came out when you ran it, how to take it out again, and what to do when it goes wrong. The first command then writes that folder's README from it, and the site gets the same page at `/integrations/<folder>/`. So don't change that README by hand. [page.mjs](page.mjs) has the list of fields, and if one is wrong the command says which.
