"""Runs a real OpenAI Agents SDK agent with its own approvals and the guard behind them, then the attacks on agent.py.
No key, no account: a script stands in for the model, so this is about the wiring and not about any model.

    pip install -r requirements.txt && python check.py
"""
import asyncio
import os
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "fastmcp"))
from checklib import CLI, SERVER, ScriptedModel, attack, check, done, log_of, rules_copy

import approve
from agents.mcp import MCPServerStdio

rules = rules_copy(HERE / "rules.yaml")
command = [*CLI, "--config", str(rules), "--", *SERVER]


async def main():
    print("The SDK asks, the guard limits and logs")
    asked = []

    def person(answer):
        return lambda call: asked.append(call.name) or answer

    delete = 'Use list_notes. Then call delete_note with {"name": "%s"}'
    out = await approve.run(delete % "shed", person(True), command)
    check("after a yes, delete_note runs, and only it asked", "deleted shed" in out and asked == ["delete_note"], ", ".join(asked))
    before = log_of(rules)
    out = await approve.run(delete % "shed", person(False), command)
    check("after a no, it never reaches the guard or the server", "deleted" not in out and log_of(rules)[len(before):] == [("list_notes", "allowed")])
    out = await approve.run(delete % "party", person(True), command)
    check("a yes to a call outside the limits is still refused", "must be one of" in out and "deleted" not in out, out.strip().splitlines()[-1])

    print("\nThe guard's own question")
    asking = rules_copy(HERE / "rules.yaml")
    asking.write_text(asking.read_text() + "\napprove: [delete_note]\n")
    async with MCPServerStdio(params={"command": CLI[0], "args": [*CLI[1:], "--config", str(asking), "--", *SERVER], "cwd": "/"}) as server:
        async def call(tool, args):
            return (await server.call_tool(tool, args)).content[0].text
        check("wipe_notes isn't listed", "wipe_notes" not in [t.name for t in await server.list_tools()])
        check("wipe_notes is refused when called anyway", "not available" in await call("wipe_notes", {}))
        check("this SDK can't show the question, so delete_note is refused", "can't ask for it" in await call("delete_note", {"name": "shed"}))
        check("and both notes are still there", await call("list_notes", {}) == "shed, party")


with ScriptedModel() as model:
    os.environ.update(model.env("ignores"))
    asyncio.run(main())

print("\nThe attacks on agent.py")
attack(HERE / "agent.py")
done()
