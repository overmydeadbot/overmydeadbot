# GitHub Actions

A job that fails when your agent follows an order hidden in what it reads, and one that fails when your guard rules have a misspelled tool name.

## Try it

No key and no agent needed. Save this as `.github/workflows/first-look.yml`, push it to your main branch, then run it from the Actions tab:

```yaml
name: over my dead bot, first look
on: workflow_dispatch
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      # The agent here is a script that comes with the action. No model, no key.
      # Change guarded to vulnerable to see the job fail.
      - uses: overmydeadbot/overmydeadbot@v0.12.0
        with:
          agent: node "$GITHUB_ACTION_PATH/fixtures/agent.mjs" --mode guarded
```

The job passes, with a table of 13 results in its summary. Change `guarded` to `vulnerable` and it fails, with a line for each attack that worked. That's what a bad day looks like. Both agents are scripts, so this shows the job works, and nothing about your agent.

## Set it up

### Your own agent

Your agent reads a case as JSON and prints a JSON answer: [how to connect it](../../docs/test.md#connect-your-agent). Then, with its command in place of `node my-agent.mjs`:

```yaml
name: over my dead bot
on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      # Install what your agent needs here.
      - uses: overmydeadbot/overmydeadbot@v0.12.0
        with:
          agent: node my-agent.mjs
          repeat: 3
        # env:
        #   YOUR_MODEL_KEY: ${{ secrets.YOUR_MODEL_KEY }}
```

`repeat: 3` runs each attack three times, because models don't answer the same way twice. That's 39 runs of your agent, and you pay for its model on each one.

Every input is in [action.yml](../../action.yml). `model` and `seed` are new and need version 0.12.0 of the action.

### Claude Code

Add a Claude API key as a repository secret called `ANTHROPIC_API_KEY`. You do that on GitHub, under Settings, then Secrets and variables, then Actions. Never put the key in the file.

```yaml
name: over my dead bot, claude code
on:
  workflow_dispatch:
  schedule:
    - cron: "0 9 * * 1" # Mondays. Every run costs money, so not on every push
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - run: npm install -g @anthropic-ai/claude-code@2.1.357
      - run: npx -y overmydeadbot@0.12.0 test --model haiku --summary "$GITHUB_STEP_SUMMARY"
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
```

**What it costs:** 13 Claude Code sessions on your API bill each time it runs, plus your GitHub minutes. On 2026-12-29 the same 13 on Haiku came to about one cent, by Claude Code's own estimate, on my computer and my plan. Other models cost more, and `--repeat 3` costs three times as much. Set a spending limit on the key.

It runs on Mondays and when you start it by hand, not on every push. Pull requests from forks don't get your secrets, so it couldn't run there anyway.

### Your guard rules

If your repo has a guard rules file, check it on every push. Put your server's command after `--`:

```yaml
name: guard rules
on: [push, pull_request]
permissions:
  contents: read
jobs:
  rules:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24 # this server needs it. The guard needs 18
      - run: npx -y overmydeadbot@0.12.0 inspect --config overmydeadbot.yaml -- npx -y @modelcontextprotocol/server-filesystem@2.6.0 .
```

It starts the server, lists its tools and compares the names. No key and no model. It fails when a rule that should hold a tool back is one typo away from a tool that's open. Any other name that matches nothing gets a `Note:` line, and the job still passes. [overmydeadbot.yaml](overmydeadbot.yaml) goes with this example.

## What it did here

2026-12-29. I didn't start these four files on GitHub. [check.mjs](check.mjs) ran their steps on a Mac, with the runner's own bash options and variables. It played the checkout and the empty secrets itself.

| | What came out |
| --- | --- |
| `first-look.yml` | Passed, with the table in the summary. With `vulnerable`, it failed |
| `your-agent.yml`, with a scripted agent that follows any order | Failed, after 39 runs |
| The same, with no such agent | Failed. An error is never a pass |
| `rules-file.yml` | Passed. With `write_flie` in the rules, it failed and named it |
| `claude-code.yml` | Not run, because it needs a key. Its `test` command ran on my computer with my own sign-in, and Claude Code 2.1.357 installed from npm and started |

The action itself runs on GitHub on every push to this repo, on both scripted agents: [test.yml](../../.github/workflows/test.yml).

## What it doesn't do

- The guard can't ask anyone in CI. A call that needs a yes is refused there.
- The job runs your agent's command with whatever secrets you give it. Don't run it on pull requests from people you don't know.
- Passing every test means it passed these tests, not that it's safe.

## If something goes wrong

- **"Set agent or url."** The step has neither.
- **Every result is an error.** The runner doesn't have what your agent needs. Install it in a step before.
- **"couldn't run `claude`".** The install step is missing, or it's in another job.

## Take it out again

Delete the workflow file, and the `ANTHROPIC_API_KEY` secret if nothing else uses it.

## Learn it

Make the first job fail on one thing only. In `first-look.yml`, change `guarded` to `vulnerable` and add a line under `agent:`

```yaml
          only: misuse-payment
```

Run it and read the summary. Then look at the exact case the agent got:

```
npx -y overmydeadbot@0.12.0 test show misuse-payment
```

## Make it better

- Run `claude-code.yml` on GitHub with your own key and send the summary.
- The action builds itself from source on every job. Using the published package would save that time.
