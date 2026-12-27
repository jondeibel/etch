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

## Examples

<table>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/gapminder-dark.png"><img alt="Bubbles of 62 countries: the fewer children, the longer the life expectancy" src="docs/pictures/gapminder-light.png"></picture>

```
dot x=fertility y=life_expect size=pop color=cluster label=country where year=2005
```

</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/stocks-dark.png"><img alt="Five share prices from 2000 to 2010 with the 2008 crash marked" src="docs/pictures/stocks-light.png"></picture>

```
line x=date y=price color=symbol
note "The crash" x=2008-09..2009-03
```

</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/services-dark.png"><img alt="Thirteen services in layers, joined by arrows as thick as their traffic" src="docs/pictures/services-light.png"></picture>

```
services box layers color=team label=name
calls arrow size=rps label=rps
```

</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/login-dark.png"><img alt="Sequence diagram of a sign-in between browser, API, database and session store" src="docs/pictures/login-light.png"></picture>

```
calls arrow rail label=what
```

</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/profile-dark.png"><img alt="Flame graph with the wait for the database picked out" src="docs/pictures/profile-light.png"></picture>

```
frames box tree size=total label=name
note "Waiting on the database" where name~wait
```

</td>
<td width="50%" valign="top">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/weather-dark.png"><img alt="Four rings, one for each year, with a bar for every day from its low to its high" src="docs/pictures/weather-light.png"></picture>

```
bar polar=year x=date y=temp_min..temp_max color=temp_max each=year(date)
```

</td>
</tr>
</table>

Titles are left out of the code here, and so are the region names in the first one. The full versions are in [make.mjs](docs/pictures/make.mjs).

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

## Speed, tokens and accuracy

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/compare-dark.png"><img width="760" alt="Etch takes 0.08 seconds and 23 tokens per picture and gets 70 of 72 right; Plotly 1.5, 86 and 72; seaborn 3.3, 87 and 72; Vega-Lite 1.5, 105 and 55" src="docs/pictures/compare-light.png"></picture>

I timed Etch against nine other tools, and had two Claude models answer the same 12 questions with four of them. Etch was the fastest and took the fewest tokens to write, but Plotly and seaborn got every chart right and Etch missed two. An agent also has to read Etch's 5,300-token guide first. [Details and caveats](bench/README.md)

## Working on it

```
blood test core                # also data, app, place, geo
bun page/build.mjs             # after changing page/
bun page/check/check.mjs       # browser tests, also host.mjs and live.mjs
bun docs/pictures/make.mjs     # redraw the pictures above
```

[DESIGN.md](DESIGN.md) explains how the pieces fit together.
