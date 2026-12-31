"""A LangGraph run that stops when the guard has a question, so a person can answer it later, even from another process.

    python guard.py delete shed      stops, prints the question and exits
    python guard.py yes              picks the run up again and deletes the note (or: python guard.py no)

There's no model here: the tool call is written by hand, in the shape a model would send.
"""
import asyncio
import sys
from pathlib import Path

from fastmcp import Client
from fastmcp.client.elicitation import ElicitResult
from fastmcp.client.transports import StdioTransport
from langchain.mcp import MCPAdapter
from langchain_core.messages import AIMessage
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from langgraph.graph import START, MessagesState, StateGraph
from langgraph.types import Command, Send, interrupt

HERE = Path(__file__).parent
GUARD = ["npx", "-y", "overmydeadbot@0.15.2", "--config", str(HERE / "rules.yaml"), "--"]
SERVER = [sys.executable, str(HERE.parent / "fastmcp" / "server.py"), "--file", str(HERE / "notes.json")]


class Pause:
    """Turns the guard's question into a LangGraph interrupt. One tool call at a time per connection."""

    def __init__(self):
        self.question = self.answer = None
        self.lock = asyncio.Lock()

    async def on_question(self, message, response_type, params, context):
        """The guard asks. If a person has answered this exact question, say so. If not, keep it and say no for now."""
        self.question = {"question": message, "choices": params.requested_schema["properties"]["answer"]["enum"]}
        if self.answer and self.answer[0] == self.question:
            return {"answer": self.answer[1]}
        return ElicitResult(action="cancel")

    async def run(self, tool, call):
        async with self.lock:
            self.question = self.answer = None
            result = await tool.ainvoke(call)
            if not self.question:
                return result
            reply = interrupt(self.question)  # the run stops here, and a resume comes back to here with the answer
            self.answer = (reply["to"], reply["answer"])
            return await tool.ainvoke(call)


def build(tools, pause, checkpointer):
    async def act(call):
        if call["name"] not in tools:
            return {"messages": [{"role": "tool", "tool_call_id": call["id"], "content": f"no tool called {call['name']}"}]}
        return {"messages": [await pause.run(tools[call["name"]], call)]}

    graph = StateGraph(MessagesState)
    graph.add_node("act", act)
    # One Send per call. In one node, a resume would run the calls before the paused one a second time.
    graph.add_conditional_edges(START, lambda s: [Send("act", c) for c in s["messages"][-1].tool_calls], ["act"])
    return graph.compile(checkpointer=checkpointer)


async def main(words):
    pause = Pause()
    client = Client(StdioTransport(GUARD[0], GUARD[1:] + SERVER, cwd="/"), elicitation_handler=pause.on_question, mode="legacy")
    async with AsyncSqliteSaver.from_conn_string(str(HERE / "runs.sqlite")) as saver, MCPAdapter(client) as adapter:
        graph = build({t.name: t for t in await adapter.list_tools()}, pause, saver)
        thread = {"configurable": {"thread_id": "demo"}}
        waiting = (await graph.aget_state(thread)).interrupts
        if words[0] in ("yes", "no"):
            if not waiting:
                return print("Nothing is waiting for an answer.")
            no, yes = waiting[0].value["choices"]
            start = Command(resume={"to": waiting[0].value, "answer": yes if words[0] == "yes" else no})
        else:
            call = {"id": "call_1", "name": f"{words[0]}_note", "args": {"name": words[1]}}
            start = {"messages": [AIMessage("", tool_calls=[call])]}
        state = await graph.ainvoke(start, thread)
        for stop in state.get("__interrupt__", []):
            print(stop.value["question"], "\n\nThe run is saved. Answer with: python guard.py yes, or no")
            return
        print(state["messages"][-1].text)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:] or ["delete", "shed"]))
