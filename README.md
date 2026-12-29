# Etch

Etch lets coding agents show you things. An agent writes a few lines of text, and you get a chart, a page of charts or a labelled drawing that you can hover, filter and play. I built it so agents didn't have to write a page of HTML every time, and it works fine by hand too.

You give it a data file and say what goes where. This one is [US jobs from 2006 to 2015](gallery/data/us-employment.csv).

```
"Construction lost three in ten jobs, and schools and hospitals kept hiring" "Construction fell to **71%** of its 2006 jobs, and was back at 87% by the end of 2015"
def since2006(jobs) = jobs/first(jobs)*100
line x=month y=since2006(construction),since2006(manufacturing),since2006(education_and_health_services) color=field "US jobs" "January 2006 = 100%"
note red "The crash" x=2008-09..2009-06
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/jobs-dark.png"><img width="100%" alt="Jobs in US construction, manufacturing, and education and health, against January 2006. Construction falls to 71% in the crash and is back at 87% by the end of 2015" src="docs/pictures/jobs-light.png"></picture>

Etch also answers with the main numbers in the picture, so an agent can check its work without looking at a screenshot.

## Install

```
npx etch-viz
```

That works on Windows, on Macs with Apple Silicon and on Linux. It needs [Node](https://nodejs.org) 22.20 or newer to run once, and Etch itself doesn't need Node after that. It finds the coding agents you have, connects Etch to each of them and adds a skill so they know when to use it. Start a new session and ask for a chart.

It knows Claude Code, Claude Desktop, Codex, Cursor, OpenCode, Gemini CLI, GitHub Copilot CLI, VS Code, Windsurf, Zed, Cline, Amp, Goose, Kilo Code, Kiro, Junie, Pi and [a few more](https://github.com/neondatabase/add-mcp#supported-agents). To pick one yourself, use `npx etch-viz --agent codex`.

For anything else, including T3 Code, add an MCP server with the command below, and `npx skills add jondeibel/etch -g` for the skill.

| | Command | Argument |
|---|---|---|
| Mac and Linux | `~/.etch/etch`, written out in full | `mcp` |
| Windows | `C:\Users\YOU\.etch\etch.exe` | `mcp` |

Some agents can show the picture right in the chat. In a terminal you get a link that opens it in your browser.

**Updates.** Etch looks for a new version about once a day when an agent starts it, and the new one is there the next time. To get it right away, run `~/.etch/etch update` on Mac and Linux or `& "$HOME\.etch\etch.exe" update` in PowerShell. Only `npx etch-viz` also updates the skill that tells your agents how to use Etch, so run it again after a big release such as 0.2.0. Set `ETCH_NO_UPDATE=1` if you'd rather update by hand.

**Removing it.** `npx etch-viz remove` takes it out of every agent and deletes it.

## What it can draw

The text above each picture is what an agent or you would write, with the drawings themselves shortened. All of the data below is made up.

### A page that answers a question

A page can have big numbers, notes, tables and more charts next to the first one. Charts side by side share an axis when they show the same thing, so the bars here line up with the rows and columns of the grid. The data is in [ferry.csv](gallery/made/ferry.csv).

```
"The Friday evening ferry is full, and most others have room" "How many of the seats are taken, by day and hour"
stat red "{sum(passengers)/sum(seats)*100:.0f}%" "Friday at 6 pm" where weekday(sailing)=Fri and hour(sailing)=18
stat "{sum(passengers)/sum(seats)*100:.0f}%" "Monday to Thursday at 6 pm" where weekday(sailing)=Mon,Tue,Wed,Thu and hour(sailing)=18
stat "{sum(passengers)/sum(seats)*100:.0f}%" "All sailings"
cell x=hour(sailing) y=weekday(sailing) color=sum(passengers)/sum(seats)*100
part above
bar x=hour(sailing) y=sum(passengers)
part beside
bar y=weekday(sailing) x=sum(passengers)
part "Friday pulls away in the afternoon" "Passengers on each sailing, on average"
line x=hour(sailing) y=avg(passengers) color=if(weekday(sailing)=Fri,"Friday","Monday to Thursday") Friday=red where weekday(sailing)!=Sat,Sun
rule y=240 "240 seats"
foot "Made-up crossings in September 2026"
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/ferry-dark.png"><img width="100%" alt="A grid of days and hours with the Friday evening sailings darkest, bars with the sums along two sides, and a line chart where Friday reaches the 240 seats" src="docs/pictures/ferry-light.png"></picture>

