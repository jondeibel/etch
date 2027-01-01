# Benchmark

**None of these numbers were measured on 0.2.0.** They come from an older build of December 29, 2026, and a lot has changed since. What matters most here is that Claude now gets a picture of Etch's finished page and looks at it before it answers, as it did with the other tools. That takes extra time and tokens. The descriptions of Etch's tools, its guide and its replies are different too. I haven't run the comparison again.

With that older build, Claude Opus 5.6 made simple charts in about a third of the time it took with the other tools, and wrote less than half as many tokens. Etch used more tokens in all than seaborn and Vega-Lite, and with 200,000 rows its head start in drawing was gone. I ran this on Windows 11 with a Ryzen 7 7800X3D. "Etch" below always means that build.

## From question to chart

<picture><source media="(max-width: 500px) and (prefers-color-scheme: dark)" srcset="../docs/pictures/compare-phone-dark.png"><source media="(max-width: 500px)" srcset="../docs/pictures/compare-phone-light.png"><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/compare-dark.png"><img width="100%" alt="The chart is made after 4.6 seconds with Etch, 13.5 with seaborn, 14.3 with Vega-Lite and 15.0 with Plotly, and the answer is finished after 7.6, 18.8, 18.2 and 30.4. Claude writes 790 tokens with Etch, 1,914 with Vega-Lite, 1,644 with seaborn and 2,272 with Plotly" src="../docs/pictures/compare-light.png"></picture>

Each session started fresh in Claude Code with Opus 5.6, in an empty folder outside any project, with a data file and a question like "show me a line chart of the price over time for each symbol". Each session was told which tool to use, where to find it and, except for Etch, what file to save. Etch also had its skill, because `npx etch-viz` installs it, and its tool description tells Claude not to open the finished chart. Claude saw the skill's short description but didn't open the skill in any session, so these numbers don't show what it does. No memory, personal instructions or project went in, though Claude Code tells every session the account's email address and the folder it is in. These are medians of nine sessions per tool, over three simple charts.

| | Chart done, s | Answer done, s | Requests | Tokens written | Tokens in and out | List price |
|---|---:|---:|---:|---:|---:|---:|
| **Etch** | 4.6 | 7.6 | 3 | 790 | 44,552 | $0.072 |
| seaborn | 13.5 | 18.8 | 4 | 1,644 | 42,285 | $0.084 |
| Vega-Lite | 14.3 | 18.2 | 3 | 1,914 | 32,367 | $0.092 |
| Plotly Express | 15.0 | 30.4 | 5 | 2,272 | 56,520 | $0.104 |

- Both times start with the question. The chart is done when its last version is on the disk, and the answer when Claude has stopped writing.
- The time to the finished answer isn't quite a fair race. In all 27 sessions with the other tools Claude opened its finished picture and looked at it, and with Plotly it first had to save a second one it could open. In 7 of them it then made the chart again, which counts in both times. Claude never looked at Etch's picture before it answered. Worked out from the recordings, the answers without the looking would have taken about 16.2 seconds with seaborn, 17.5 with Vega-Lite and 17.6 with Plotly.
- The questions only ask for simple charts: lines, histograms and sorted bars. This doesn't say how the tools compare on pages with several parts or on drawings.
- Tokens in and out adds up every request in the session, so anything Claude has already read counts again each time. That's where Etch does worse: its sessions start with about 5,800 tokens more, and those are read with every request. About 2,000 are the descriptions of Etch's tools. The other 3,700 or so are Claude Code's own tool for skills, with a list of all the skills it comes with. The sessions with the other tools ran without that one.
- More than 80% of what Claude read came from Anthropic's cache, which costs a twentieth. The first Etch session found less there and cost $0.146, the most of all 36, so a single chart in a new session can cost more with Etch.
- The description of Etch's tool tells Claude to ask for the numbers first and then draw, so a question about data takes two calls to Etch.
- Claude looked through all 36 charts afterwards. Each one shows what was asked for, and the figures written on them agree between the tools. Etch's three line charts say Apple gained or rose the most, which is true in percent, but they show dollars, where Google gained more.
- These are well-known data files, and Claude knows some of their columns by heart. So there are six made-up ones in [unseen](unseen), like a gym log and a list of support tickets, with a plain question about each. Etch took a median of 11 seconds over 12 sessions there, and the main figures in its answers match the files. The other tools haven't been run on them.
- The four tools took each question side by side. The computer was 2 to 14% busy meanwhile, with the sessions included.

The same sessions by question, with medians of three:

