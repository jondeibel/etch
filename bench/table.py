"""Every session of e2e.py, one row each and as medians for each question and tool: `python bench/table.py FOLDER` writes FOLDER/sessions.csv and prints the tables.
Chart is the seconds until the last version of the chart was on the disk, Seconds until Claude had finished."""
import csv, json, os, statistics as st, sys
from datetime import datetime
from pathlib import Path
sys.argv = [sys.argv[0], "read", *sys.argv[1:]]; D = Path(sys.argv[2]); os.environ["E2E_OUT"] = str(D)
import contextlib, io
with contextlib.redirect_stdout(io.StringIO()): import e2e
rows = []
for d in sorted(D.iterdir()):
    if not (d / "said.jsonl").exists(): continue
    x = e2e.read(d); end = next(r for r in map(json.loads, open(d / "said.jsonl", encoding="utf-8")) if r["type"] == "result")
    began = datetime.fromisoformat(end["written_at"].replace("Z", "+00:00")).timestamp() - end["at"]
    made = [e2e.room.read(d)["page"]] if x["tool"] == "Etch" else [d / ("chart.html" if x["tool"] == "Plotly" else "chart.png")]
    rows.append({"Tool": x["tool"], "Question": x["chart"], "Round": int(x["k"]) + 1, "Chart": round(max(p.stat().st_mtime for p in made) - began, 1), "Seconds": x["wall"], "Requests": x["turns"], "Tokens written": x["wrote"], "All tokens": x["fresh"] + x["cached"] + x["wrote"], "Price": round(x["cost"], 4)})
with open(D / "sessions.csv", "w", newline="", encoding="utf-8") as f: w = csv.DictWriter(f, rows[0]); w.writeheader(); w.writerows(rows)
def show(name, some): m = lambda k: st.median(r[k] for r in some); print(f"| {name} | {len(some)} | {m('Chart'):.1f} | {m('Seconds'):.1f} | {m('Requests'):.0f} | {m('Tokens written'):,.0f} | {m('All tokens'):,.0f} | ${m('Price'):.3f} |")
print("| | Sessions | Picture done, s | Answer done, s | Requests | Tokens written | Tokens in and out | List price |\n|---|" + "---:|" * 7)
tools = [t for t in e2e.HOW if any(r["Tool"] == t for r in rows)]
for t in tools: show(t, [r for r in rows if r["Tool"] == t])
for q in dict.fromkeys(r["Question"] for r in rows):
    for t in tools: show(f"{q}, {t}", [r for r in rows if r["Tool"] == t and r["Question"] == q])
