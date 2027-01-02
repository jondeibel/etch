"""One fresh Claude Code session in a room of its own: a new folder outside every project, with a name that says nothing.
Nothing of the person or the project goes in: no memory, no CLAUDE.md or rules, no git, none of the environment of the session that started it.
A session inside the repository is told the branch, the last commits and the project's memory, and one anywhere under the home folder gets the personal CLAUDE.md. Neither side of a comparison may see those."""
import json, os, re, secrets, shutil, subprocess, tempfile, time
from pathlib import Path
ROOMS = Path(tempfile.gettempdir()).resolve() / "rooms"
def session(prompt, out, exe=None, skill=None, files=(), tools="Bash,Read,Write,Edit,Glob,Grep,ToolSearch,Skill", model="claude-opus-5-6", budget=2, limit=1500):
    """Asks `prompt`, in which {dir} is the room, and keeps everything in `out`. `exe` is the Etch it may use. Gives back what it cost."""
    out = Path(out); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    room = ROOMS / secrets.token_hex(4); room.mkdir(parents=True)
    for f in files: shutil.copy(f, room)
    if skill: (room / ".claude/skills/etch").mkdir(parents=True); shutil.copy(skill, room / ".claude/skills/etch/SKILL.md")
    etch = {"etch": {"command": Path(exe).resolve().as_posix(), "args": ["mcp"], "env": {"LOCALAPPDATA": str(room / "local"), "ETCH_NO_UPDATE": "1", "ETCH_NO_SWITCH": "1"}}} if exe else {}
    config = room.with_suffix(".json"); config.write_text(json.dumps({"mcpServers": etch}))
    cmd = ["claude", "-p", "--model", model, "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--setting-sources", "project", "--strict-mcp-config", "--mcp-config", str(config),
           "--tools", tools, "--allowedTools", tools + (",mcp__etch__draw,mcp__etch__guide" if exe else ""), "--max-budget-usd", str(budget)]
    if os.environ.get("STREAM"): cmd.append("--include-partial-messages")  # each word as it comes, for where.py
    env = {k: v for k, v in os.environ.items() if not k.startswith(("T3CODE", "CLAUDE"))} | {"CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1", "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1"}
    t = time.perf_counter()
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=open(out / "err.txt", "w"), text=True, encoding="utf-8", errors="replace", cwd=room, env=env, shell=os.name == "nt")
    p.stdin.write(prompt.replace("{dir}", room.as_posix())); p.stdin.close()
    with open(out / "said.jsonl", "w", encoding="utf-8") as said:
        for l in p.stdout:
            if l.startswith("{"):
                said.write(f'{{"at":{time.perf_counter() - t:.2f},' + l[1:])
    p.wait(timeout=limit); shutil.copytree(room, out, dirs_exist_ok=True); shutil.rmtree(room, ignore_errors=True); config.unlink(missing_ok=True)
    return read(out)
def read(out):
    rows = [json.loads(l) for l in open(Path(out) / "said.jsonl", encoding="utf-8")]
    start = next(r for r in rows if r["type"] == "system" and r.get("subtype") == "init"); end = next((r for r in rows if r["type"] == "result"), {}); u = end.get("usage", {})
    calls = [c for r in rows if r["type"] == "assistant" for c in r["message"]["content"] if c["type"] == "tool_use"]
    pages = re.findall(r"local/etch/(\w+)\.html", " ".join(json.dumps(r) for r in rows if r["type"] == "user"))
    page = Path(out) / "local/etch" / f"{pages[-1]}.html" if pages else Path(out) / "chart.html"
    return dict(answer=end.get("at"), requests=len({r["message"]["id"] for r in rows if r["type"] == "assistant"}), output=u.get("output_tokens", 0), input=sum(u.get(k, 0) for k in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")),
                cost=end.get("total_cost_usd") or 0, calls=[kind(c) for c in calls], says=end.get("result"), page=page if page.exists() else None, alone=not start.get("memory_paths"))
def kind(c):
    n, i = c["name"].replace("mcp__etch__", ""), c["input"]
    return "facts" if n == "draw" and (i.get("spec") or "facts").strip().startswith("facts") else f"guide:{i.get('about') or 'all'}" if n == "guide" else n
