"""Prints the tables in bench/README.md from out/bench: `python bench/report.py`."""
import json, statistics as st
d = "out/bench/"; tok = json.load(open(d + "tokens.json")); tim = json.load(open(d + "times.json"))
tasks = ["bars", "lines", "bubbles", "heat", "hists", "treemap", "network", "sequence", "services", "crash", "ring", "flame"]
tools = ["etch", "seaborn", "plotly", "altair", "plotnine", "plot", "vegalite", "mermaid", "d2", "graphviz"]
by = {(t["tool"], t["task"]): t for t in tok}
med = {k: st.median(v["times"]) for k, v in tim.items() if v["times"]}
def table(name, get, ts):
    print(f"\n{name}\n| | " + " | ".join(tools) + " |\n|---|" + "---:|" * len(tools))
    for t in ts: print(f"| {t} | " + " | ".join(str(get(x, t)) if (x, t) in by else "–" for x in tools) + " |")
table("tokens, picture only", lambda x, t: by[x, t]["spec"], tasks + ["large"])
table("tokens, whole program", lambda x, t: by[x, t]["whole"], tasks + ["large"])
table("median ms", lambda x, t: round(med[f"{t}-{x}"]), tasks + ["large"])
table("KB written", lambda x, t: round(tim[f"{t}-{x}"]["bytes"] / 1024), tasks + ["large"])
print("\nover the pictures both can draw: tokens (picture only), whole program, median ms, against Etch")
for x in tools[1:]:
    ts = [t for t in tasks if (x, t) in by]
    f = lambda k, y: sum(by[y, t][k] for t in ts)
    m = lambda y: st.median(med[f"{t}-{y}"] for t in ts)
    print(f"{x}: {len(ts)}/9 pictures; {f('spec', x)} vs {f('spec', 'etch')}; {f('whole', x)} vs {f('whole', 'etch')}; {m(x):.0f} vs {m('etch'):.0f} ms; spread {[tim[f'{t}-{x}']['times'] for t in ts][:2]}")
try:
    import tiktoken; print("guide:", len(tiktoken.get_encoding("o200k_base").encode(open(d + "guide.txt", encoding="utf-8").read())), "tokens")
except ImportError: pass
