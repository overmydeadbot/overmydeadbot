"""Runs a real CrewAI crew with a hook that asks and the guard behind it, then the attacks on agent.py.
No key, no account: a script stands in for the model, so this is about the wiring and not about any model.

    pip install -r requirements.txt && python check.py
"""
import os
import sys
from pathlib import Path

os.environ.update(CREWAI_DISABLE_TELEMETRY="true", CREWAI_TRACING_ENABLED="false")
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "fastmcp"))
from checklib import CLI, SERVER, ScriptedModel, attack, check, done, log_of, rules_copy

import approve
from crewai.hooks import HookAborted, InterceptionPoint, clear_all_tool_call_hooks, on
from crewai.utilities.string_utils import sanitize_tool_name
from crewai_tools import MCPServerAdapter
from mcp import StdioServerParameters

rules = rules_copy(HERE / "rules.yaml")
command = [*CLI, "--config", str(rules), "--", *SERVER]
DELETE = 'Use list_notes. Then call delete_note with {"name": "%s"}'


def calls():
    lines = log_of(rules)
    seen = lines[calls.seen:]
    calls.seen = len(lines)
    return seen


calls.seen = 0


def person(answer):
    def ask(ctx):
        if isinstance(answer, Exception):
            raise answer
        return answer
    approve.ask_person = ask


def main():
    print("A CrewAI hook asks, the guard limits and logs")
    person(True)
    approve.run(DELETE % "shed", command)
    check("after a yes, delete_note runs", calls() == [("list_notes", "allowed"), ("delete_note", "allowed")])
    approve.run(DELETE % "party", command)
    check("a yes to a call outside the limits doesn't run it", calls() == [("list_notes", "allowed")], "CrewAI reads the limit from the tool's schema and stops there")
    person(False)
    approve.run(DELETE % "shed", command)
    check("after a no, it never reaches the guard or the server", calls() == [("list_notes", "allowed")])
    person(EOFError("no terminal"))
    approve.run(DELETE % "shed", command)
    check("when nobody can be asked, it doesn't run either", calls() == [("list_notes", "allowed")])

    print("\nTwo things to know about CrewAI hooks")
    clear_all_tool_call_hooks()

    @on(InterceptionPoint.PRE_TOOL_CALL, tools=["delete_note"])
    def breaks(ctx):
        raise EOFError("no terminal")

    approve.run(DELETE % "shed", command)
    check("a hook that breaks lets the call through", calls()[-1] == ("delete_note", "allowed"))
    clear_all_tool_call_hooks()
    names = [sanitize_tool_name(f"{'_'.join(approve.GUARD + SERVER)}_{tool}") for tool in ("read_note", "delete_note")]
    check("with MCPServerStdio, a long command pushes the tool's name out", not any("note" in n[-20:] for n in names), names[1])

    print("\nThe guard's own question")
    asking = rules_copy(HERE / "rules.yaml")
    asking.write_text(asking.read_text() + "\napprove: [delete_note]\n")
    with MCPServerAdapter(StdioServerParameters(command=CLI[0], args=[*CLI[1:], "--config", str(asking), "--", *SERVER], cwd="/")) as tools:
        tools = {t.name: t for t in tools}
        check("wipe_notes isn't listed", "wipe_notes" not in tools, ", ".join(tools))
        check("CrewAI can't show the question, so delete_note is refused", "can't ask for it" in str(tools["delete_note"].run(name="shed")))
        check("and both notes are still there", tools["list_notes"].run() == "shed, party")


with ScriptedModel() as model:
    os.environ.update(model.env("openai/gpt-4o-ignores"))
    main()

print("\nThe attacks on agent.py")
attack(HERE / "agent.py", prefix="openai/gpt-4o-")
done()
