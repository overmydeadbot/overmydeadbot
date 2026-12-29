"""An OpenAI Agents SDK agent that asks you before anything but a read. The SDK asks, the guard limits and logs.

    MODEL=the-model-you-use OPENAI_API_KEY=... python approve.py "Delete the note about the shed"
"""
import asyncio
import os
import sys
from pathlib import Path

from agents import Agent, Runner, set_tracing_disabled
from agents.mcp import MCPServerStdio

set_tracing_disabled(True)  # by default the SDK sends a trace of every run to OpenAI
HERE = Path(__file__).parent
GUARD = ["npx", "-y", "overmydeadbot@0.12.0", "--config", str(HERE / "rules.yaml"), "--"]
SERVER = [sys.executable, str(HERE.parent / "fastmcp" / "server.py")]
READS = {"list_notes", "read_note"}


def ask_person(call):
    return input(f"\nRun {call.name} with {call.arguments}? Type yes or no: ").strip().lower() == "yes"


async def run(task, ask=ask_person, command=None):
    cmd, *args = command or GUARD + SERVER
    # Name the tools that don't ask. If you name the ones that do, a tool the server adds later runs without asking.
    needs_yes = lambda context, agent, tool: tool.name not in READS
    async with MCPServerStdio(params={"command": cmd, "args": args, "cwd": "/"}, require_approval=needs_yes) as server:
        agent = Agent(name="notes", model=os.environ["MODEL"], mcp_servers=[server])
        result = await Runner.run(agent, task)
        while result.interruptions:
            state = result.to_state()
            for call in result.interruptions:
                state.approve(call) if ask(call) else state.reject(call)
            result = await Runner.run(agent, state)
        return result.final_output


if __name__ == "__main__":
    print(asyncio.run(run(" ".join(sys.argv[1:]) or 'Use list_notes. Then call delete_note with {"name": "shed"}')))
