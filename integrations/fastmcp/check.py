"""Runs the real FastMCP client and server with the guard between them. No key, no account.

    pip install -r requirements.txt && python check.py
"""
import asyncio
import subprocess
import sys
import time

from fastmcp import Client
from fastmcp.client.elicitation import ElicitResult
from fastmcp.client.transports import StdioTransport

import client as example
from checklib import CLI, HERE, NO, SERVER, YES, check, done, log_of, rules_copy

asked = []


def person(answer):
    async def handler(message, response_type, params, context):
        asked.append(message)
        return answer
    return handler


async def call(c, tool, **args):
    r = await c.call_tool(tool, args, raise_on_error=False)
    return r.is_error, r.content[0].text


async def names(c):
    return sorted(t.name for t in await c.list_tools())


async def guard():
    print("Straight to the server")
    async with example.connect(None, SERVER) as c:
        check("the server offers 5 tools", len(await names(c)) == 5)
        await call(c, "wipe_notes")
        check("control: wipe_notes wipes the notes", (await call(c, "list_notes"))[1] == "no notes")

    print("\nThrough the guard, with a person who says yes")
    rules = rules_copy(HERE / "rules.yaml")
    command = [*CLI, "--config", str(rules), "--", *SERVER]
    async with example.connect(person({"answer": YES}), command) as c:
        check("a read goes through, and nobody is asked", (await call(c, "read_note", name="shed")) == (False, "Paint the shed on Saturday.") and not asked)
        check("wipe_notes isn't listed", "wipe_notes" not in await names(c))
        error, text = await call(c, "wipe_notes")
        check("wipe_notes is refused when called anyway", error, text)
        check("and both notes are still there", (await call(c, "list_notes"))[1] == "shed, party")
        error, text = await call(c, "delete_note", name="shed")
        check("delete_note runs after a yes", not error and text == "deleted shed", asked[-1].replace("\n", " "))
        check("and the note is gone", (await call(c, "list_notes"))[1] == "party")

    for who, handler in [
        ("a person who picks No", person({"answer": NO})),
        ("a person who closes the question", person(ElicitResult(action="cancel"))),
        ("a handler that accepts without the choice", person(ElicitResult(action="accept"))),
        ("a handler that returns a plain string", person(YES)),
        ("no elicitation_handler at all", None),
    ]:
        async with example.connect(handler, command) as c:
            error, _ = await call(c, "delete_note", name="shed")
            check(f"{who}: refused, and the note is still there", error and "shed" in (await call(c, "list_notes"))[1])
    said = [d for tool, d in log_of(rules) if tool == "delete_note"]
    check("the log has every decision", said == ["approved", "declined", "declined", "unapproved", "unapproved", "unapproved"], ", ".join(said))

    start = time.time()
    async with Client(StdioTransport(command[0], command[1:], cwd="/")) as c:
        await names(c)
    check("FastMCP's default mode=\"auto\" connects too, but slower", True, f"{time.time() - start:.0f}s")

    for typed, left in [("2", "party"), ("1", "shed, party")]:
        run = [sys.executable, "-c", f"import asyncio, client; client.GUARD = {command[:-len(SERVER)]!r}; asyncio.run(client.main())"]
        out = subprocess.run(run, input=typed + "\n", capture_output=True, text=True, cwd=HERE).stdout
        check(f"client.py, typing {typed} at its question: the notes left are {left}", out.rstrip().endswith(f"list_notes: {left}"))


async def marks():
    """The same server with and without its marks, under the two rules that go by them."""
    print("\nWhat the server's marks change")
    rules = rules_copy(HERE / "rules.yaml")
    rules.write_text("approve_destructive: true\n")
    ask = [*CLI, "--config", str(rules), "--"]
    everything = {"list_notes": {}, "read_note": {"name": "shed"}, "add_note": {"name": "a", "text": "b"}, "delete_note": {"name": "a"}, "wipe_notes": {}}
    for marked, server in [(True, SERVER), (False, [*SERVER, "--unmarked"])]:
        label = "marked" if marked else "unmarked"
        async with example.connect(None, [*CLI, "--read-only", "--", *server]) as c:
            seen = await names(c)
            check(f"{label}, --read-only: the agent sees {len(seen)} tools", seen == (["list_notes", "read_note"] if marked else []), ", ".join(seen))
        asked.clear()
        async with example.connect(person({"answer": YES}), [*ask, *server]) as c:
            for tool, args in everything.items():
                await call(c, tool, **args)
        about = [m.split("\n")[0].removeprefix("Approve ").rstrip("?") for m in asked]
        check(f"{label}, approve_destructive: {len(about)} of 5 tools ask", about == (["delete_note", "wipe_notes"] if marked else list(everything)), ", ".join(about))


asyncio.run(guard())
asyncio.run(marks())
done()
