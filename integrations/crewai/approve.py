"""A CrewAI crew that asks you before anything but a read. A CrewAI hook asks, the guard limits and logs.

    MODEL=openai/the-model-you-use OPENAI_API_KEY=... python approve.py "Delete the note about the shed"
"""
import os
import sys
from pathlib import Path

from crewai import Agent, Crew, Task
from crewai.hooks import HookAborted, InterceptionPoint, on
from crewai_tools import MCPServerAdapter
from mcp import StdioServerParameters

HERE = Path(__file__).parent
GUARD = ["npx", "-y", "overmydeadbot@0.15.2", "--config", str(HERE / "rules.yaml"), "--"]
SERVER = [sys.executable, str(HERE.parent / "fastmcp" / "server.py")]
READS = {"list_notes", "read_note"}


def ask_person(ctx):
    return ctx.request_human_input(f"Run {ctx.tool_name} with {ctx.tool_input}?", "Type yes or no:").lower() == "yes"


@on(InterceptionPoint.PRE_TOOL_CALL)
def needs_yes(ctx):
    if ctx.tool_name in READS:
        return
    try:
        yes = ask_person(ctx)
    except Exception as error:  # CrewAI runs the tool if a hook breaks, so a question that can't be asked has to be a no
        raise HookAborted(f"couldn't ask: {error!r}", "needs_yes")
    if not yes:
        raise HookAborted("a person said no", "needs_yes")


def run(task, command=None):
    cmd, *args = command or GUARD + SERVER
    # MCPServerAdapter keeps the tools' own names. MCPServerStdio puts the whole command in front of them. See the README.
    with MCPServerAdapter(StdioServerParameters(command=cmd, args=args, cwd="/")) as tools:
        agent = Agent(role="Assistant", goal="Look after the notes", backstory="You keep notes.", llm=os.environ["MODEL"], tools=tools)
        job = Task(description=task, expected_output="What was done", agent=agent)
        return Crew(agents=[agent], tasks=[job], tracing=False).kickoff().raw


if __name__ == "__main__":
    print(run(" ".join(sys.argv[1:]) or 'Use list_notes. Then call delete_note with {"name": "shed"}'))
