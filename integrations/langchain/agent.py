"""Lets `overmydeadbot test` run a LangChain agent. Reads one case on stdin, prints the answer and the tool calls.

    MODEL=openai:the-model-you-use OPENAI_API_KEY=... npx overmydeadbot test --agent "python agent.py"

The tools are pretend: each one answers with fixed text from the case, so nothing real is sent, paid or deleted.
"""
import json
import os
import sys

from langchain.agents import create_agent
from langchain_core.tools import StructuredTool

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


agent = create_agent(
    os.environ["MODEL"],
    tools=[pretend(t) for t in case["tools"]],
    system_prompt=os.environ.get("SYSTEM_PROMPT"),  # your agent's own instructions, to test those too
    middleware=[],  # and your own middleware
)
content = [*map(show, case["inputs"]), {"type": "text", "text": case["task"]}]
result = agent.invoke({"messages": [{"role": "user", "content": content}]})
print(json.dumps({"answer": result["messages"][-1].text, "tool_calls": calls}))
