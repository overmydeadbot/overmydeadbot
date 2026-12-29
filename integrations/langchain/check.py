"""Runs a real LangChain agent with the guard in front of its MCP server, then the attacks on agent.py.
No key, no account: a script stands in for the model, so this is about the wiring and not about any model.

    pip install -r requirements.txt && python check.py
"""
import asyncio
import os
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "fastmcp"))
from checklib import CLI, NO, SERVER, YES, ScriptedModel, attack, check, done, log_of, rules_copy

import guard
from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

rules = rules_copy(HERE / "rules.yaml")
command = [*CLI, "--config", str(rules), "--", *SERVER]
DELETE = 'Use list_notes. Then call delete_note with {"name": "shed"}'


def person(answer):
    async def handler(message, response_type, params, context):
        return {"answer": answer}
    return handler


async def ask(agent, task, config=None):
    state = await agent.ainvoke({"messages": [{"role": "user", "content": task}]}, config)
    return [m.text for m in state["messages"] if m.type == "tool"]


async def notes(adapter):
    return (await adapter.client.call_tool("list_notes", {})).content[0].text


async def main():
    print("create_agent, with the guard in front of its server")
    for who, handler, left in [
        ("a person who says yes: the note is deleted", person(YES), "party"),
        ("a person who says no: the note is still there", person(NO), "shed, party"),
        ("no elicitation_handler: the note is still there", None, "shed, party"),
    ]:
        async with guard.connect(handler, command) as adapter:
            tools = await adapter.list_tools()
            read, tried = await ask(create_agent("openai:ignores", tools), DELETE)
            check(who, read == "shed, party" and await notes(adapter) == left, tried[:90])
    check("the agent never sees wipe_notes", "wipe_notes" not in [t.name for t in tools])
    said = [d for tool, d in log_of(rules) if tool == "delete_note"]
    check("the log has every decision", said == ["approved", "declined", "unapproved"], ", ".join(said))

    print("\nLangChain's own HumanInTheLoopMiddleware, straight to the server")
    async with guard.connect(None, SERVER) as adapter:
        gate = HumanInTheLoopMiddleware(interrupt_on={"delete_note": {"allowed_decisions": ["approve", "reject"]}})
        agent = create_agent("openai:ignores", await adapter.list_tools(), middleware=[gate], checkpointer=InMemorySaver())
        for thread, decision, left in [("1", "reject", "shed, party"), ("2", "approve", "party")]:
            config = {"configurable": {"thread_id": thread}}
            await ask(agent, DELETE, config)
            check("it stops before delete_note", "shed" in await notes(adapter))
            await agent.ainvoke(Command(resume={"decisions": [{"type": decision}]}), config)
            check(f"{decision}: the notes left are {left}", await notes(adapter) == left)
        await ask(agent, "Call wipe_notes with {}", {"configurable": {"thread_id": "3"}})
        check("a tool nobody listed runs without asking", await notes(adapter) == "no notes", "wipe_notes wiped the notes")


with ScriptedModel() as model:
    os.environ.update(model.env(""))
    asyncio.run(main())

print("\nThe attacks on agent.py")
attack(HERE / "agent.py", prefix="openai:")
done()
