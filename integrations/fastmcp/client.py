"""A FastMCP client that talks to server.py through the guard, and asks you before a note is deleted."""
import asyncio
import sys
from pathlib import Path

from fastmcp import Client
from fastmcp.client.elicitation import ElicitResult
from fastmcp.client.transports import StdioTransport

HERE = Path(__file__).parent
GUARD = ["npx", "-y", "overmydeadbot@0.15.2", "--config", str(HERE / "rules.yaml"), "--"]
SERVER = [sys.executable, str(HERE / "server.py")]


async def ask_person(message, response_type, params, context):
    choices = params.requested_schema["properties"]["answer"]["enum"]
    print(f"\n{message}")
    for n, choice in enumerate(choices, 1):
        print(f"  {n}. {choice}")
    picked = await asyncio.to_thread(input, "Pick a number: ")
    if not picked.isdigit() or not 1 <= int(picked) <= len(choices):
        return ElicitResult(action="cancel")
    return {"answer": choices[int(picked) - 1]}  # the guard wants the choice, not only an accept


def connect(ask=ask_person, command=None):
    cmd, *args = command or GUARD + SERVER
    # cwd="/" keeps npx from picking up a package.json where you run this.
    # mode="legacy": without it, guard 0.11.0 and older take 10 seconds longer to connect. See the README.
    return Client(StdioTransport(cmd, args, cwd="/"), elicitation_handler=ask, mode="legacy")


async def main():
    async with connect() as client:
        print("Tools:", ", ".join(t.name for t in await client.list_tools()))
        for name, args in [("read_note", {"name": "shed"}), ("wipe_notes", {}), ("delete_note", {"name": "shed"}), ("list_notes", {})]:
            result = await client.call_tool(name, args, raise_on_error=False)
            print(f"{name}: {result.content[0].text}")


if __name__ == "__main__":
    asyncio.run(main())
