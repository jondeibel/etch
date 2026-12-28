# Etch

An agent points at any data and writes a few short lines. Etch answers in one call with an interactive picture for the person and a text check for the agent. The language has no chart types, only pieces that combine.

What it is judged on, in this order: correct, easy to understand, beautiful, wall time from question to picture, tokens.

## Parts

| Folder | Package | Owns |
|---|---|---|
| `data/` | `data` | Any CSV, JSON, YAML, TOML, XML, log, Markdown table or diagram text in, typed sets out |
| `place/` | `place` | Pure layout maths: treemap, layers, web, tree, ring, label fitting |
| `core/` | `core` | The language, scales, the engine, readability rules, the check, scene JSON |
| `app/` | `app` | Command line and MCP server |
| `geo/` | `geo` | Outlines of countries and states, and the map projections |
| `page/` | (JS) | Draws a scene, hover, follow, view switching |
| `gallery/` | | Test data, specs, expected facts |

`data`, `place`, `geo` and `core` do no I/O (`caps: []`). Everything is native: T3 Code's page rules block WebAssembly, so the page asks the server for new views and carries its first scenes inside itself.

## Profiles and notes

`data/profile.blood` turns every kind of profile into the same call tree, and that into ordinary sets: `frames` (a tree), `functions`, `calls` (links) and, for traces, `events`. The flame graph is `box tree size=total`, nothing of its own, so all of the language works on a profile. Time a thread spent waiting is left out where the profile says so.

A `note` is words plus a filter over the marks that are drawn. `core/note.blood` finds the marks, adds up what they stand for (time under a call inside itself counts once) and tells the agent the figure, the callers and the callees. A test on the data holds for a mark when one of its rows passes; a test on a total or on `x`, `y`, `size` or `color` is worked out for each mark. Rows of a table nobody drew find their marks by link, by shared names and dates, or by the row they came from. Which part of a line is meant is known only where the line is drawn, so `Out.seek` marks it there. A step that changes only the notes sends `{"like":K}` in place of the scene. Notes are kept out of the layers, so they never change layout or title.

What a note draws is only named by the engine (`as`: box, circle, arrow and so on) with the ids it is about. The page finds the outline and a free place for the words, because only the page knows where things are after a zoom. Things that lie together get one outline as long as nothing else would be taken in. A section (`x=A..B`) goes through the axes as a `rule` does, so it may widen a scale, and comes back as `in`, one box for each small picture. What an arrow goes `to` is found the same way as what the note is about.

The page zooms a flame graph without asking the server: the scene carries every frame's start, width and depth in millionths, also of those too thin to draw. A profile draws at most 2,500 boxes.

## Data (`namespace data`)

```blood
@derive(Copy, Eq, Show) pub enum Kind { Num, Time, Text, Flag }
/// One column. `nums` holds numbers, times as ms since 1970 UTC, flags as 0/1; NaN is missing. `texts` holds the original text for Text and Time, and is empty for Num and Flag.
pub struct Col { pub name: str, pub kind: Kind, pub nums: Vec<f64>, pub texts: Vec<str> }
/// One kind of thing. `up` is the set each row sits inside, with that row's number per row.
pub struct Set { pub name: str, pub rows: u64, pub cols: Vec<Col>, pub up: Option<Up>, pub link: Option<Link> }
pub struct Up { pub set: u64, pub row: Vec<u32> }
/// Present when rows connect things. `from`/`to` are column numbers in this set; `of` is the set whose rows they name, if there is one, and `key` its column.
pub struct Link { pub from: u64, pub to: u64, pub of: Option<u64>, pub key: u64 }
pub struct Data { pub sets: Vec<Set>, pub notes: Vec<str> }
pub enum Bad { Unreadable { at: u64, why: str }, Empty }
pub fn read(text: str, name: str) -> Data fails { Bad }
```

`read` accepts, without being told which: CSV, TSV, semicolon CSV, JSON of any shape, and one JSON value per line. Nothing has to be reshaped first.

