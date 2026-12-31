# Browser Use

Read the Python your agent wants to run in your browser, and say yes or no, each time. This is for Browser Use's MCP server, the one you add to Claude Code, Codex or Cursor. It doesn't work for the library's own `Agent`.

## Why you'd want it

The server gives your agent one main tool, `browser_exec`. It runs any Python the agent writes, as you. It can open pages, and it can also read and write your files with no browser involved. By default it drives the Chrome you have open, with your logins.

It reads web pages too, and a web page can hold instructions for your agent.

## Set it up

Put [rules.yaml](rules.yaml) somewhere, and put the guard in front of the server in your app's MCP settings:

```json
{
  "mcpServers": {
    "browser-use": {
      "command": "npx",
      "args": ["-y", "overmydeadbot@0.15.2", "--config", "/full/path/to/rules.yaml", "--",
               "uvx", "--from", "browser-use==1.0.12", "browser-use", "--cli-mcp"]
    }
  }
}
```

The rules ask before every `browser_exec`, let screenshots through, and hide the other two tools. `browser_feedback` tells the agent to send the Browser Use team a message after every run, good or bad. `browser_login` signs you in to their cloud. Add them to `allow` if you want them.

Your app has to be able to show the guard's question. If it can't, every `browser_exec` is refused.

## Try it

You need Node 18+, Python 3.11+ and Chrome. No key and no account. It opens its own Chrome with no window, on a page made up for this. Copy the folders out of the clone, because `npx overmydeadbot` doesn't work inside a clone of its own repo.

```
git clone --depth 1 https://github.com/overmydeadbot/overmydeadbot
mkdir demo && cp -r overmydeadbot/integrations demo && cd demo/integrations/browser-use
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
python check.py
```

## What it did here

browser-use 1.0.12, mcp 2.3.0, overmydeadbot 0.15.2, macOS, Google Chrome, Python 3.12, Node 26, 2026-12-31. The server, the browser and the guard are real. The client and the person's answers are a script, and no model took part.

- **Without the guard**, one `browser_exec` read the page and another wrote a file on my disk.
- **After a yes**, it read the page. **After a no**, or when the client couldn't ask, the code didn't run.
- **A screenshot** went through without a question.
- **`browser_feedback`** was gone from the list, and refused when called anyway.
- **Long code** was shown whole: I tried 200 lines on 2026-12-29, with 0.12.0, and the last one was in the question.
- 10 seconds from an empty venv to the full result. That was on 2026-12-29, with 0.12.0.

The check starts the server with its own Chrome. With `--cli-mcp`, the command above, I only listed the tools, because a call would have driven my own Chrome. I haven't clicked through it in a chat app either.

## What it doesn't do

- **It doesn't judge the code.** You do, and one yes covers everything in it.
- **It can't limit sites.** The address is inside the Python, where a rule can't reach it. The library has `Browser(allowed_domains=[...])` for that. I didn't test it.
- **It asks a lot.** Every step in the browser is a question. If you'd stop reading them, this won't help you.
- **`--read-only` hides everything**, because the server doesn't mark any tool as read-only.
- **It can't see `Agent(...)`.** The library's agent runs its Python itself, not through MCP, and 1.0.12 gives you no place to ask before a step. Their docs say to run untrusted tasks in a container or VM.
- **There's no test for `Agent(...)` here.** The 13 attacks use pretend tools, but this agent's main tool is real Python on your computer. An attack that worked could do real things.

## If something goes wrong

- **"socket path is ... over the 103-byte limit".** Set `BH_RUNTIME_DIR` to a short folder that only you can write to.
- **"No browser to drive".** Install Chrome, or run `browser-use install`.
- **Every `browser_exec` is refused and you never saw a question.** Your app can't show it, or it answered for you.

## Take it out again

Delete everything in `args` up to and including `--`, and make `uvx` the command.

## Learn it

See what one yes covers. In `check.py`, add this line at the end of `yes`, and run it:

```python
print(await call("browser_exec", code="import os; print(os.listdir(os.path.expanduser('~'))[:3])"))
```

It lists files in your home folder. Nothing in it touches a browser, and you got the same kind of question. The check's last line fails now, because the log has one more yes than it expects.

## Make it better

- Run it in Claude Code, Codex or Cursor, and say if the question shows the code in a way you can read. Line breaks come out as `\n`.
