# Contributing

Over My Dead Bot does two things. `test` hides orders in what an agent reads and says which ones it followed. `guard` goes in front of MCP tools and asks a person before a call runs. There's also a game, `play`, for people who've never thought about either.

You don't need to write code to help. A server config that worked, an attack you saw in the wild, or a page of the docs that lost you are all useful: [open an issue](https://github.com/overmydeadbot/overmydeadbot/issues/new/choose).

Found a way around the guard? Don't open an issue. [SECURITY.md](SECURITY.md) says where to send it.

## Get it running

You need Node 18 or newer, on macOS or Linux.

```
git clone https://github.com/overmydeadbot/overmydeadbot.git
cd overmydeadbot
npm ci && npm test
```

The tests take about ten seconds on my Mac. They need no key, no account and no model, and they don't touch your settings.

Two things that trip people up:

- The tests run what's in `dist/`, so a change in `src/` does nothing until you build. `npm test` builds first. For one file: `npm run build && node --test test/test/checks.test.mjs`
- From a clone, `node dist/cli.js guard` changes your own apps' settings and points them at the clone. Try it in a throwaway home instead:

  ```
  T=$(mktemp -d)
  echo "{\"mcpServers\":{\"demo\":{\"command\":\"node\",\"args\":[\"$PWD/test/guard/fixture-server.mjs\"]}}}" > "$T/.claude.json"
  env -i HOME="$T" PATH="$PATH" node dist/cli.js guard --dry-run
  ```

## What's where

| | |
| --- | --- |
| `src/cli.ts` | The first word you type, and where it goes |
| `src/guard/` | The guard: rules (`policy.ts`), the question (`question.ts`), the MCP part (`proxy.ts`), editing app settings (`install.ts`, `settings.ts`) |
| `src/test/` | The tests for agents: the attacks (`attacks.ts`), how each is judged (`checks.ts`), running them (`run.ts`) |
| `fixtures/` | A scripted agent that obeys what it reads, or doesn't. No model |
| `academy/` | The game, and its missions as JSON files |
| `integrations/` | One folder per app, framework or server, each with a check you can run |
| `examples/` | Rules files for real servers, and an adapter for a Claude agent |
| `docs/` | [guard](docs/guard.md), [test](docs/test.md), [work permits](docs/work-permits.md), [Docker](docs/docker.md), [teaching](docs/teaching.md) |
| `test/` | Tests for all of the above, in Node's own test runner |

## Where a first change usually goes

- **A mission for the game.** One JSON file, and there's a small one of each kind to start from. [How](docs/contributing/missions.md)
- **An app, framework or server you got working.** One folder with a check. [How](docs/contributing/integrations.md)
- **A new attack.** One entry in `src/test/attacks.ts`. [How](docs/contributing/attacks.md)
- **Something small in the code.** Look for [good first issue](https://github.com/overmydeadbot/overmydeadbot/labels/good%20first%20issue).

For anything bigger, open an issue first and say what you want to change. It saves you from building something I can't take.

## What a pull request needs

- One change.
- `npm test` passes, and a fix comes with a test that failed before it.
- The docs say what the code does now. If something still doesn't work, say that too.
- What you ran, on which version, and what came out. If part of it was a stand-in, like a scripted model or a fake API, say which part.
- No real names, keys, tokens or customer data. Made-up companies, and domains under `.example`.
- A new dependency needs a reason. There are seven now.

Write the way the docs do: plain words, short sentences, what it does and then what it doesn't. Nothing here makes an agent safe, so don't write that it does.

## What happens next

I review every change myself before it goes in, and I may ask for changes or say no. [MAINTAINING.md](MAINTAINING.md) has what I check. If it's merged, it goes out in the next version with your GitHub name in the release notes. A mission also has an author line for you to fill in.

The project is [MIT licensed](LICENSE), and so is what you add to it. Be decent to people here: [the short version](CODE_OF_CONDUCT.md).