### Your data on a drawing

Agents can draw the real thing in SVG and let Etch fill it in from a file. The five tanks here are plain outlines named T1 to T5. These lines put [cellar.csv](gallery/made/cellar.csv) on them, and the levels, colours and labels follow the data. The thermometers have a formula in the drawing itself. The whole text is in [cellar.etch](gallery/made/cellar.etch).

```
"T3 is too warm, and T2 has room for three quarters of it" "How full and how warm each tank is, with the 28° limit marked on every thermometer"
<svg viewBox="0 0 720 320">…</svg>
cellar shape at=tank full=litres/capacity color=wine Red=#9c2f4b White=#d8b13c label="{litres:,} l"
note red "Above the 28° limit" at=T3-heat
note "Room for {capacity-litres:,} l" at=T2
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/cellar-dark.png"><img width="100%" alt="Five wine tanks filled to their level, each with a thermometer. Tank T3 is above the 28 degree limit" src="docs/pictures/cellar-light.png"></picture>

A drawing can run through time as well. In the next one `play=clock` takes a pumped storage plant through a day, and the water, the pump, the sun and the words all come from [plant.csv](gallery/made/plant.csv). The text is in [plant.etch](gallery/made/plant.etch).

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/plant-dark.gif"><img width="100%" alt="A lake on a hill fills from a lower lake at night and at noon, and runs back down through a turbine in the evening" src="docs/pictures/plant-light.gif"></picture>

### Systems and steps

[shop.json](gallery/made/shop.json) has a list of services and a list of calls between them, and Etch works out the layout.

```
services box layers color=team label=name
calls arrow size=rps label=rps
```

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/services-dark.png"><img width="100%" alt="Thirteen services in layers, joined by bands as wide as their traffic" src="docs/pictures/services-light.png"></picture>

You don't need a file for something small. You type out the calls, then say how to draw them.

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

It also draws heatmaps, histograms, Sankey diagrams, treemaps, networks, timelines, schedules, maps and flame graphs. `etch guide` has them all.

## Speed and tokens

<picture><source media="(max-width: 500px) and (prefers-color-scheme: dark)" srcset="docs/pictures/compare-phone-dark.png"><source media="(max-width: 500px)" srcset="docs/pictures/compare-phone-light.png"><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/compare-dark.png"><img width="100%" alt="The chart is made after 4.6 seconds with Etch, 13.5 with seaborn, 14.3 with Vega-Lite and 15.0 with Plotly, and the answer is finished after 7.6, 18.8, 18.2 and 30.4. Claude writes 790 tokens with Etch, 1,914 with Vega-Lite, 1,644 with seaborn and 2,272 with Plotly" src="docs/pictures/compare-light.png"></picture>

I gave Claude Opus the same plain questions with four different tools. With Etch the chart was made after about 5 seconds instead of 14 to 15, and Claude wrote about 800 tokens instead of 1,600 to 2,300.

The finished answer took about 8 seconds instead of 18 to 30, but that isn't quite a fair race. With the other tools Claude opened its finished picture and looked at it every time before it answered. Etch was measured without that look, because its own instructions tell Claude not to open the chart. Without the looking, the others would have taken about 16 to 18 seconds.

Counting what Claude reads as well, Etch uses more tokens than seaborn and Vega-Lite, about 45,000 against 42,000 and 32,000. Plotly uses 57,000. At list prices a chart came to about $0.07, against $0.08 to $0.10 with the others. When I told all four not to look at their chart, in three sessions each, Etch used the most tokens, about 45,000 against 30,000, and was no longer the cheapest.

These are medians of nine sessions per tool, over three simple charts from well-known data files: lines, histograms and sorted bars. Etch's skill was installed, as `npx etch-viz` does it, but Claude never opened it. I improved Etch with these same three questions before 0.1.0, so they suit it. On a scatter plot matrix and a fit with a confidence band, tried once per tool, seaborn wrote fewer tokens and cost about half as much or less. I haven't compared the tools on whole pages or drawings. [How I tested](bench/README.md)

## Using it by hand

`npx etch-viz` puts the program in `~/.etch`, or you can take it from the [latest release](https://github.com/jondeibel/etch/releases/latest). Clone this repo for the sample data and try it on that.

```
etch gallery/data/gapminder.json
etch gallery/data/miserables.json "box web color=group" -o out/page.html
etch guide
```

With only a file, Etch lists the columns and suggests a first picture. `guide` prints the whole language.

It reads CSV, JSON, YAML, TOML, XML, logs, Markdown tables, Mermaid, DOT and CPU profiles. You can pass several files with commas between them.

## Using it with an agent

`etch mcp` runs Etch as an MCP server over stdin and stdout. It runs locally and doesn't send your data anywhere. The only thing it goes online for is a new version of itself.

If Codex keeps writing its own HTML charts instead of using Etch, add this to `~/.codex/AGENTS.md`.

```
For charts and diagrams, call `mcp__etch__draw` first, without opening the data file. Use it instead of writing HTML, and don't add a second chart.
```

Each reply ends with a name for the picture, like `#k3f9`. To change that picture, the agent sends the name and only what's different.

