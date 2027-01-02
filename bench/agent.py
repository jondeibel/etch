"""Asks a fresh model each question in bench/questions.py for each tool, runs what it writes and checks the numbers drawn.
  TOOLS=folder python bench/agent.py [ROUNDS] [MODEL] [TOOL,TOOL]     needs the `claude` command; uses about 5 calls per round
  TOOLS=folder python bench/agent.py grade [MODEL]     grades the saved answers again
What fails to run (or that Etch calls WRONG) goes back once with the error, as an agent would do."""
import json, os, re, shutil, subprocess, sys, tiktoken
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, "bench")
from questions import ASK, truth
ROOT, T = Path.cwd().as_posix(), os.environ["TOOLS"].replace("\\", "/")
MODEL = sys.argv[2] if len(sys.argv) > 2 else "sonnet"
OUT = os.environ.get("AGENT_OUT", f"{ROOT}/out/agent") + f"-{MODEL}"; GRADE = sys.argv[1:2] == ["grade"]
if not GRADE: shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
ROUNDS, PY = int(sys.argv[1]) if len(sys.argv) > 1 and not GRADE else 3, T + "/py/Scripts/python.exe"
FILES = sorted({f for f, _ in ASK})
for f in FILES: shutil.copy(f"{ROOT}/gallery/data/{f}", OUT)
ENV = {**os.environ, "LOCALAPPDATA": OUT + "/local", "ETCH_NO_SWITCH": "1", "PYTHONWARNINGS": "ignore", "MPLBACKEND": "agg", "PYTHONIOENCODING": "utf-8"}
enc = tiktoken.get_encoding("o200k_base"); count = lambda s: len(enc.encode(s))
sh = lambda *a, **k: subprocess.run(a, capture_output=True, text=True, encoding="utf-8", errors="replace", cwd=OUT, env=ENV, timeout=240, **k)
# What an agent sees of Etch is the description of its tool.
LIST = sh(ROOT + "/out/etch.exe", "mcp", input='{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n').stdout
GUIDE = next(t["description"] for t in json.loads(LIST.splitlines()[0])["result"]["tools"] if t["name"] == "draw")
def sample(f):
    s = open(f"{OUT}/{f}", encoding="utf-8").read()
    return f"{f}:\n" + ("\n".join(s.splitlines()[:4]) if f.endswith("csv") else json.dumps(json.loads(s)[:3]))
HOW = {
    "etch": "Write Etch specs. For each question give only the spec text; the data file is already chosen.\n\n" + GUIDE,
    "vegalite": 'Write Vega-Lite v5 specs as JSON, with the data as {"url": "FILE"}.',
    "plotly": "Write complete Python programs with Plotly Express (pandas is installed). Leave the figure in a variable called chart; don't show or save it.",
    "seaborn": "Write complete Python programs with seaborn (pandas and matplotlib are installed). Draw on the current figure; don't show or save it.",
}
if len(sys.argv) > 3: HOW = {t: h for t, h in HOW.items() if t in sys.argv[3].split(",")}
def ask(tool, prompt):
    system = HOW[tool] + "\n\nAnswer with nothing but one block per question: a line `### NUMBER`, then the code as it is, without fences or remarks. Keep it as short as you can while right."
    p = f"{OUT}/{tool}.system.txt"; open(p, "w", encoding="utf-8").write(system)
    r = sh("claude", "-p", "--model", MODEL, "--tools", "", "--system-prompt-file", p, "--no-session-persistence", "--strict-mcp-config", "--setting-sources", "", "--output-format", "json", input=prompt)
    try: d = json.loads(r.stdout)
    except ValueError: raise SystemExit(f"claude failed: {r.stdout[-300:]} {r.stderr[-300:]}")
    d = d[-1] if isinstance(d, list) else d
    if d.get("is_error"): raise SystemExit(f"claude: {d.get('result')}")
    parts = re.split(r"^### *(\d+)[^\n]*\n", d["result"], flags=re.M)
    return {int(n): re.sub(r"^```\w*\n|\n```\s*$", "", c.strip()).strip() for n, c in zip(parts[1::2], parts[2::2])}
DUMP = """
import json as _j, numpy as _n, matplotlib.pyplot as _p
_m=[]
for _a in _p.gcf().axes:
    if _a.get_label()=='<colorbar>': continue
    _b=[q for q in _a.patches if hasattr(q,'get_width')]
    _up=len({round(q.get_width(),6) for q in _b})<=1 or (len({round(q.get_height(),6) for q in _b})>1)
    _k=[[float(q.get_height() if _up else q.get_width())] for q in _b]
    for _c in _a.collections:
        if type(_c).__name__=='QuadMesh': _k+=[[float(v)] for v in _n.ma.filled(_c.get_array(),_n.nan).ravel()]
    if not _k:
        _k=[[float(y),float(x)] for _c in _a.collections if type(_c).__name__=='PathCollection' for x,y in _n.asarray(_c.get_offsets(),float)]
        if not _k:
            for _l in _a.lines:
                _y=_n.asarray(_l.get_ydata(),float)
                if len(_y)>2 or _l.get_marker() not in ('None','',None,' '): _k+=[[float(v),float(u)] for u,v in zip(_n.asarray(_l.get_xdata(),float) if _n.asarray(_l.get_xdata()).dtype.kind in 'fi' else _y*_n.nan,_y)]
    _m+=_k
_j.dump(_m,open(%r,'w')); _p.savefig(%r)
"""
def draw(tool, name, q, code):
    """None when it was drawn, else what the tool said."""
    base = f"{OUT}/{name}"
    if tool == "etch":
        r = sh(ROOT + "/out/etch.exe", ASK[q][0], code, "-o", base + ".html"); open(base + ".said.txt", "w", encoding="utf-8").write(code + "\n\n" + r.stdout)
        return None if r.returncode == 0 and not r.stdout.startswith("WRONG") else r.stdout + r.stderr
    if tool == "vegalite":
        open(base + ".json", "w", encoding="utf-8").write(code)
        r = sh(T + "/bin/vl/bin/vl-convert.exe", "vl2vg", "-i", base + ".json", "-o", base + ".vg")
        return None if r.returncode == 0 else (r.stderr or r.stdout)[-600:]
    end = f"\nchart.write_html({base + '.html'!r})\n" if tool == "plotly" else DUMP % (base + ".marks", base + ".png")
    open(base + ".py", "w", encoding="utf-8").write(code + "\n" + end)
    r = sh(PY, base + ".py")
    return None if r.returncode == 0 else r.stderr[-600:]
