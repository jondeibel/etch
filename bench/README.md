# Benchmark

Etch was the fastest and wrote the fewest tokens for charts, and it used about half as many in all, counting everything Claude reads too. Etch, Plotly and seaborn all drew every chart right in the accuracy test, though Etch needed some fixes to get there. I ran this on 27 December 2026, on Windows 11 with a Ryzen 7 7800X3D.

## From question to chart

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/compare-dark.png"><img width="100%" alt="From a question to a finished chart, Etch takes 5 seconds, writes 439 tokens and uses 23,572 in all; seaborn 19, 1,875 and 46,383; Vega-Lite 22, 2,417 and 48,790; Plotly 24, 2,378 and 48,549" src="../docs/pictures/compare-light.png"></picture>

Each session started fresh in Claude Code with Opus 5.6, a data file and a question like "show me a line chart of the price over time for each symbol". The only difference was which tool it was told to use. These are medians of nine sessions per tool, over three simple charts.

| | Seconds | Tokens written | Tokens in and out | List price |
|---|---:|---:|---:|---:|
| **Etch** | **5** | **439** | **23,572** | **$0.047** |
| seaborn | 19 | 1,875 | 46,383 | $0.108 |
| Vega-Lite | 22 | 2,417 | 48,790 | $0.125 |
| Plotly Express | 24 | 2,378 | 48,549 | $0.113 |

- Tokens in and out adds up every request in the session, so anything Claude has already read counts again each time. About 9,000 tokens of every request are Claude Code itself.
- Claude's writing is nearly all of the wait. With Etch it's about 3 seconds plus 7 for every 1,000 tokens written, so Etch is built to need fewer words and fewer steps.
- Etch's description is about 3,000 characters, and the whole language is in a separate `guide` tool that Claude didn't open in any of these sessions. The description also tells Claude to draw first and look later. If it guesses a column wrong, the reply says what the file holds and the second try works.
- The picture is on screen after about 2.4 seconds, and the rest is Claude writing its answer.
- With the other tools, Claude opened the finished picture to check it, and often fixed something. Etch's reply has the numbers in it, so Claude never needed to look.
- Every chart showed the right data. I haven't done this with complex charts yet.
- These are well-known data files, and Claude knows some of their columns by heart. So I made up six more in [unseen](unseen), like a gym log and a list of support tickets, and asked a plain question about each, twice. Etch took a median of 9.5 seconds there, with the picture up after about 4. I haven't run the other tools on them.

## Writing and drawing the chart

These numbers leave the rest of the session out.

| | Wall time | Tokens per picture | Correct charts |
|---|---:|---:|---:|
| **Etch** | **0.05 s** | **20** | **72 of 72** |
| Plotly Express | 0.91 s | 86 | **72 of 72** |
| seaborn | 1.9 s | 87 | **72 of 72** |
| Vega-Lite | 0.91 s | 105 | 55 of 72 |

Models already know the other three. For Etch they first read its description, about 900 tokens, and these numbers leave that out.

## Wall time

Milliseconds from starting the command to having the file, median of three runs. The table above has each tool's median over the pictures it can draw. A dash means the tool doesn't have that chart built in, or I didn't try it.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/times-dark.png"><img width="100%" alt="Seconds for each picture by tool: Etch stays under 0.06 except for one at 0.29, the others take 0.2 to 2.1" src="../docs/pictures/times-light.png"></picture>

| | Etch | seaborn | Plotly | Altair | plotnine | Observable Plot | Vega-Lite | Mermaid | D2 | Graphviz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Lines | 52 | 1847 | 860 | 821 | 1326 | 869 | 806 | – | – | – |
| Histograms | 42 | 1898 | 885 | 870 | 2149 | 935 | 964 | – | – | – |
| Averages of 200k rows | 289 | 1861 | 957 | 928 | 1562 | 1104 | 1321 | – | – | – |
| Sorted bars | 54 | 1877 | 899 | 855 | 1549 | 878 | 888 | – | – | – |
| Sequence diagram | 41 | – | – | – | – | – | – | 1559 | 209 | – |
| Flame graph | 44 | – | 985 | – | – | – | – | – | – | – |
| Treemap | 52 | – | 942 | – | – | – | – | – | – | – |
| Labelled bubbles | 54 | 2036 | 880 | 938 | 1556 | 934 | 1081 | – | – | – |
| Heatmap | 50 | 1861 | 932 | 847 | 1697 | 1003 | 922 | – | – | – |
| Network | 47 | – | – | – | – | – | – | – | – | 437 |
| Annotated lines | 51 | 1825 | 925 | 889 | 1362 | 895 | 809 | – | – | – |
| Service diagram | 45 | – | – | – | – | – | – | 1733 | 229 | 384 |
| Weather ring | 57 | – | 897 | 838 | – | – | 769 | – | – | – |