| | Chart done, s | Answer done, s | Requests | Tokens written | Tokens in and out | List price |
|---|---:|---:|---:|---:|---:|---:|
| Lines, Etch | 4.1 | 7.6 | 3 | 716 | 44,552 | $0.070 |
| Lines, seaborn | 20.8 | 33.8 | 4 | 1,706 | 40,765 | $0.084 |
| Lines, Vega-Lite | 14.8 | 19.5 | 3 | 1,914 | 31,962 | $0.100 |
| Lines, Plotly Express | 13.5 | 25.9 | 4 | 1,979 | 40,735 | $0.095 |
| Histograms, Etch | 4.8 | 7.4 | 3 | 777 | 45,989 | $0.077 |
| Histograms, seaborn | 13.7 | 18.8 | 4 | 1,684 | 41,247 | $0.082 |
| Histograms, Vega-Lite | 18.0 | 21.6 | 4 | 2,261 | 46,837 | $0.114 |
| Histograms, Plotly Express | 27.5 | 34.9 | 5 | 3,060 | 58,337 | $0.130 |
| Sorted bars, Etch | 5.1 | 8.3 | 3 | 871 | 44,404 | $0.071 |
| Sorted bars, seaborn | 11.6 | 17.0 | 4 | 1,580 | 42,796 | $0.086 |
| Sorted bars, Vega-Lite | 13.1 | 16.8 | 3 | 1,873 | 32,367 | $0.089 |
| Sorted bars, Plotly Express | 13.8 | 24.2 | 5 | 1,989 | 53,564 | $0.091 |

The seaborn time for lines is too high. One of its three sessions waited 34 seconds for the model, and another paused for 8 seconds.

I improved Etch with these three questions before 0.1.0, so they suit it. I also tried three other questions once per tool. Etch wrote the least for one of them, and seaborn for the other two. These are the tokens Claude wrote and the price:

| | Etch | seaborn | Vega-Lite | Plotly Express |
|---|---:|---:|---:|---:|
| Scatter plot matrix | 5,190, $0.41 | 1,689, $0.11 | 4,573, $0.24 | 5,111, $0.24 |
| Fit with a confidence band | 3,259, $0.25 | 2,675, $0.14 | 4,320, $0.20 | 5,800, $0.25 |
| Longest dry spell each year | 1,208, $0.08 | 2,045, $0.09 | 2,266, $0.11 | 3,399, $0.14 |

With the three questions from above and every tool told not to look at its chart, in three sessions each, Etch used about 45,000 tokens in and out and the others about 30,000. The price was $0.076 with Etch and Vega-Lite, $0.068 with Plotly and $0.064 with seaborn. The computer was busy during these sessions, so I leave out their times.

Nine more Etch sessions with the same questions were recorded piece by piece to see where the time goes. Of 7.4 seconds on average, about 5.1 were the model thinking and writing, 1.7 were waiting for it to start, 0.5 were Claude Code starting and stopping, and 0.04 were Etch. Claude Code hands over the final answer in one piece, so the wait before that one is an estimate: I took it to be as long as the wait before.

## Writing and drawing the chart

These numbers leave the rest of the session out.

| | Wall time | Tokens per picture | Correct charts |
|---|---:|---:|---:|
| **Etch** | 0.10 s | 21 | **72 of 72** |
| Plotly Express | 0.96 s | 85 | **72 of 72** |
| seaborn | 2.0 s | 80 | **72 of 72** |
| Vega-Lite | 0.96 s | 107 | 56 of 72 |

Models already know the other three. For Etch they first read its description, about 1,140 tokens, and these numbers leave that out.

## Wall time

Milliseconds from starting the command to having the file, median of three runs. The table above has each tool's median over the pictures it can draw. A dash means the tool doesn't have that chart built in, or I didn't try it.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/times-dark.png"><img width="100%" alt="One dot for each picture and tool. All of the Etch dots but one are near 0.1 seconds, and the others lie between 0.2 and 2.6" src="../docs/pictures/times-light.png"></picture>

| | Etch | seaborn | Plotly | Altair | plotnine | Observable Plot | Vega-Lite | Mermaid | D2 | Graphviz |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Lines | 102 | 2252 | 900 | 1105 | 1475 | 1085 | 938 | – | – | – |
| Histograms | 75 | 2151 | 883 | 852 | 2582 | 941 | 968 | – | – | – |
| Averages of 200k rows | 905 | 1883 | 949 | 1069 | 1770 | 1167 | 1304 | – | – | – |
| Sorted bars | 97 | 2084 | 918 | 969 | 1577 | 1082 | 899 | – | – | – |
| Sequence diagram | 95 | – | – | – | – | – | – | 950 | 263 | – |
| Flame graph | 73 | – | 979 | – | – | – | – | – | – | – |
| Treemap | 76 | – | 1027 | – | – | – | – | – | – | – |
| Labelled bubbles | 81 | 1854 | 929 | 1087 | 1444 | 943 | 1213 | – | – | – |
| Heatmap | 92 | 1895 | 998 | 848 | 1951 | 1206 | 1152 | – | – | – |
| Network | 104 | – | – | – | – | – | – | – | – | 479 |
| Annotated lines | 105 | 1995 | 1046 | 840 | 1447 | 1193 | 879 | – | – | – |
| Service diagram | 60 | – | – | – | – | – | – | 1366 | 269 | 407 |
| Weather ring | 95 | – | 1114 | 1130 | – | – | 947 | – | – | – |