def one(tool, k):
    data = "\n\n".join(sample(f) for f in FILES)
    qs = "\n".join(f"{i + 1}. ({f}) {q}" for i, (f, q) in enumerate(ASK))
    got, res = ask(tool, f"The first rows of each file:\n\n{data}\n\nQuestions:\n{qs}"), {}
    def go(t):
        q, code, n = t; return q, code, draw(tool, f"{q + 1:02}-{tool}-{k}{n}", q, code) if code else "no answer"
    with ThreadPoolExecutor(3) as ex: first = list(ex.map(go, [(q, got.get(q + 1, ""), "a") for q in range(len(ASK))]))
    for q, code, bad in first: res[q] = {"tokens": count(code), "ran": bad is None, "name": f"{q + 1:02}-{tool}-{k}a", "tries": 1, "said": bad}
    broken = [(q, code, bad) for q, code, bad in first if bad]
    if broken:
        again = ask(tool, f"The first rows of each file:\n\n{data}\n\nThese failed. Write each one again, whole.\n\n" + "\n\n".join(f"{q + 1}. ({ASK[q][0]}) {ASK[q][1]}\nYou wrote:\n{c}\nIt said:\n{b}" for q, c, b in broken))
        for q, _, _ in broken:
            code = again.get(q + 1, ""); bad = go((q, code, "b"))[2]
            res[q] = {**res[q], "tokens": res[q]["tokens"] + count(code), "ran_after": bad is None, "name": f"{q + 1:02}-{tool}-{k}b", "tries": 2}
    return tool, k, res
if GRADE:
    rows = [(x["tool"], x["round"], {x["q"] - 1: x}) for x in json.load(open(OUT + "/result.json"))]
else:
    with ThreadPoolExecutor(4) as ex: rows = list(ex.map(lambda a: one(*a), [(t, k) for k in range(ROUNDS) for t in HOW]))
# The instruction for Vega-Lite says {"url": "FILE"}, and a model that copies the word means the file of the question. That is no mistake about the chart.
copied = 0
for p in Path(OUT).glob("*-vegalite-*.json"):
    s = p.read_text(encoding="utf-8"); t = re.sub(r'("url"\s*:\s*)"FILE"', lambda m: f'{m[1]}"{ASK[int(p.name[:2]) - 1][0]}"', s)
    if t != s: copied += 1; p.write_text(t, encoding="utf-8")
if copied: print(f"vegalite: {copied} answers had the word FILE in place of the file's name, which was put in")
r = subprocess.run(["bun", "bench/marks.mjs", OUT], cwd=ROOT, env=ENV, capture_output=True, text=True); print(r.stderr[-500:])
marks = json.load(open(OUT + "/marks.json"))
# The same Vega-Lite specs on a computer set to UTC, where days don't slide into the day before.
subprocess.run(["bun", "bench/marks.mjs", OUT, "utc"], cwd=ROOT, env={**ENV, "TZ": "UTC"}, capture_output=True); utc = json.load(open(OUT + "/marks-utc.json"))
for p in Path(OUT).glob("*.marks"): marks[p.stem] = json.load(open(p))
def right(want, have):
    """Every number is drawn by a mark of its own (within 0.6%, as labels are rounded), and next to nothing else is drawn."""
    if not isinstance(have, list): return "could not read: " + str(have)
    left, miss = [m for m in have if any(v == v and v for v in m)], 0
    want = sorted(w for w in want if w)
    off = lambda m, w: min(abs(abs(v) * s - w) for v in m for s in (1, 100) if v == v)
    for w in want:
        i = min(range(len(left)), key=lambda i: off(left[i], w), default=None)
        if i is None or off(left[i], w) > max(.006 * abs(w), .006): miss += 1
        else: left.pop(i)
    return "" if not miss and len(left) <= .02 * len(want) else f"{miss} of {len(want)} missing, {len(left)} extra"
want, table = truth(OUT + "/"), []
for tool, k, res in rows:
    for q, x in res.items():
        why = right(want[q], marks.get(x["name"])) if x.get("ran_after", x["ran"]) else "did not run"
        table.append({**x, "tool": tool, "round": k, "q": q + 1, "why": why, "utc": right(want[q], utc[x["name"]]) if x["name"] in utc else why})
json.dump(table, open(OUT + "/result.json", "w"), indent=1)
for tool in HOW:
    t = [x for x in table if x["tool"] == tool]
    print(f"{tool}: right first time {sum(not x['why'] and x['tries'] == 1 for x in t)}/{len(t)}, after one fix {sum(not x['why'] for x in t)}/{len(t)} (on a UTC computer {sum(not x['utc'] for x in t)}), tokens written per picture {sum(x['tokens'] for x in t) / len(t):.0f}, told in advance {count(HOW[tool])}")
for x in table:
    if x["why"]: print(x["name"], x["why"], "|", (x["said"] or "")[-160:].replace("\n", " "))