- Most of the time for the other tools is Python, Node or a browser starting up. They'd be a lot closer in a notebook that's already running, and I didn't measure that.
- Etch, Plotly and Altair write a page your browser still has to load. That isn't counted for any of them.
- Other programs were running at the time, which is why these are medians.

## Tokens

Tokens to write each chart, leaving out imports and saving, counted with `o200k_base`. The simplest pictures come first, going by how many tokens the other tools need.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/tokens-dark.png"><img width="100%" alt="Tokens for each picture, Etch against the range of the other tools" src="../docs/pictures/tokens-light.png"></picture>

| | Etch | seaborn | Plotly | Altair | plotnine | Observable Plot | Vega-Lite | Mermaid | D2 | Graphviz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Lines | 12 | 27 | 28 | 33 | 31 | 42 | 46 | – | – | – |
| Histograms | 18 | 22 | 25 | 36 | 31 | 38 | 45 | – | – | – |
| Averages of 200k rows | 17 | 55 | 56 | 60 | 59 | 52 | 48 | – | – | – |
| Sorted bars | 35 | 44 | 48 | 56 | 67 | 74 | 111 | – | – | – |
| Sequence diagram | 62 | – | – | – | – | – | – | 66 | 62 | – |
| Flame graph | 18 | – | 67 | – | – | – | – | – | – | – |
| Treemap | 12 | – | 70 | – | – | – | – | – | – | – |
| Labelled bubbles | 28 | 78 | 53 | 70 | 54 | 105 | 112 | – | – | – |
| Heatmap | 22 | 49 | 47 | 67 | 86 | 123 | 99 | – | – | – |
| Network | 13 | – | – | – | – | – | – | – | – | 92 |
| Annotated lines | 38 | 93 | 74 | 123 | 110 | 138 | 146 | – | – | – |
| Service diagram | 116 | – | – | – | – | – | – | 119 | 106 | 143 |
| Weather ring | 31 | – | 99 | 122 | – | – | 141 | – | – | – |

Etch doesn't save anything on diagrams you type out yourself, where D2 is as short or shorter. Putting the same calls in a JSON file makes it worse, since the sign-in example takes 159 tokens that way.

Claude wrote these while working on Etch, so they may lean its way. The token counts in the first table come from the accuracy test instead, and include imports.

## Accuracy

Claude Sonnet and Haiku each answered 12 questions three times per tool, like "the median body mass for each species, side by side for male and female". They saw the first few rows of each file, and got one retry if the tool gave an error. A script then compared the numbers in each chart with answers worked out in pandas.

| | Sonnet | Haiku |
|---|---:|---:|
| Etch | 36 of 36 | 36 of 36 |
| Plotly Express | 36 of 36 | 36 of 36 |
| seaborn | 36 of 36 | 36 of 36 |
| Vega-Lite | 29 of 36 | 26 of 36 |

- Etch had more than one go at this. It got 70 the first time, then 68 and 71 while I was changing it, and 72 on the version that's here now. The other three only ran once, and since I fixed Etch using these same questions, new ones would be a harder test.
- Most of Etch's misses came from `price/first(price)*100`, which divided every line by the first price in the file instead of its own. A line now uses its own first price. A column made with `set` still goes by the whole file unless you add `by=symbol`, and Etch's reply now says so.
- Ten of Vega-Lite's 17 misses are time zones. It reads `2012-01-01` as UTC, which is still 2011 in New York. With the computer set to UTC it gets 65.
- 12 questions isn't enough to tell 70 from 72.
- The script only checks numbers. It doesn't look at labels or whether the chart is any good to read.

## Running it

Set `TOOLS` to a folder with these in it. The paths in `run.mjs` are for Windows.

- `py`, a Python environment with altair, plotly, pandas, seaborn, plotnine and tiktoken
- `js`, with @observablehq/plot, jsdom, d3, vega, vega-lite and @mermaid-js/mermaid-cli installed
- `bin`, with vl-convert 1.9.0 in `vl`, D2 0.12.1, and Graphviz 16.1.3 in `gv`

```
export TOOLS=C:/path/to/tools
node bench/run.mjs draw && node bench/run.mjs time     # about 6 minutes, pictures go to out/bench
python bench/report.py
python bench/agent.py 3 sonnet                         # uses your Claude plan
python bench/e2e.py run 3 opus                         # 36 whole sessions, about $5 at list prices on your Claude plan
```

The charts on this page are drawn by Etch from `results.csv` and `pictures.csv`. `results.csv` comes from `e2e.py`, and `pictures.csv` from `run.mjs`. Update those and run `bun docs/pictures/make.mjs compare tokens times`.
