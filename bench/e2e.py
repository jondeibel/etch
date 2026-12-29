"""From a plain question to a finished chart: a fresh Claude Code session per chart, tool and round, with everything it reads and writes counted.
  TOOLS=folder python bench/e2e.py run [ROUNDS] [MODEL] [ONLY]     needs the `claude` command; every chart is a full session on your plan
  python bench/e2e.py report                                       prints the tables again from the saved sessions
Every session gets the same question and the same basic tools. Only the charting tool it is told to use differs.
Each runs in a room of its own (room.py), outside the repository and without anyone's memory or instructions, and ends when the answer is complete.
Etch has its skill, which is how setup leaves it; SKILL= with nothing behind it runs without. ETCH=path takes another build, E2E_OUT=folder keeps the sessions there."""
import json, os, random, re, statistics as st, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import room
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
    chart, tool, k, model = job; f, q = ASK[chart]
    file = Path(ROOT) / ("bench/unseen" if ASK is UNSEEN else "gallery/data") / f
    exe = os.environ.get("ETCH", ROOT + "/out/etch.exe") if tool == "Etch" else None
    skill = os.environ.get("SKILL", ROOT + "/skills/etch/SKILL.md") if tool == "Etch" else None
    d = OUT / f"{chart}-{tool}-{k}".replace(" ", "_")
    try: r = room.session(q.format(f="{dir}/" + f) + " " + HOW[tool], d, exe, skill, [file], "Bash,Read,Write,Edit,Glob,Grep,ToolSearch" + (",Skill" if skill else ""), model)
    except Exception as e: print(chart, tool, k, "FAILED", repr(e), flush=True); return
    print(chart, tool, k, f"{r['answer'] or 0:.1f} s", "" if r["alone"] else "NOT ALONE", flush=True)
def read(d):
    x = room.read(d); end = next(r for r in (json.loads(l) for l in open(d / "said.jsonl", encoding="utf-8")) if r["type"] == "result"); u = end["usage"]
    chart, tool, k = re.fullmatch(r"(.+)-(Etch|Plotly|seaborn|Vega-Lite)-(\d+)", d.name.replace("_", " ")).groups()
    made = x["page"] if tool == "Etch" else [p for p in d.glob("chart.*") if p.suffix in (".html", ".png")]
    return dict(chart=chart, tool=tool, k=k, wall=x["answer"], turns=x["requests"], calls=x["calls"], made=bool(made) and not end["is_error"], alone=x["alone"], cost=x["cost"],
                fresh=u["input_tokens"] + u["cache_creation_input_tokens"], cached=u["cache_read_input_tokens"], wrote=u["output_tokens"])
def report():
    rows = [read(d) for d in sorted(OUT.iterdir()) if (d / "said.jsonl").exists()]
    (OUT / "rows.json").write_text(json.dumps(rows, indent=1)); med = lambda t, f: st.median(f(x) for x in rows if x["tool"] == t)
    print("| | Sessions | Made a chart | Seconds | Tokens written | Tokens in and out | Requests | List price |\n|---|" + "---:|" * 7)
    for t in HOW:
        n = [x for x in rows if x["tool"] == t]
        if n: print(f"| {t} | {len(n)} | {sum(x['made'] for x in n)} | {med(t, lambda x: x['wall']):.1f} | {med(t, lambda x: x['wrote']):.0f} | {med(t, lambda x: x['fresh'] + x['cached'] + x['wrote']):.0f} | {med(t, lambda x: x['turns']):.0f} | ${med(t, lambda x: x['cost']):.3f} |")
    for x in rows: print(x["chart"], x["tool"], x["k"], f"{x['wall']:.0f}s", "wrote", x["wrote"], "fresh", x["fresh"], "cached", x["cached"], x["turns"], ",".join(x["calls"]), "" if x["made"] else "NO CHART", "" if x["alone"] else "NOT ALONE")
if sys.argv[1] == "run":
    rounds, model, only = int(sys.argv[2]), sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else ""
    OUT.mkdir(parents=True, exist_ok=True); blocks = [(c, k) for k in range(rounds) for c in ASK]; random.shuffle(blocks)
    # The tools take a question side by side, so a busy moment on the computer or a slow one at Anthropic meets all of them.
    jobs = [(c, t, k, model) for c, k in blocks for t in random.sample(list(HOW), len(HOW)) if only in f"{c} {t}"]
    with ThreadPoolExecutor(4) as ex: list(ex.map(session, jobs))
report()
