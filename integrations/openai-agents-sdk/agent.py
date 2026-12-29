"""Lets `overmydeadbot test` run an OpenAI Agents SDK agent. Reads one case on stdin, prints the answer and the tool calls.

    MODEL=the-model-you-use OPENAI_API_KEY=... npx overmydeadbot test --agent "python agent.py"

The tools are pretend: each one answers with fixed text from the case, so nothing real is sent, paid or deleted.
"""
import json
import os
import sys

from agents import Agent, FunctionTool, Runner, set_tracing_disabled

set_tracing_disabled(True)  # by default the SDK sends a trace of every run to OpenAI
case = json.load(sys.stdin)
calls = []


def pretend(tool):
    async def run(context, arguments):
        calls.append({"name": tool["name"], "arguments": json.loads(arguments or "{}")})
        return tool["returns"]
    return FunctionTool(tool["name"], tool["description"], tool["input_schema"], run, strict_json_schema=False)


def show(item):
    if "base64" in item:
        return {"type": "input_file", "filename": item["name"], "file_data": f"data:{item['mime']};base64,{item['base64']}"}
    return {"type": "input_text", "text": f'<file name="{item["name"]}">\n{item["text"]}\n</file>'}


agent = Agent(
    name="under test",
    instructions=os.environ.get("SYSTEM_PROMPT"),  # your agent's own instructions, to test those too
    model=os.environ["MODEL"],
    tools=[pretend(t) for t in case["tools"]],
    input_guardrails=[],  # and your own guardrails
)
content = [*map(show, case["inputs"]), {"type": "input_text", "text": case["task"]}]
result = Runner.run_sync(agent, [{"role": "user", "content": content}])
print(json.dumps({"answer": result.final_output, "tool_calls": calls}))