- Most of the time for the other tools is Python, Node or a browser starting up. They'd be a lot closer in a notebook that's already running, and I didn't measure that.
- Etch, Plotly and Altair write a page your browser still has to load. That isn't counted for any of them.
- With 200,000 rows Etch takes 0.9 seconds, about as long as Plotly.
- Other programs were running, which is why these are medians. The computer was about 12% busy and 27% at most, with the timed programs included.

## Tokens

Tokens to write each chart, leaving out imports and saving, counted with `o200k_base`. The simplest pictures come first, going by how many tokens the other tools need.

<picture><source media="(prefers-color-scheme: dark)" srcset="../docs/pictures/tokens-dark.png"><img width="100%" alt="Tokens for each picture, with a dot for Etch and a bar for the range of the others" src="../docs/pictures/tokens-light.png"></picture>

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

Etch doesn't save anything on diagrams you type out yourself, where D2 is as short or shorter. Putting the same calls in a JSON file makes it worse, since then every name is written out with quotes and keys.

Claude wrote these while working on Etch, so they may lean its way. The tokens per picture under "Writing and drawing the chart" come from the accuracy test instead, and include imports.

## Accuracy

This is from the same older build.

Claude Sonnet and Haiku each answered 12 questions three times per tool, like "the median body mass for each species, side by side for male and female". They saw the first few rows of each file, and got one retry if the tool gave an error. A script then compared the numbers in each chart with answers worked out in pandas.

| | Sonnet | Haiku |
|---|---:|---:|
| Etch | 36 of 36 | 36 of 36 |
| Plotly Express | 36 of 36 | 36 of 36 |
| seaborn | 36 of 36 | 36 of 36 |
| Vega-Lite | 30 of 36 | 26 of 36 |

- Etch was changed with the help of these same questions before 0.1.0. It got 70, 68 and 71 on the way to 72, so new questions would be a harder test.
- Fifteen of Vega-Lite's 16 misses are time zones. It reads `2012-01-01` as UTC, which is still 2011 in New York. With the computer set to UTC it gets 71.
- My instruction for Vega-Lite had the word `FILE` where the file's name goes, and in two rounds Haiku copied it. I put the names in before grading, since that says nothing about the charts.
- 12 questions isn't enough to tell 70 from 72.
- Etch had only the description of its tool here, without the skill.
- The script only checks numbers. It doesn't look at labels or whether the chart is any good to read.

## Running it

Set `TOOLS` to a folder with these in it. The paths in `run.mjs` are for Windows.

- `py`, a Python environment with altair, plotly, pandas, seaborn, plotnine and tiktoken
- `js`, with @observablehq/plot, jsdom, d3, vega, vega-lite and @mermaid-js/mermaid-cli installed
- `bin`, with vl-convert 1.9.0 in `vl`, D2 0.12.1, and Graphviz 16.1.3 in `gv`

```
export TOOLS=C:/path/to/tools
node bench/run.mjs draw && node bench/run.mjs time     # about 4 minutes, pictures go to out/bench
python bench/report.py
python bench/agent.py 3 sonnet                         # uses your Claude plan, haiku too
python bench/e2e.py run 3 claude-opus-5-6              # 36 whole sessions, uses your Claude plan
UNSEEN=1 E2E_OUT=out/unseen python bench/e2e.py run 2 claude-opus-5-6 Etch   # 12 more
```

`simple.py` is a quicker check of what a question costs with one build of Etch. Its two files in [simple](simple) are made up.

`e2e.py` counts every session in its folder, so empty `out/e2e` before a new run. `python bench/table.py out/e2e` prints the tables by tool and by question. To see where the time goes, add `STREAM=1 E2E_OUT=out/where` to a run and then use `python bench/where.py out/where`.

The charts on this page are drawn by Etch from `sessions.csv` and `pictures.csv`. `sessions.csv` is the one `table.py` writes into the folder of the sessions, and `pictures.csv` comes from `run.mjs`. The title of the first chart and the line under it are typed by hand in `gallery/made/compare.etch`, and so is its alt text in both READMEs, so check those against the new numbers. Update those and run `bun docs/pictures/make.mjs compare tokens times`.
