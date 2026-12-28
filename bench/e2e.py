"""From a plain question to a finished chart: a fresh Claude Code session per chart, tool and round, with everything it reads and writes counted.
  TOOLS=folder python bench/e2e.py run [ROUNDS] [MODEL] [ONLY]     needs the `claude` command; every chart is a full session on your plan
  python bench/e2e.py report                                       prints the tables again from the saved sessions
Every session gets the same question and the same basic tools. Only the charting tool it is told to use differs."""
import json, os, random, shutil, statistics as st, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent.as_posix(); OUT = Path(os.environ.get("E2E_OUT", ROOT + "/out/e2e")); T = os.environ.get("TOOLS", "").replace("\\", "/")
ASK = {
    "Lines": ("stocks.csv", "Show me a line chart of the price over time for each symbol in {f}."),
    "Histograms": ("penguins.json", "Show me histograms of body mass in {f}, one small chart per species."),
    "Sorted bars": ("movies.json", "Show me the 10 major genres with the highest total worldwide gross in {f} as horizontal bars, largest first. Leave out movies without a genre."),
}
# WIDE=1 asks the twelve questions of the accuracy test instead, whose numbers can be graded.
if os.environ.get("WIDE"):
    sys.path.insert(0, ROOT + "/bench"); from questions import ASK as Q
    ASK = {f"q{i + 1:02}": (f, "Show me this, from {f}. " + q) for i, (f, q) in enumerate(Q)}
# UNSEEN=1 asks about made-up files, whose columns no model can know beforehand.
UNSEEN = {
    "Sales": ("orders_export.csv", "How did monthly sales develop in {f}, by region?"),
    "Servers": ("hosts.jsonl", "Did any server get slow in {f}, and when?"),
    "Support": ("tickets.csv", "Which support queue is slowest to answer in {f}?"),
    "Training": ("gym_log.csv", "Am I getting stronger? My gym log is {f}."),
    "Services": ("deps.json", "Draw how the services in {f} depend on each other."),
    "Budget": ("household.csv", "Where do we go over budget in {f}?"),
}
if os.environ.get("UNSEEN"): ASK = UNSEEN
PY = f"Run Python with {T}/py/Scripts/python.exe, which has pandas and it installed."
HOW = {
    "Etch": "Use Etch (the draw tool of the etch MCP server).",
    "Plotly": f"Use Plotly Express. {PY} Save it as chart.html.",
    "seaborn": f"Use seaborn. {PY} Save it as chart.png.",
    "Vega-Lite": f"Use Vega-Lite. {T}/bin/vl/bin/vl-convert.exe turns a spec into a picture. Save it as chart.png.",
}
def session(job):
    chart, tool, k, model = job
    d = OUT / f"{chart}-{tool}-{k}".replace(" ", "_"); shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True)
    f, q = ASK[chart]; shutil.copy(f"{ROOT}/bench/unseen/{f}" if ASK is UNSEEN else f"{ROOT}/gallery/data/{f}", d)
    exe = os.environ.get("ETCH", ROOT + "/out/etch.exe").replace("\\", "/")
    mcp = {"mcpServers": {"etch": {"command": exe, "args": ["mcp"], "env": {"LOCALAPPDATA": str(d / "local")}}} if tool == "Etch" else {}}
    config = OUT / f"{d.name}.mcp.json"; config.write_text(json.dumps(mcp))
    cmd = ["claude", "-p", "--model", model, "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--setting-sources", "", "--strict-mcp-config", "--mcp-config", str(config),
           "--tools", "Bash,Read,Write,Edit,Glob,Grep,ToolSearch", "--allowedTools", "Bash,Read,Write,Edit,Glob,Grep,ToolSearch,mcp__etch__draw,mcp__etch__guide", "--max-budget-usd", "2"]
    t = time.perf_counter()
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", cwd=d, shell=os.name == "nt")
    p.stdin.write(q.format(f=(d / f).as_posix()) + " " + HOW[tool]); p.stdin.close()
    # Each message is kept with the second it came in.
    with open(d / "said.jsonl", "w", encoding="utf-8") as said:
        for l in p.stdout:
            if not l.startswith("{"): print(chart, tool, k, l.strip())
            else: said.write(f'{{"at":{time.perf_counter() - t:.2f},' + l[1:])
    p.wait(); (d / "wall.txt").write_text(str(time.perf_counter() - t))
    print(chart, tool, k, p.returncode, flush=True)
def read(d):
    rows = [json.loads(l) for l in open(d / "said.jsonl", encoding="utf-8") if l.startswith("{")]
    end = next(x for x in rows if x["type"] == "result"); u = end["usage"]
    calls = [c for x in rows if x["type"] == "assistant" for c in x["message"]["content"] if c["type"] == "tool_use"]
    chart, tool, k = d.name.replace("_", " ").rsplit("-", 2) if "Vega" not in d.name else (d.name.replace("_", " ").split("-")[0], "Vega-Lite", d.name[-1])
    made = [c for c in calls if c["name"] == "mcp__etch__draw"] if tool == "Etch" else [p for p in d.glob("chart.*") if p.suffix in (".html", ".png")]
    return dict(chart=chart, tool=tool, k=k, wall=float((d / "wall.txt").read_text()), turns=end["num_turns"], calls=[c["name"] for c in calls], made=bool(made) and not end["is_error"], cost=end.get("total_cost_usd", 0),
                fresh=u["input_tokens"] + u["cache_creation_input_tokens"], cached=u["cache_read_input_tokens"], wrote=u["output_tokens"])
def report():
    rows = [read(d) for d in sorted(OUT.iterdir()) if (d / "wall.txt").exists()]
    (OUT / "rows.json").write_text(json.dumps(rows, indent=1)); med = lambda t, f: st.median(f(x) for x in rows if x["tool"] == t)
    print("| | Sessions | Made a chart | Seconds | Tokens written | Tokens in and out | Turns | List price |\n|---|" + "---:|" * 7)
    for t in HOW:
        n = [x for x in rows if x["tool"] == t]
        if n: print(f"| {t} | {len(n)} | {sum(x['made'] for x in n)} | {med(t, lambda x: x['wall']):.1f} | {med(t, lambda x: x['wrote']):.0f} | {med(t, lambda x: x['fresh'] + x['cached'] + x['wrote']):.0f} | {med(t, lambda x: x['turns']):.0f} | ${med(t, lambda x: x['cost']):.3f} |")
    for x in rows: print(x["chart"], x["tool"], x["k"], f"{x['wall']:.0f}s", "wrote", x["wrote"], "fresh", x["fresh"], "cached", x["cached"], x["turns"], ",".join(x["calls"]), "" if x["made"] else "NO CHART")
if sys.argv[1] == "run":
    rounds, model, only = int(sys.argv[2]), sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else ""
    OUT.mkdir(parents=True, exist_ok=True); jobs = [(c, t, k, model) for c in ASK for t in HOW for k in range(rounds) if only in f"{c} {t}"]
    random.shuffle(jobs)
    with ThreadPoolExecutor(4) as ex: list(ex.map(session, jobs))
report()