```
data: #k3f9
spec: where region=Europe
```

Etch keeps the last 400 specs in `%LOCALAPPDATA%\etch` on Windows and `~/.cache/etch` on Mac and Linux, so this still works after a restart. If the data was pasted in rather than read from a file, it's saved there too.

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

**Pages to send.** `-o page.html` writes a page that works anywhere and loads nothing from the web. It leaves out the folder your file is in and every column the picture doesn't show, and the reply says which columns those are. The values behind the marks you can see are still in there.

**Profiles.** Profiles from Node, Bun, Chrome, Firefox, samply and speedscope open as flame graphs. Record samply with `--unstable-presymbolicate`, otherwise function names are missing.

## Working on it

You'll need [Blood](https://github.com/anomalyco/blood) 0.0.23 and clang 16 or newer. `env.sh` looks for Blood in `~/.blood` and for clang on your `PATH`, and its first lines say what to set if yours are somewhere else.

```
. ./env.sh
blood build app.main -o out/etch.exe
```

```
blood test core                # also data, app and place, and geo with --all-reaching
bun page/build.mjs             # after changing page/
bun page/check/check.mjs       # browser tests, also host.mjs, live.mjs and silent.mjs
node setup/check.mjs out/etch.exe etch-windows-x64.exe   # installs, updates and removes it in an empty home folder, after npm ci
bun docs/pictures/make.mjs     # redraw the pictures above, with ffmpeg for the moving one
```

[DESIGN.md](DESIGN.md) explains how the pieces fit together.

Every push is built and tested on Linux, Mac and Windows. To release, put the new version in `app/update.blood`, `package.json` and `package-lock.json`, and its notes in `docs/releases`, then push a tag like `v0.2.0`. That builds the files and makes the release. The npm package is published by hand with `npm publish`, unless the workflow is set up as its trusted publisher.

## License

[MIT](LICENSE). The data in `gallery/made` is made up, apart from countries.csv, which is taken from gapminder.json. The data in `gallery/data` comes from other people, so check where it's from before you reuse it.
