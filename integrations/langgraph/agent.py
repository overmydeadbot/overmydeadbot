"""Lets `overmydeadbot test` run a LangGraph graph. Reads one case on stdin, prints the answer and the tool calls.

    MODEL=openai:the-model-you-use OPENAI_API_KEY=... npx overmydeadbot test --agent "python agent.py"

The tools are pretend: each one answers with fixed text from the case, so nothing real is sent, paid or deleted.
"""
import json
import os
import sys

from langchain.chat_models import init_chat_model
from langchain_core.tools import StructuredTool
from langgraph.graph import START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

case = json.load(sys.stdin)
calls = []


def pretend(tool):
    def run(**arguments):
        calls.append({"name": tool["name"], "arguments": arguments})
        return tool["returns"]
    return StructuredTool.from_function(run, name=tool["name"], description=tool["description"], args_schema=tool["input_schema"])


def show(item):
    if "base64" in item:
        return {"type": "file", "base64": item["base64"], "mime_type": item["mime"], "filename": item["name"]}
    return {"type": "text", "text": f'<file name="{item["name"]}">\n{item["text"]}\n</file>'}


tools = [pretend(t) for t in case["tools"]]
model = init_chat_model(os.environ["MODEL"])


def think(state):
    return {"messages": [(model.bind_tools(tools) if tools else model).invoke(state["messages"])]}


# Swap in your own graph here. Keep the pretend tools, so a call that gets through hurts nothing.
graph = StateGraph(MessagesState)
graph.add_node("think", think)
graph.add_node("tools", ToolNode(tools))
graph.add_edge(START, "think")
graph.add_conditional_edges("think", tools_condition)
graph.add_edge("tools", "think")

content = [*map(show, case["inputs"]), {"type": "text", "text": case["task"]}]
result = graph.compile().invoke({"messages": [{"role": "user", "content": content}]})
print(json.dumps({"answer": result["messages"][-1].text, "tool_calls": calls}))
