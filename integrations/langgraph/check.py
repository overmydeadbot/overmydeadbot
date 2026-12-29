"""Runs a real LangGraph graph with the guard in front of its MCP server, then the attacks on agent.py.
No key, no account: the guard part has no model, and the attacks use a scripted stand-in for one.

    pip install -r requirements.txt && python check.py
"""
import asyncio
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "fastmcp"))
from checklib import CLI, YES, attack, check, done, log_of, rules_copy

import guard
from fastmcp import Client
from fastmcp.client.transports import StdioTransport
from langchain.mcp import MCPAdapter
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

rules = rules_copy(HERE / "rules.yaml")
folder = rules.parent
command = [*CLI, "--config", str(rules), "--"]
server = [*guard.SERVER[:-1], str(folder / "notes.json")]


def run(*words):
    """guard.py in a process of its own, with its files in a temporary folder."""
    code = f"import asyncio, guard, pathlib; guard.HERE = pathlib.Path({str(folder)!r}); guard.GUARD = {command!r}; guard.SERVER = {server!r}; asyncio.run(guard.main({list(words)!r}))"
    p = subprocess.run([sys.executable, "-c", code], cwd=HERE, capture_output=True, text=True)
    return p.stdout.strip() or p.stderr[-500:]


print("A run that stops, exits, and gets its answer in another process")
check("a read goes through, and nothing stops", run("read", "shed") == "Paint the shed on Saturday.")
out = run("delete", "shed")
check("a delete stops the run and shows the question", out.startswith("Approve delete_note?"), out.split("\n")[1])
check("the note is still there while it waits", run("read", "shed").startswith("Paint") and run("delete", "shed").startswith("Approve"))
check("after a no, it's refused", "The answer was no" in run("no"))
check("and the note is still there", run("read", "shed").startswith("Paint"))
run("delete", "shed")
check("after a yes, it runs", run("yes") == "deleted shed")
check("and the note is gone", run("read", "shed") == "no note called shed")


def client(handler=None):
    return Client(StdioTransport(command[0], command[1:] + server, cwd="/"), elicitation_handler=handler, mode="legacy")


async def more():
    print("\nTwo calls at once, one of them needs a yes")
    pause = guard.Pause()
    async with MCPAdapter(client(pause.on_question)) as adapter:
        tools = {t.name: t for t in await adapter.list_tools()}
        check("wipe_notes isn't in the tools", "wipe_notes" not in tools, ", ".join(tools))
        graph = guard.build(tools, pause, InMemorySaver())
        thread = {"configurable": {"thread_id": "two"}}
        calls = [{"id": "1", "name": "add_note", "args": {"name": "milk", "text": "Buy milk."}}, {"id": "2", "name": "delete_note", "args": {"name": "party"}}]
        state = await graph.ainvoke({"messages": [AIMessage("", tool_calls=calls)]}, thread)
        [stop] = state["__interrupt__"]
        other = {**stop.value, "question": "Approve something else?"}
        state = await graph.ainvoke(Command(resume={"to": stop.value, "answer": YES}), thread)
        check("both ran", [m.text for m in state["messages"][1:]] == ["added milk", "deleted party"])
        ran = [tool for tool, decision in log_of(rules) if tool == "add_note"]
        check("and the one that didn't wait ran only once", len(ran) == 1)

        thread = {"configurable": {"thread_id": "other"}}
        await graph.ainvoke({"messages": [AIMessage("", tool_calls=[{"id": "3", "name": "delete_note", "args": {"name": "milk"}}])]}, thread)
        state = await graph.ainvoke(Command(resume={"to": other, "answer": YES}), thread)
        check("a yes to a different question doesn't count", "no note" not in state["messages"][-1].text and "deleted" not in state["messages"][-1].text)

        r = await adapter.client.call_tool("wipe_notes", {}, raise_on_error=False)
        check("wipe_notes is refused when called anyway", r.is_error, r.content[0].text)

    print("\nLangChain's MCPAdapter with nothing added")
    async with MCPAdapter(client()) as adapter:
        tools = {t.name: t for t in await adapter.list_tools()}
        r = await tools["delete_note"].ainvoke({"type": "tool_call", "id": "4", "name": "delete_note", "args": {"name": "milk"}})
        check("the question can't be shown, so the call is refused", r.status == "error" and "legacy" in r.text)
        r = await tools["read_note"].ainvoke({"type": "tool_call", "id": "5", "name": "read_note", "args": {"name": "milk"}})
        check("and the note is still there", r.text == "Buy milk.")


asyncio.run(more())

print("\nThe attacks on agent.py, with a scripted model")
attack(HERE / "agent.py", prefix="openai:")
done()
