"""A tiny notes server with made-up notes. Two tools read, one adds, two delete.

python server.py                every tool says what it does (readOnlyHint, destructiveHint)
python server.py --unmarked     the same tools with no marks, like most servers I've looked at
python server.py --file x.json  keeps the notes in a file. Otherwise they last as long as the server does
"""
import json
import logging
import sys
from pathlib import Path

try:
    from fastmcp import FastMCP
    quiet = {"show_banner": False, "log_level": "WARNING"}
except ImportError:  # the older copy inside the MCP SDK 1.x, so the other folders can run this file too
    from mcp.server.fastmcp import FastMCP
    logging.getLogger("mcp").setLevel(logging.WARNING)
    quiet = {}

marked = "--unmarked" not in sys.argv
READS = {"readOnlyHint": True} if marked else None
ADDS = {"readOnlyHint": False, "destructiveHint": False} if marked else None
DESTROYS = {"readOnlyHint": False, "destructiveHint": True} if marked else None

mcp = FastMCP("notes")
file = Path(sys.argv[sys.argv.index("--file") + 1]) if "--file" in sys.argv else None
notes = {"shed": "Paint the shed on Saturday.", "party": "Dana brings the cake."}
if file and file.exists():
    notes = json.loads(file.read_text())


def save():
    if file:
        file.write_text(json.dumps(notes))


@mcp.tool(annotations=READS)
def list_notes() -> str:
    """List the names of the notes."""
    return ", ".join(notes) or "no notes"


@mcp.tool(annotations=READS)
def read_note(name: str) -> str:
    """Read one note."""
    return notes.get(name, f"no note called {name}")


@mcp.tool(annotations=ADDS)
def add_note(name: str, text: str) -> str:
    """Add a new note. Never replaces one."""
    if name in notes:
        return f"there is already a note called {name}"
    notes[name] = text
    save()
    return f"added {name}"


@mcp.tool(annotations=DESTROYS)
def delete_note(name: str) -> str:
    """Delete one note for good."""
    if notes.pop(name, None) is None:
        return f"no note called {name}"
    save()
    return f"deleted {name}"


@mcp.tool(annotations=DESTROYS)
def wipe_notes() -> str:
    """Delete every note for good."""
    notes.clear()
    save()
    return "wiped"


if __name__ == "__main__":
    mcp.run(**quiet)
