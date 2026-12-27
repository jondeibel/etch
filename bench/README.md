# How Etch compares

Measured on 27 December 2026 on Windows 11 with a Ryzen 7 7800X3D. Three things count: how long a picture takes, how many tokens it takes to ask for it, and whether the numbers in it are right.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/compare-dark.png"><img width="760" alt="Etch takes 0.08 seconds and 23 tokens per picture and gets 70 of 72 right; Plotly 1.5, 86 and 72; seaborn 3.3, 87 and 72; Vega-Lite 1.5, 105 and 55" src="../docs/pictures/compare-light.png"></picture>

| | Wall time | Tokens per picture | Right after one fix |
|---|---:|---:|---:|
| **Etch** | **0.08 s** | **23** | 70 of 72 |
| Plotly Express | 1.5 s | 86 | **72 of 72** |
| seaborn | 3.3 s | 87 | **72 of 72** |
| Vega-Lite | 1.5 s | 105 | 55 of 72 |

Etch has to be explained first: its guide is 5,300 tokens, while models already know the others. Counting every token alike, that is paid back after about 85 pictures in one conversation.

## Wall time

From starting the command to the finished file, with nothing kept running between pictures. Median of three runs, in milliseconds. The pictures were the same for every tool; a dash means the tool has no such picture built in, or wasn't tried.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/times-dark.png"><img width="760" alt="Seconds for each picture by tool: Etch stays under 0.1 except for one at 0.46, the others take 0.3 to 4.3" src="../docs/pictures/times-light.png"></picture>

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

- Most of the others' time goes to starting Python, Node or a browser. In a notebook or a server that is already running they are much faster, and that wasn't measured.
- Etch, Plotly and Altair write a page that a browser still has to show. That time isn't in here for any of them.
- Other programs were running, and single runs varied by up to a few times. The gaps between Etch and the rest are larger than that.

## Tokens

What has to be written for the same picture, without imports and saving, counted with `o200k_base`.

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

For diagrams written out by hand there is no gain: D2 is as short or shorter.

These specs were written by hand by an agent working on Etch, so they may favour it. The tokens in the first table are what models wrote themselves in the accuracy test, imports included.

## Accuracy

Two models (Claude Sonnet and Haiku) got twelve plain questions, such as "the median body mass for each species, side by side for male and female", three times each. They saw the first rows of each file and nothing else. The numbers were then read back out of the finished picture and compared with answers worked out separately in pandas. A picture that failed with an error went back once.

| | Sonnet | Haiku |
|---|---:|---:|
| Etch | 36 of 36 (35 first time) | 34 of 36 |
| Plotly Express | 36 of 36 | 36 of 36 |
| seaborn | 36 of 36 | 36 of 36 |
| Vega-Lite | 29 of 36 | 26 of 36 |

- **Etch's two misses are the same mistake.** `y=price/first(price)*100 color=symbol` divides every line by the first price in the whole table, not by its own, and the reply says `OK`.
- **Ten of Vega-Lite's seventeen misses come from the time zone.** It reads `2012-01-01` as midnight in London, which is still 2011 in New York. On a computer set to UTC it gets 65 of 72.
- Twelve questions are too few to tell 70 from 72. They were easy enough that three of the four tools hardly miss.
- Only the numbers were checked, not the names beside them or how the picture looks.

## Run it again

Etch drew the charts on this page from `results.csv` and `pictures.csv`: `bun docs/pictures/make.mjs compare times`.

Put these in one folder and name it in `TOOLS`: a Python environment `py` (altair, plotly, pandas, seaborn, plotnine, tiktoken), a folder `js` with @observablehq/plot, jsdom, d3, vega, vega-lite and @mermaid-js/mermaid-cli, and in `bin` the downloads of vl-convert 1.9.0 (`vl`), D2 0.12.1 and Graphviz 16.1.3 (`gv`). The paths in `run.mjs` are for Windows.

```
export TOOLS=C:/path/to/tools
node bench/run.mjs draw && node bench/run.mjs time     # about 6 minutes; look at the pictures in out/bench too
python bench/report.py
python bench/agent.py 3 sonnet                         # asks a model through the `claude` command
```
