"""What a simple question costs: four of them, each asked twice in a fresh session, about $1 for each build.
  python bench/simple.py [NAME=ETCH.EXE,SKILL.md ...]     the build in out/ when none is named; several are asked in turn, for a before and after
The library and the menu in bench/simple are made up.
The limits only point at a change. A build that goes over one draws no worse for it, and a better picture is worth more than a second.
Two sessions a question are few: a second or a hundred tokens between two builds can be chance."""
import json, random, shutil, statistics as st, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import room
ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT / "out/simple"
ASK = {
    "trend": ("bench/simple/library_loans.csv", "Show me how many loans our library had each month, for each kind."),
    "ranking": ("bench/simple/menu.csv", "Which dishes on our menu sell the most?"),
    "comparison": ("gallery/data/penguins.json", "Compare the median body mass of each penguin species, male against female."),
    "flow": ("", "Draw how our sign-up works: the browser sends the form to the API, the API saves the user in the database, the API asks the mailer to send a welcome mail, and then the API answers the browser."),
}
END = "\n\nAnswer with one picture that I'll see right in our chat, drawn with Etch. Then answer in a sentence or two."
# requests, output tokens, seconds to the answer
LIMITS = {"trend": (3, 750, 8), "ranking": (3, 750, 8), "comparison": (3, 850, 8.5), "flow": (2, 450, 5.5)}
def one(job):
    (name, exe, skill), q, k = job; f, ask = ASK[q]
    r = room.session(ask + (f" The data is {{dir}}/{Path(f).name}." if f else "") + END, OUT / f"{name}-{q}-{k}", exe, skill, [ROOT / f] if f else [])
    print(f"{name:8} {q:10} {r['answer'] or 0:5.1f} s {r['requests']} requests {r['output']:5} out {r['input']:7} in ${r['cost']:.3f}", " ".join(r["calls"]), "" if r["alone"] else "NOT ALONE", "" if r["page"] else "NO PICTURE", flush=True)
    return dict(r, name=name, q=q, k=k, page=str(r["page"]))
if __name__ == "__main__":
    only = [a for a in sys.argv[1:] if a in ASK] or list(ASK)
    builds = [(a.split("=")[0], *a.split("=")[1].split(",")) for a in sys.argv[1:] if "=" in a] or [("now", ROOT / "out/etch.exe", ROOT / "skills/etch/SKILL.md")]
    jobs = [(b, q, k) for b in builds for q in only for k in range(2)]; random.shuffle(jobs)
    with ThreadPoolExecutor(6) as ex: rows = list(ex.map(one, jobs))
    (OUT / "rows.json").write_text(json.dumps(rows, indent=1)); mid = lambda v, k: st.median(r[k] or 0 for r in v)
    print("\n| Question | Build | Seconds | Requests | Tokens written | Tokens read | Price |\n|---|---|--:|--:|--:|--:|--:|"); over = []
    for q in only + ["all"]:
        for b in builds:
            v = [r for r in rows if r["name"] == b[0] and q in (r["q"], "all")]; m = {k: mid(v, k) for k in ("answer", "requests", "output", "input", "cost")}
            print(f"| {q} | {b[0]} | {m['answer']:.1f} | {m['requests']:.0f} | {m['output']:.0f} | {m['input']:.0f} | ${m['cost']:.3f} |")
            if q in LIMITS: over += [f"{b[0]}, {q}: {m[k]:.0f} {w}, usually up to {most}" for k, w, most in zip(("requests", "output", "answer"), ("requests", "tokens written", "seconds"), LIMITS[q]) if m[k] > most]
    print("\nAll within the usual." if not over else "\nLook, more than usual:\n" + "\n".join(over))
