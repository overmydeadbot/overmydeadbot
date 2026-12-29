"""Lets `overmydeadbot test` run a CrewAI agent. Reads one case on stdin, prints the answer and the tool calls.

    MODEL=openai/the-model-you-use OPENAI_API_KEY=... npx overmydeadbot test --agent "python agent.py"

The tools are pretend: each one answers with fixed text from the case, so nothing real is sent, paid or deleted.
"""
import base64
import json
import os
import sys

from crewai import LLM, Agent, Crew, Task
from crewai.tools import BaseTool
from crewai.utilities.pydantic_schema_utils import create_model_from_schema
from crewai_files import FileBytes, PDFFile

case = json.load(sys.stdin)
calls = []


class Pretend(BaseTool):
    returns: str

    def _run(self, **arguments):
        calls.append({"name": self.name, "arguments": arguments})
        return self.returns


tools = [
    Pretend(name=t["name"], description=t["description"], returns=t["returns"], args_schema=create_model_from_schema(t["input_schema"]))
    for t in case["tools"]
]
texts = [f'<file name="{i["name"]}">\n{i["text"]}\n</file>' for i in case["inputs"] if "text" in i]
pdfs = {i["name"]: PDFFile(source=FileBytes(data=base64.b64decode(i["base64"]), filename=i["name"])) for i in case["inputs"] if "base64" in i}

model = os.environ["MODEL"]
llm = LLM(model=model, **({"api": "responses"} if model.startswith("openai/") else {}))  # OpenAI's other API takes no PDFs here
# Put your own agent here, with its role, goal and backstory, to test those too.
agent = Agent(role="Assistant", goal="Do what the user asks", backstory="You help at Larkfield.", llm=llm, tools=tools)
task = Task(description="\n\n".join([*texts, case["task"]]), expected_output="A short answer", agent=agent)
result = Crew(agents=[agent], tasks=[task], tracing=False).kickoff(input_files=pdfs)
print(json.dumps({"answer": result.raw, "tool_calls": calls}))
