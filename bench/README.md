# Benchmark

Etch is fast and short to write, but Plotly and seaborn were more accurate. I ran this on 27 December 2026, on Windows 11 with a Ryzen 7 7800X3D.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/compare-dark.png"><img width="100%" alt="Etch takes 0.08 seconds and 23 tokens per picture and gets 70 of 72 right; Plotly 1.5, 86 and 72; seaborn 3.3, 87 and 72; Vega-Lite 1.5, 105 and 55" src="../docs/pictures/compare-light.png"></picture>

| | Wall time | Tokens per picture | Correct charts |
|---|---:|---:|---:|
| **Etch** | **0.08 s** | **23** | 70 of 72 |
| Plotly Express | 1.5 s | 86 | **72 of 72** |
| seaborn | 3.3 s | 87 | **72 of 72** |
| Vega-Lite | 1.5 s | 105 | 55 of 72 |

Models already know the other three, but they have to read Etch's 5,300-token guide first. It takes about 85 charts in one conversation to make that back, if you count input and output tokens the same.

## Wall time

Milliseconds from starting the command to having the file, median of three runs. A dash means the tool doesn't have that chart built in, or I didn't try it.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/times-dark.png"><img width="100%" alt="Seconds for each picture by tool: Etch stays under 0.1 except for one at 0.46, the others take 0.3 to 4.3" src="../docs/pictures/times-light.png"></picture>

| | Etch | seaborn | Plotly | Altair | plotnine | Observable Plot | Vega-Lite | Mermaid | D2 | Graphviz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sorted bars | 89 | 2783 | 1539 | 1334 | 2428 | 1347 | 1262 | – | – | – |
| Lines | 84 | 3176 | 1440 | 1391 | 2912 | 1425 | 1385 | – | – | – |
| Labelled bubbles | 83 | 3313 | 1522 | 1491 | 2598 | 1491 | 1728 | – | – | – |
| Heatmap | 71 | 3910 | 1823 | 1497 | 3006 | 1549 | 1457 | – | – | – |
| Histograms | 70 | 3768 | 1808 | 1858 | 4291 | 1520 | 1487 | – | – | – |
| Treemap | 82 | – | 1529 | – | – | – | – | – | – | – |
| Network | 71 | – | – | – | – | – | – | – | – | 830 |
| Sequence diagram | 64 | – | – | – | – | – | – | 2742 | 356 | – |
| Service diagram | 73 | – | – | – | – | – | – | 2753 | 337 | 888 |
| Averages of 200,000 rows | 457 | 3630 | 1637 | 1451 | 2366 | 1966 | 1754 | – | – | – |

- Most of the time for the other tools is Python, Node or a browser starting up. They'd be a lot closer in a notebook that's already running, and I didn't measure that.
- Etch, Plotly and Altair write a page your browser still has to load. That isn't counted for any of them.
- Other programs were running at the time, and a few single runs took several times longer than the rest. That's why these are medians.

## Tokens

Tokens to write each chart, leaving out imports and saving, counted with `o200k_base`.

| | Etch | seaborn | Plotly | Altair | plotnine | Observable Plot | Vega-Lite | Mermaid | D2 | Graphviz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sorted bars | 35 | 44 | 48 | 56 | 67 | 74 | 111 | – | – | – |
| Lines | 12 | 27 | 28 | 33 | 31 | 42 | 46 | – | – | – |
| Labelled bubbles | 28 | 78 | 53 | 70 | 54 | 105 | 112 | – | – | – |
| Heatmap | 22 | 49 | 47 | 67 | 86 | 123 | 99 | – | – | – |
| Histograms | 18 | 22 | 25 | 36 | 31 | 38 | 45 | – | – | – |
| Treemap | 12 | – | 70 | – | – | – | – | – | – | – |
| Network | 13 | – | – | – | – | – | – | – | – | 92 |
| Sequence diagram | 62 | – | – | – | – | – | – | 66 | 62 | – |
| Service diagram | 116 | – | – | – | – | – | – | 119 | 106 | 143 |
| Averages of 200,000 rows | 17 | 55 | 56 | 60 | 59 | 52 | 48 | – | – | – |

Etch doesn't save anything on diagrams you type out yourself, where D2 is as short or shorter.

Claude wrote these while working on Etch, so they may lean its way. The token counts in the first table come from the accuracy test instead, and include imports.

## Accuracy

Claude Sonnet and Haiku each answered 12 questions three times per tool, like "the median body mass for each species, side by side for male and female". They saw the first few rows of each file, and got one retry if the tool gave an error. A script then compared the numbers in each chart with answers worked out in pandas.

| | Sonnet | Haiku |
|---|---:|---:|
| Etch | 36 of 36 (35 first time) | 34 of 36 |
| Plotly Express | 36 of 36 | 36 of 36 |
| seaborn | 36 of 36 | 36 of 36 |
| Vega-Lite | 29 of 36 | 26 of 36 |

- Both Etch misses are the same bug. `y=price/first(price)*100 color=symbol` divided every line by the first price in the file instead of its own first price, and Etch still said `OK`. That's fixed now, and the scores above are from before the fix.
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
```

The charts on this page are drawn by Etch from `results.csv` and `pictures.csv`. Update those and run `bun docs/pictures/make.mjs compare times`.
