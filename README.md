# Etch

Turns any data into an interactive picture from a few short lines. The person gets the picture. The agent gets the facts in it as text, so it can check its work without looking.

```
etch gapminder.json "dot x=fertility y=life_expect size=pop color=cluster label=country play=year" -o page.html
```

A public package would be called `etch-viz`, because `etch` is taken on npm, PyPI and crates.

There are no chart types. Nine marks (`dot bar line area box cell arrow text rule`) combine with keys (`x= color= each= in= play=`) and places (`layers web tree pack map rail`), so charts, networks, treemaps, sequence diagrams, schemas, boards and maps are all written the same way.

## What it draws

Each picture is drawn by the lines under it. Most also got a title, and the first got names for its regions. On the page itself you can hover, zoom, filter and switch between views.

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

`bun docs/pictures/make.mjs` draws them again.

## How it compares

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/compare-dark.png"><img width="760" alt="Etch takes 0.08 seconds and 23 tokens per picture and gets 70 of 72 right; Plotly 1.5, 86 and 72; seaborn 3.3, 87 and 72; Vega-Lite 1.5, 105 and 55" src="docs/pictures/compare-light.png"></picture>

Against six chart tools and three diagram tools drawing the same pictures, Etch is the fastest and needs the fewest tokens for charts. Plotly and seaborn are still ahead on accuracy with a small model. [The numbers, and how they were measured](bench/README.md).

## Try it

From this folder, in Git Bash:

```
out/etch.exe gallery/data/gapminder.json                  # what the data holds, and a first picture to try
out/etch.exe gallery/data/miserables.json "box web color=group" -o out/page.html
out/etch.exe guide                                        # the whole language on one page
```

Data can be CSV, JSON, YAML, TOML, XML, a log, a Markdown table, Mermaid, DOT, `a -> b: label` lines, or a performance profile. Give several files with commas between them.

## Live data

The word `live` makes a picture follow its files: it looks for new rows by itself, the scales move on, the lines grow at their tips and the latest values stand beside them.

```
data: C:/runs/*.jsonl
spec: live line x=step y=loss color=file
```

`live` alone starts with a picture that suits the data; for training logs that is every measure step by step, with a line for each run. A run that starts later joins in when its file fits the pattern. It reads JSON lines, CSV and the logs that Hugging Face, Keras, Lightning, nanoGPT and most hand-written loops print. Anything else can be followed by having a command append to a file.

The picture asks for news through the agent's session, about once a second while something changes and less often when nothing does, and only while it is on screen. If that session has ended it says so, and goes on after the next message in the thread. A click on the line under the title holds it still.

## Stories

Lines that start with `>` are steps of a story, played one after the other:

```
line x=date y=price color=symbol
> "Google left the others behind" focus=GOOG
> "The crash halved it" focus=GOOG where date>=2007
```

## Changing a picture

Every answer an agent gets ends with the picture's name, such as `#k3f9`. The next call can name it and send only what changes:

```
data: #k3f9
spec: where region=Europe
      style night
```

The rest stays as it was. `etch guide` has every kind of change.

To know a picture again after T3 Code restarts the server, Etch keeps the last 400 specs in `%LOCALAPPDATA%\etch` (`~/.cache/etch` elsewhere), with the file path or the data that was written out in the call. Deleting that folder is safe: old pictures then can't be changed any more, only drawn anew.

## Profiles and questions

A profile opens as a flame graph: `.cpuprofile` files (Node, Bun, Chrome), Chrome traces, samply and Firefox profiles (`.json.gz` too), speedscope and collapsed stacks. Click a box to zoom in, Escape to come back.

```
out/etch.exe app.cpuprofile "frames box tree size=total label=name
note \"Parsing is half the work\" where name~parse|lex" -o out/page.html
```

A `note` lights what it is about, on any picture, and Etch works out the figure beside the words. An agent answers a question about an open picture by sending only the note. It is made of the same pieces as every other line:

```
note "{region} peaks at {y}" by=region where y=max(y)
> "How we get to lineup" note where above(name=lineup)
note "Strong and thirsty" box where power>190
note "Halved" where date=2007-10 to date=2008-11
note "Nobody gets here" x=150..230 y=30..45
``` samply saves names only with `--unstable-presymbolicate`, in a `.syms.json` file beside the profile, which Etch reads along with it.

## In T3 Code

T3 Code starts `out/etch.exe mcp` as the MCP server `etch`, for every new session. To remove it, delete `etch` from the MCP servers in T3 Code's settings. Nothing in T3 Code itself was changed.

The server runs on this computer and sends nothing out.

## Build and test

```
. ./env.sh                                  # where Blood lives on this computer
bun page/build.mjs                          # only after changing page/
blood build app.main -o out/etch_new.exe    # then replace out/etch.exe with it
blood test core                             # also data, app, place, geo
bun page/check/check.mjs                    # the page in a real browser
bun page/check/host.mjs                     # the page inside a host like T3 Code
bun page/check/live.mjs                     # live pictures, with files that grow meanwhile
```

`DESIGN.md` has the rules each part follows.
