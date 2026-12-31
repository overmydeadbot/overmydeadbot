"""A LangChain agent whose MCP server sits behind the guard, and asks you before a note is deleted.

    MODEL=openai:the-model-you-use OPENAI_API_KEY=... python guard.py "Delete the note about the shed"
"""
import asyncio
import os
import sys
from pathlib import Path

from fastmcp import Client
from fastmcp.client.transports import StdioTransport
from langchain.agents import create_agent
from langchain.mcp import MCPAdapter

HERE = Path(__file__).parent
GUARD = ["npx", "-y", "overmydeadbot@0.15.2", "--config", str(HERE / "rules.yaml"), "--"]
SERVER = [sys.executable, str(HERE.parent / "fastmcp" / "server.py")]


async def ask_person(message, response_type, params, context):
    no, yes = params.requested_schema["properties"]["answer"]["enum"]
    picked = await asyncio.to_thread(input, f"\n{message}\n{yes}? Type yes or no: ")
    return {"answer": yes if picked.strip().lower() == "yes" else no}  # the guard wants the choice


def connect(ask=ask_person, command=None):
    cmd, *args = command or GUARD + SERVER
    # A client of your own, not MCPAdapter(transport): the one it builds can't show the guard's question.
    return MCPAdapter(Client(StdioTransport(cmd, args, cwd="/"), elicitation_handler=ask, mode="legacy"))


async def main(task):
    async with connect() as adapter:
        agent = create_agent(os.environ["MODEL"], await adapter.list_tools())
        result = await agent.ainvoke({"messages": [{"role": "user", "content": task}]})
        for message in result["messages"][1:]:
            message.pretty_print()


if __name__ == "__main__":
    asyncio.run(main(" ".join(sys.argv[1:]) or 'Use list_notes. Then call delete_note with {"name": "shed"}'))
