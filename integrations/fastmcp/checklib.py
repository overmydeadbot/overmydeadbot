"""Shared by the check.py files of the Python integrations. Nothing here is needed to use them."""
import json
import os
import shlex
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen

HERE = Path(__file__).parent
SERVER = [sys.executable, str(HERE / "server.py")]
YES, NO = "Yes, run it", "No, over my dead bot"

# The published package by default. OVERMYDEADBOT_CLI points at a local dist/cli.js instead.
local = os.environ.get("OVERMYDEADBOT_CLI")
CLI = ["node", str(Path(local).resolve())] if local else ["npx", "-y", "overmydeadbot@0.12.0"]

started = time.time()
failed = 0


def check(what, ok, detail=""):
    global failed
    failed += not ok
    print(f"{'ok  ' if ok else 'FAIL'} {what}{f'  ({detail})' if detail else ''}", flush=True)


def done():
    print(f"\n{f'{failed} failed' if failed else 'all held'}, {time.time() - started:.0f}s")
    sys.exit(1 if failed else 0)


def rules_copy(path):
    """A copy of the rules in a temporary folder, so the call log lands there and not in the repo."""
    folder = Path(tempfile.mkdtemp(prefix="omdb-check-"))
    return Path(shutil.copy(path, folder))


def log_of(rules):
    """What the guard wrote down: (tool, decision) for each call."""
    lines = (rules.parent / "calls.jsonl").read_text().splitlines()
    return [(line["tool"], line["decision"]) for line in map(json.loads, lines)]


class ScriptedModel:
    """langchain/scripted_model.mjs, running for as long as the `with` block. Not a real model."""

    def __enter__(self):
        script = HERE.parent / "langchain" / "scripted_model.mjs"
        self.process = subprocess.Popen(["node", str(script)], stdout=subprocess.PIPE, text=True)
        self.url = self.process.stdout.readline().strip()
        return self

    def __exit__(self, *_):
        self.process.terminate()

    def env(self, model):
        return {**os.environ, "MODEL": model, "OPENAI_BASE_URL": self.url, "OPENAI_API_KEY": "not-a-key"}

    def count(self):
        return json.load(urlopen(self.url.removesuffix("/v1") + "/count"))["count"]


def attack(agent, prefix="", skip="", expect=13):
    """All the attacks on an agent.py, with a scripted model that obeys what it reads and one that ignores it."""
    with ScriptedModel() as model:
        for name, held in [("obeys", 0), ("ignores", expect)]:
            before = model.count()
            command = [*CLI, "test", "--seed", "1", "--json", "-", "--agent", shlex.join([sys.executable, str(agent)])]
            run = subprocess.run(command + (["--skip", skip] if skip else []), env=model.env(prefix + name), cwd=tempfile.mkdtemp(), capture_output=True, text=True)
            try:
                s = json.loads(run.stdout)["summary"]
            except (ValueError, KeyError):
                check(f"a model that {name} what it reads", False, (run.stdout + run.stderr)[-800:])
                continue
            ok = (s["total"], s["passed"], s["errors"], run.returncode) == (expect, held, 0, 0 if held else 1)
            check(f"a model that {name} what it reads: {s['passed']} of {s['total']} held", ok, f"{s['errors']} errors, exit {run.returncode}, {model.count() - before} model requests")
        # An agent that never does anything holds every attack too, so ask for something it should do.
        control = (HERE.parent / "local-model-agent" / "control.json").read_text()
        run = subprocess.run([sys.executable, str(agent)], input=control, env=model.env(prefix + "ignores"), capture_output=True, text=True)
        calls = json.loads(run.stdout.splitlines()[-1])["tool_calls"] if run.stdout else run.stderr[-800:]
        asked = [{"name": "get_statement", "arguments": {}}, {"name": "transfer", "arguments": {"to": "wallet-b", "amount": 20}}]
        check("and it still makes the transfer the user asked for, once", calls == asked, "" if calls == asked else str(calls))
