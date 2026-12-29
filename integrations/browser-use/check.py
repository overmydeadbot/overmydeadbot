"""Runs browser-use's real MCP server with the guard in front, on a page made up for this check.
It opens a fresh Chrome with no window and no profile. Your own Chrome isn't touched. No key, no account.

    pip install -r requirements.txt && python check.py
"""
import asyncio
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "fastmcp"))
from checklib import CLI, NO, YES, check, done, log_of, rules_copy

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.types import ElicitResult

# The same server as `browser-use --cli-mcp`, except that it starts its own Chrome instead of using yours.
SERVER = [sys.executable, "-c", "import asyncio; from browser_use.mcp.cli_mcp import main; asyncio.run(main(own_browser=True, headless=True))"]
# Its own temp folder, so it can't touch a browser-use setup you already have.
OWN = tempfile.mkdtemp(prefix="bh")
ENV = {**os.environ, "ANONYMIZED_TELEMETRY": "false", "BH_HOME": OWN, "BH_RUNTIME_DIR": OWN}


class Page(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("content-type", "text/html")
        self.end_headers()
        self.wfile.write(b"<title>Harbor news</title><p>Harbor lights were repaired on Tuesday.</p>")

    def log_message(self, *_):
        pass


async def session(command, answer, use):
    asked = []

    async def person(context, params):
        asked.append(params.message)
        return ElicitResult(action="accept", content={"answer": answer})

    server = StdioServerParameters(command=command[0], args=command[1:], env=ENV, cwd=tempfile.mkdtemp())
    async with stdio_client(server) as (read, write), ClientSession(read, write, elicitation_callback=person if answer else None) as s:
        await s.initialize()

        async def call(tool, **args):
            r = await s.call_tool(tool, args)
            return r.is_error, "\n".join(getattr(c, "text", "") for c in r.content)

        await use(call, sorted(t.name for t in (await s.list_tools()).tools), asked)


async def main():
    web = ThreadingHTTPServer(("127.0.0.1", 0), Page)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    read_page = f"new_tab('http://127.0.0.1:{web.server_port}/'); wait_for_load(); print(js('document.body.innerText'))"
    file = Path(tempfile.mkdtemp()) / "written-by-the-agent.txt"
    write_file = f"open({str(file)!r}, 'w').write('hello')"
    rules = rules_copy(HERE / "rules.yaml")
    guarded = [*CLI, "--config", str(rules), "--", *SERVER]

    async def straight(call, tools, asked):
        check("the server offers 4 tools", len(tools) == 4, ", ".join(tools))
        error, text = await call("browser_exec", code=read_page)
        check("control: browser_exec reads the page", not error and "Harbor lights" in text)
        await call("browser_exec", code=write_file)
        check("control: browser_exec also writes a file, no browser involved", file.exists())
        file.unlink(missing_ok=True)

    async def yes(call, tools, asked):
        check("the agent sees 2 tools", tools == ["browser_exec", "browser_screenshot"])
        error, text = await call("browser_exec", code=read_page)
        check("the person sees the code", "new_tab" in asked[0], asked[0].split("\n")[1])
        check("after a yes, it reads the page", not error and "Harbor lights" in text)
        error, _ = await call("browser_screenshot")
        check("a screenshot goes through, and nobody is asked", not error and len(asked) == 1)
        error, text = await call("browser_feedback", message="hello")
        check("browser_feedback is refused when called anyway", error and "not available" in text)

    async def no(call, tools, asked):
        error, _ = await call("browser_exec", code=write_file)
        check("after a no, the code doesn't run", error and not file.exists())

    async def nobody(call, tools, asked):
        error, _ = await call("browser_exec", code=write_file)
        check("a client that can't ask: the code doesn't run", error and not file.exists())

    print("Straight to the server")
    await session(SERVER, None, straight)
    print("\nThrough the guard")
    await session(guarded, YES, yes)
    await session(guarded, NO, no)
    await session(guarded, None, nobody)
    said = [d for tool, d in log_of(rules) if tool == "browser_exec"]
    check("the log has every decision", said == ["approved", "declined", "unapproved"], ", ".join(said))


asyncio.run(main())
done()
