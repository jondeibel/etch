"""Where the time of a session goes, second by second: `python bench/where.py FOLDER`, with sessions that e2e.py recorded with STREAM=1. Prints a table and writes FOLDER/where.csv.
Waiting: from sending a request until the model starts to answer. Thinking and writing: from there to the end of the answer. Tools: the program itself, as Claude Code sees it. The rest is Claude Code starting and stopping.
Claude Code hands over a final answer in one piece once it's written, so its start can't be seen. For such an answer the wait before it is taken to be as long as the session's last one that can be seen, and the rest is writing."""
import csv, json, statistics as st, sys
from pathlib import Path
D = Path(sys.argv[1]); out = []; guessed = 0
def split(d):
    global guessed
    rows = [json.loads(l) for l in open(d / "said.jsonl", encoding="utf-8")]; end = next(r for r in rows if r["type"] == "result")
    sent = next(r["at"] for r in rows if r["type"] == "system" and r.get("subtype") == "init"); t = {"Waiting": 0.0, "Thinking and writing": 0.0, "Tools": 0.0}; since = done = wait = None; pieces = 0
    for r in rows:
        if r["type"] == "stream_event" and not r.get("parent_tool_use_id"):
            k = r["event"]["type"]
            if k == "message_start": since, pieces, wait_before = r["at"], 0, wait; wait = since - sent; t["Waiting"] += wait
            elif k == "content_block_delta": pieces += 1
            elif k == "content_block_stop":
                done = r["at"]
                # Many pieces in no time weren't written in that time.
                if pieces > 5 and done - since < 0.05: guessed += 1; t["Waiting"] += wait_before - wait; since -= wait - wait_before; wait = wait_before
                t["Thinking and writing"] += done - since; since, pieces = done, 0
        elif r["type"] == "user": t["Tools"] += r["at"] - done; sent = done = r["at"]
    t["Starting and stopping"] = end["at"] - sum(t.values()); return end["at"], t
for d in sorted(D.iterdir()):
    if (d / "said.jsonl").exists(): whole, t = split(d); out.append((d.name, whole, t)); print(f"{d.name:24} {whole:5.1f} s ", "  ".join(f"{k} {v:.2f}" for k, v in t.items()))
parts = list(out[0][2]); mean = {k: st.mean(t[k] for _, _, t in out) for k in parts}
print(f"\n{len(out)} sessions, {st.mean(w for _, w, _ in out):.1f} s on average, median {st.median(w for _, w, _ in out):.1f}, {guessed} answers that came in one piece"); [print(f"  {k}: {v:.2f} s, {v / sum(mean.values()) * 100:.0f}%") for k, v in mean.items()]
with open(D / "where.csv", "w", newline="", encoding="utf-8") as f: w = csv.writer(f); w.writerow(["part", "Seconds"]); w.writerows([k, round(v, 3)] for k, v in mean.items())