- List of records: one set. Records missing keys are fine. Nested objects become dotted columns (`team.region`).
- List inside a record: its own set named after the key, with `up`. Child rows can use ancestors' columns.
- Object whose values are all objects or all lists or all numbers with many keys: a lookup. One row per key, key column `key`.
- Object holding several lists: one set per list (`nodes`, `links`).
- List of plain values: column `value` plus `at` (position). List of lists of numbers: a grid with `row`, `col`, `value`; if the first inner list is all text it is a header.
- Recursive records (`children` holding the same shape): one set of all of them, column `parent` (row's parent name) and `depth`.
- Columnar JSON (`{"a":[..],"b":[..]}` of equal length): one set.
- List of names that match another set's key, or the same set's: a link set named after the key with `from` and `to`.
- A set with columns `source`/`target`, `from`/`to`, `src`/`dst`, `caller`/`callee`, `parent`/`child`: `link` is filled. Numeric ends are row numbers when the other set has no such key.
- Kinds: Num if every present value is a number (allows `1,234`, `$5`, `12%`, blank, `NA`, `null`, `-`). Time for ISO dates and times, `2020-03`, `1/31/2020`, `Jan 5 2020`, `Jan 2020`, and epoch ms or seconds in columns named like time. A whole number column named `year` stays Num. Identifier-like digits with leading zeros stay Text.
- `notes` says in plain words what was guessed and what was wrong ("3 of 406 values in Horsepower are missing").

## Language

One line is one layer: `[set] mark key=value word ... [where ...] [top N by ...]`, words in any order. The set name can be left out when only one fits.

```
"Networking is a third of the code"
packages box pack=lines in=group color=group label=name
```

- **Marks:** `dot bar line area box cell arrow text rule`
- **Where:** `x= y=` a value; `in=` inside frames (repeat to nest); `each=` one small picture per value; words `layers web tree pack ring grid map swarm polar rail`; `stack` (default for bars and areas), `group`, `fill`, `mirror`
- **Look:** `color= size= label= sort= focus= `
- **Values:** a column, a path (`team.region`), `count() sum() avg() median() min() max()`, `share() cum() rank()`, `bin()`, `year() quarter() month() week() weekday() day() hour()`, `log()`, arithmetic, `"text"`. An aggregate groups by the other plain values on the line.
- **Filter:** `where price>100 and region=EU`, `top 10 by lines`
- **Reference and notes:** `rule y=50 "target"`, `text x=2020-03 "lockdown"`
- **Nesting:** an indented line is drawn inside every item of the line above it, with the rows that belong to that item.
- **Link sets** draw with `arrow`. Ends attach to the layer that shows those things; without one, Etch makes the set `ends` itself. `rail` gives each thing a line to hang calls on (sequence diagrams).
- A line in quotes is the title. `---` starts another view of the same data; views become tabs.

Rules that come from how agents fail with these languages (arXiv 2610.01873): every channel is a named key with one meaning everywhere; Etch owns all spacing; every guess is reported; anything unknown or unsupported is an error that names the nearest valid thing, never a silent drop or a lookalike.

### Changes

`core/change.blood` lays a change over the text of a spec, and the new text is read like any other. So a changed picture is the same as one drawn from the whole spec, and every rule holds for both.

- Etch never guesses between two meanings. A mark on several lines, or a whole new line without `+`, comes back as WRONG with the ways to say it, and the picture stays as it was.
- A key goes to the main line, which is the first that isn't a rule, a text or an arrow, and to the lines that said exactly the same.
- A filter takes the place of tests on the same columns wherever they stand, also inside a `set`. Otherwise it holds for the whole view, and for every view when no tab is named.
- Line numbers are those of the spec before the change. The answer lists the changed lines under their new numbers.
- `app/memory.blood` keeps the specs. A picture's name comes from its data and its spec, so the same picture always has the same name.

## Stories, ways and cuts

- **Story steps:** a line starting with `>` is a step: an optional caption, then only what changes from the picture above. Its `where` replaces the condition on the same column and keeps the rest. A first picture that shows nothing the steps don't is left out. A step with a new mark starts a new picture. `play=year` makes the steps itself, on scales that hold still.
- **Ways:** `core/ways.blood` rewrites the spec into other honest pictures of the same rows (bars, share, line, table, blocks, map) and offers them beside the title. They are drawn up front, so switching never asks the server.
- **Cuts:** dragging over a picture compares or filters. Filtering calls the page tool `redraw` with `only`, a condition that is added to every line.

## Live pictures

- **Who asks:** the page calls `redraw` with `since`, the state of the files it shows (their sizes and times of change). When nothing changed the server answers `{"same":true,"at":ms}` without reading or drawing anything. It asks a second after the last answer while data comes in, later when it doesn't, never more than a fifth of the time, and not at all while hidden, paused, dragged over, written in or played.
- **How it moves:** the scene of a live picture carries `scales`, what each panel's axes stand for: `{"x":[from px, to px, from value, to value, 1 when log],"y":[...],"box":[x0,y0,x1,y1]}`. The page puts everything new where the old scales would have had it and moves it to where the new ones do, so the past only slides and what grows is the tip. A move ends on exactly what a new picture would show; `page/check/live.mjs` compares the two.
- **What holds still:** colours go by name, so overtaking doesn't repaint. Rows of several files are named by file and place in it (`row_name`), so they stay themselves while other files grow. Points on lines aren't drawn, or they would vanish line by line.
- **Files:** a last line without an end waits for it. An empty file among several is left out until it has something. A pattern is looked up again every time.
- **Training logs:** `data/readings.blood` reads any line with a counter (step, epoch, iter) and other named numbers as a row.

## What Etch decides by itself

- **The finding as title** over bars, lines, areas, dots and cells, with what is drawn under it. A title in quotes wins, and tabs keep the plain name.
- **A trend in front:** a line of 100 readings or more that jumps up and down is drawn faint, behind its own smoothed line. A note over such a line gives averages, inside its stretch and outside it. `thick=2` keeps it plain.
- **One line in colour** among more than eight, the one the finding is about, with the names of the others in grey where they fit. `focus=` picks others.
- **What is done:** bars with a start and an end over data with a column such as `done` or `progress` are pale with a solid part. `opacity=1` keeps them plain.
- **Who is ahead:** two lines or bars side by side get a title that says which one leads and where that turns, and a "Gap" button. `vs=` starts with the gap and keeps the amounts one click away. One thing measured from another is drawn as bars, up to 40 of them.
- **What doesn't add up isn't stacked:** a colour such as "All players", "Average" or "Target" next to the others puts bars side by side, and no total is claimed for them.
- **Names that count** (Stage 2, Week 10, 4-2, v1.10) keep their order and run along an axis like dates do. "Product 12" stays a name. Months that cross New Year start with the first of them.
- **Stray dates:** when at most 1 in 100 rows take up the last 15% or more of a line's time, they are left out and told. A `where` on the date keeps them.
- **Log scale** for at least 12 plain dots that are all above zero, span 1,000 times or more and mostly sit in the lowest 3% of the range. `x=0+v` keeps it even.
- **Yes and no** columns: yes has the first colour, no is grey, and the legend says "Critical / Not critical".
- **Lists in boxes:** a lone nested `text` or `cell` line with `y=` or `label=` becomes rows with the name left and the value right, and the box is sized to fit.
- **Schedules:** `arrow` between bars with a start and an end leaves the end of one and enters the start of the next.
- **Lanes:** several bar lines over the same names sit side by side instead of on top of each other.
- **Adding up:** totals and shares are only claimed for columns that can be added. Rates, averages, ages, scores and the like can't (`core/values.blood`).
- **Refusals:** a line with one point per series and other pictures that would mislead come back as `WRONG` with what to write instead.
- **Percentages:** `a/b*100` and `(a/b-1)*100` get a `%` and a name such as "Actual compared with plan".
- **Numbers on bars** in place of a scale, also side by side when there are at most 4 to a name and 24 in all. Names go upright in boxes too thin for them.
- **Order:** names go largest first, bars with a start and an end by when they begin, a range with a dot in it by the dot.
- **Empty hours** and days of the month between the first and the last keep their place.
- **Colours with a meaning:** scales from disagree to agree run red, grey, blue; words such as Over, Worse and Error are red; a bar inside another, such as the part that is done, is dark.
- **Before and after:** when some rise and others fall, `x=A..B` ends in a dot at the new value.
- **Bands:** `arrow flow size=` with no boxes of its own and no loops is drawn as bands, each as wide as its amount. What goes in and doesn't come out is told.
- **Groups without arrows:** `box in=` is a board with a column per group, or rows of tiles when there are many or they nest.
- **Missing ends:** a few names that only the links know get a box. Things in no group get no frame.
- **Two units:** lines or dots over the same x whose units differ, or whose sizes are 40 times apart, get a picture each, one above the other.
- **Holes and spikes:** a line through evenly spaced times breaks where nothing was measured, and the reply points out a lone value that flattens the rest.
- **Clock times** such as 17:05 and 2:36:43 are numbers with round steps of 5 or 15 minutes.
- **Lost messages** in a sequence stop short at a cross.
- **Narrow pages:** a tree that would shrink below reading size turns into a list with branches.
- **Times inside times:** where parents hold their children's numbers, as in a profile, nothing is added up. `box tree size=` draws those as a flame graph.

## What to draw when the ask is loose

"Viz the latest" names no chart, so the tool's text tells the agent how to choose, and the full list is in `guide` (`app/guide.blood`). Where the rules come from:

| Rule | Source | Where it lives |
|---|---|---|
| Work out the question from the conversation. The right numbers in a plain picture beat the wrong ones in a clever one. | Tory and Setlur 2019, a study of how people talk to a chart tool | text |
| Show a thing among the others and not alone. | Tory and Setlur ("show data in context"); Tufte | text, `focus=` |
| Ahead or behind: draw the distance, never without the amounts. | Srinivasan et al. 2018: 63 of 74 people liked both together most, and the distance alone was liked least | `vs=`, "Gap" and "Values" buttons |
| Things to compare share one picture. | L'Yi, Jo and Seo 2020, a review of 127 papers | text |
| Point at one comparison and say it in the title. | Franconeri et al. 2021; Borkin et al. 2015 on what people remember | titles, one line in colour |
| Pick by the question: change, ranking, parts, spread, relation, distance from something. | Financial Times Visual Vocabulary; Few's graph selection matrix | text |
| Areas and stacks only when the total matters. | Datawrapper | text, side by side by default |
| Familiar pictures first, no motion without a reason, no 3D for flat data. | Franconeri et al. 2021; Munzner's rules of thumb | defaults |
| Grey first, colour for the point. | Schwabish's five guidelines | one line in colour |
| The latest again: same picture, new numbers. A new question may change it. | Tory and Setlur | text |
| The finest steps there are. | our own, from watching a real thread | text |

## Maps

`geo/shapes.blood` holds 534 outlines from Natural Earth 1:50m (public domain): countries, and the states of the largest ones. `node geo/build.mjs COUNTRIES STATES` makes it again from the two GeoJSON files.

- `map` places `cell`, `dot` and `arrow` by name. Names of states give the states of that country; countries within 80 degrees of longitude give that part of the world; anything else gives the whole world. Names that aren't found are listed under `Look`.
- Dots with longitude and latitude get land behind them.
- An outline used by several scenes is sent once: the page data has a list `paths`, and an item's `d` is then a number in it.

## Readability rules, enforced in code

Position and length before area and colour. One axis per direction, never two scales. Bars start at zero; lines may not, and then the check says so. Natural orders (weekdays, months, sizes, numbers in text) are kept; other categories sort by value. Text runs horizontally: long names flip the picture instead of rotating.
Colour: slots 1 to 8 in fixed order, follows the thing and never its rank; more than 8 groups folds the smallest into "Other"; one series uses one colour; magnitude is one hue; a scale with meaning on both sides of zero is blue/red around grey. `focus=` colours one thing and greys the rest.
Labels: direct labels first, legend only when they don't fit. A label is drawn only if it fits and touches nothing; the endpoint, the extremes and the outliers get theirs first. A number on every point never happens.
Marks: bars at most 24 px thick with a 4 px round data end, 2 px lines, dots of at least 8 px with a 2 px ring, 2 px gaps between fills, hairline grid behind.
Diagrams: few crossings first, then few bends; no line through a box; arrows end at the edge of the box.

## Scene JSON (core to page)

```json
{"title":"","sub":"","w":720,"h":400,
 "legend":[{"c":"s1","t":"Networking"}], "ramp":{"c":"seq","lo":"0","hi":"900","t":"lines"},
 "items":[
  {"k":"rect","x":0,"y":0,"w":10,"h":10,"r":4,"c":"s1","id":"packages:3","tip":0,"round":"top"},
  {"k":"dot","x":0,"y":0,"r":5,"c":"s2","id":"packages:4","tip":1},
  {"k":"path","d":"M0 0L9 9","c":"s1","sw":2,"id":"calls:2","arrow":1,"ends":["parts:0","parts:3"]},
  {"k":"area","d":"...","c":"s1"},
  {"k":"text","x":0,"y":0,"t":"kv","a":"start","s":"label","id":"packages:3"}],
 "tips":[["bsqlite",["lines","105,840"],["group","Databases"]]],
 "cross":{"x0":40,"x1":700,"y0":10,"y1":360,"stops":[[40,"Jan 2020",[["s1","Tonight","14"]]]]}}
```

Text `y` is the baseline. `on` names the colour token of the mark a text sits inside, so the page can pick ink that reads on it. `ends` holds the ids a line joins.

Colours: `s1`..`s8`, `other`, `ink`, `soft`, `grid`, `axis`, `frame`, `card`, `good`, `bad`, and `q0`..`q100` (one hue, light to dark), `d-100`..`d100` (blue, grey, red). Text styles `s`: `label strong tick axis head inside note`. `id` is the same for the same row in every view, so marks move between views. Items paint in order. `o` is opacity, `dash` 1 is dashed.

## The check (text the agent reads)

```
OK 118 packages, boxes sized by lines, in 10 groups.
Facts: total 816,779. Largest bsqlite 105,840 (13%). Smallest icons 40.
Guessed: color slots 1-8 for the largest groups, 2 folded into Other.
Look: 61 names hidden because they don't fit.
```

`WRONG` replaces `OK` when the picture would mislead or a line couldn't be used, naming the line, the word and the nearest valid one, and listing the real sets and columns.

`WRONG` answers still carry every view that could be drawn.

## Core API

`core.draw(data, spec, width, only="") -> Answer { ok, check, views }`, each view `{ name, spec, scene, made }`. `made: true` marks an alternative Etch suggests; the page offers those as quiet one-click choices beside the agent's own tabs. The app calls `draw` twice, for 720 and 360 wide, and embeds both.

## T3 Code page rules (read from the installed app)

- Tool needs `_meta.ui.resourceUri` starting `ui://`; the resource is `text/html;profile=mcp-app`, at most 5,242,880 bytes.
- T3 reads the resource after each tool call finishes and keeps that HTML for the thread, so the server puts the picture it just drew inside the page. Keep the last few draws keyed by their arguments: calls can be parallel.
- The host sends `ui/notifications/tool-input {arguments}`, `ui/notifications/tool-result`, `ui/notifications/host-context-changed`. The page sends `ui/initialize`, then `ui/notifications/initialized`, `ui/notifications/size-changed {width,height}`, and may use `tools/call`, `ui/message`, `ui/update-model-context`, `ui/request-display-mode`, `ui/download-file`. Page to host messages: 256 KB at most.
- Theme arrives in `hostContext.theme` and `hostContext.styles.variables` (`--color-background-primary`, `--color-text-primary`, ...).
- Page policy: inline script and style only, images from `data:` and `blob:`, no network, no WebAssembly.
- T3 Code starts `out/etch.exe mcp` as the MCP server `etch`. Delete it from T3 Code's MCP settings to remove it.

## Name

`etch` is taken on npm, PyPI and crates, so a public package would be `etch-viz`.

## Installing and staying up to date

- **One command:** `setup/setup.mjs` fetches the program from the newest GitHub release, checks it against `SHA256SUMS.txt`, and puts it in `~/.etch`. It connects agents with `add-mcp` and adds the skill with `skills`, so their config files are other people's to keep up with.
- **The program itself, not `npx`:** agents start `~/.etch/etch mcp` directly. `npx etch-viz@latest` added about a second to every start, and without a network it hung for over a minute.
- **Updates:** `app/update.blood`. `etch mcp` looks for a newer release every 20 hours at most, in a process of its own, and swaps the program for the next start. It goes by `build.txt` beside the program, so a copy that was built or placed by hand is never touched.
- **Apps without pictures:** an app that doesn't declare `io.modelcontextprotocol/ui` gets a link to each picture as a page. T3 Code is known by its name and its environment, and asking for the page itself counts too.
- **Old systems:** the Linux files are built where glibc is 2.28, and for any x86-64 processor, not only those with AVX2.
