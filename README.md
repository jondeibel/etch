# Etch

Etch draws charts and diagrams from a line or two of text. I built it so coding agents could show me things without writing a page of HTML every time, and it works fine by hand too.

You give it a data file and say what goes where, and it writes an interactive HTML page. It also prints the main numbers in the picture, so an agent can check its work without looking at a screenshot.

```
$ etch stocks.csv "line x=date y=price color=symbol" -o page.html
OK
drew 5 lines from 560 rows of stocks
GOOG: $102.37 in Aug 2004 to $560.19 in Mar 2010, up 447%; peak $707 in Oct 2007.
...
```

## Speed and tokens

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/compare-dark.png"><img width="100%" alt="From a question to a finished chart, Etch takes 5 seconds, writes 439 tokens and uses 23,572 in all; seaborn 19, 1,875 and 46,383; Vega-Lite 22, 2,417 and 48,790; Plotly 24, 2,378 and 48,549" src="docs/pictures/compare-light.png"></picture>

I gave Claude Opus the same plain questions with four different tools and counted everything up to the finished chart. With Etch it took about 5 seconds instead of 19 to 24, wrote about a quarter of the tokens and used half as many in all. That's three simple charts, each done three times per tool, on well-known data files. On six files Claude had never seen, Etch took about 9.5 seconds, and I haven't timed the other tools on those yet.

Drawing the picture is a small part of that time. It takes Etch about 0.05 seconds, seaborn 1.9, and Plotly and Vega-Lite 0.9.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/tokens-dark.png"><img width="100%" alt="Tokens for 13 pictures from a plain line chart to a year of weather in a ring: Etch needs 12 to 38 for every chart, and the other tools 22 to 146" src="docs/pictures/tokens-light.png"></picture>

This one is only the code for the chart, for 13 pictures against nine other tools. Each orange bar runs from the shortest tool to the longest. The harder the chart, the more Etch saves. Diagrams you type out yourself are the exception, and there it's about the same as Mermaid and D2.

In a separate accuracy test, Etch, Plotly and seaborn got all 72 charts right, and Vega-Lite got 55. Etch got 70 the first time, and I fixed what the test turned up before running it again. [How I tested](bench/README.md)

## Examples

The code above each picture is all it took to draw it.

Every bubble is a country in [countries.csv](gallery/made/countries.csv), sized by population.

```
"Smaller families, longer lives"
dot x=fertility y=life_expect size=pop color=region label=country where year=2005
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/gapminder-dark.png"><img width="100%" alt="Bubbles of 62 countries: the fewer children, the longer the life expectancy" src="docs/pictures/gapminder-light.png"></picture>

A note marks part of a chart. This one is on [stocks.csv](gallery/data/stocks.csv).

```
"The 2008 crash hit all five"
line x=date y=price color=symbol
note "The crash" x=2008-09..2009-03
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/stocks-dark.png"><img width="100%" alt="Five share prices from 2000 to 2010 with the 2008 crash marked" src="docs/pictures/stocks-light.png"></picture>

Diagrams work the same way. [shop.json](gallery/made/shop.json) has a list of services and a list of calls between them, and Etch works out the layout.

```
services box layers color=team label=name
calls arrow size=rps label=rps
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/services-dark.png"><img width="100%" alt="Thirteen services in layers, joined by bands as wide as their traffic" src="docs/pictures/services-light.png"></picture>

Sequence diagrams don't need a file. You type out the calls, then say how to draw them, and it comes to about as many tokens as Mermaid.

```
Browser -> API: POST /login
API -> Database: find user by email
Database -> API: user row
API -> API: check password hash
API -> Session store: create session
Session store -> API: session id
API -> Browser: 200 + cookie
```
```
"What happens when you sign in"
arrow rail label=label
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/login-dark.png"><img width="100%" alt="Sequence diagram of a sign-in between browser, API, database and session store" src="docs/pictures/login-light.png"></picture>

CPU profiles open as flame graphs, and a note can point at the slow part. The samples are in [stacks.txt](gallery/made/stacks.txt).

```
"Where the time goes"
frames box tree size=total label=name
note "Waiting on the database" where name~wait
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/profile-dark.png"><img width="100%" alt="Flame graph with the wait for the database picked out" src="docs/pictures/profile-light.png"></picture>

`polar` wraps a chart into a circle. Each bar is one day in [seattle-weather.csv](gallery/data/seattle-weather.csv), from its low to its high.

```
"A year of Seattle weather"
bar polar=year x=date y=temp_min..temp_max color=temp_max where date=2015
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/weather-dark.png"><img width="100%" alt="A ring with a bar for every day of 2015 from its low to its high, longest and darkest in summer" src="docs/pictures/weather-light.png"></picture>

## Getting started

There's no download yet, so you'll need to build it with [Blood](https://github.com/anomalyco/blood) 0.0.23 and clang. `env.sh` has the paths from my Windows machine, so change those to yours first.

```
. ./env.sh
blood build app.main -o out/etch.exe
```

Then try it on the sample data.

```
out/etch.exe gallery/data/gapminder.json
out/etch.exe gallery/data/miserables.json "box web color=group" -o out/page.html
out/etch.exe guide
```

With only a file, Etch lists the columns and suggests a first picture. `guide` prints the whole language.

It reads CSV, JSON, YAML, TOML, XML, logs, Markdown tables, Mermaid, DOT and CPU profiles. You can pass several files with commas between them.

## Using it with an agent

`etch mcp` runs Etch as an MCP server over stdin and stdout. It runs locally and doesn't send your data anywhere.

If Codex keeps writing its own HTML charts instead of using Etch, add this to `~/.codex/AGENTS.md`.

```
For charts and diagrams, call `mcp__etch__draw` first, without opening the data file. Use it instead of writing HTML, and don't add a second chart.
```

Each reply ends with a name for the picture, like `#k3f9`. To change that picture, the agent sends the name and only what's different.

```
data: #k3f9
spec: where region=Europe
```

Etch keeps the last 400 specs in `%LOCALAPPDATA%\etch` so this still works after a restart. If the data was pasted in rather than read from a file, it's saved there too.

## Other things it does

**Live files.** Add `live` and the picture updates as the file grows, which is handy for training runs. This needs an agent session to stay open.

```
live line x=step y=loss color=file
```

**Steps.** Lines starting with `>` turn a picture into a walkthrough you click through.

```
line x=date y=price color=symbol
> "Google left the others behind" focus=GOOG
> "The crash halved it" focus=GOOG where date>=2007
```

**Notes.** A note highlights part of the picture and works out the number for it.

```
note "Strong and thirsty" box where power>190
```

**Profiles.** Profiles from Node, Bun, Chrome, Firefox, samply and speedscope open as flame graphs. Record samply with `--unstable-presymbolicate`, otherwise function names are missing.

## Working on it

```
blood test core                # also data, app, place, geo
bun page/build.mjs             # after changing page/
bun page/check/check.mjs       # browser tests, also host.mjs and live.mjs
bun docs/pictures/make.mjs     # redraw the pictures above
```

[DESIGN.md](DESIGN.md) explains how the pieces fit together.

## License

[MIT](LICENSE). The sample data in `gallery/data` comes from other people, so check where it's from before you reuse it.
