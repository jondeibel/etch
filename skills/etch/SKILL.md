---
name: etch
description: Draw charts and diagrams with Etch (the mcp__etch__draw tool). Use it whenever something would be clearer as a picture, even if nobody says "chart" and there is no data file. Covers questions about data (trends, comparisons, "where does it go", "are we on track") and explaining how something works (a machine, a body, a process, protocol, git history, pipeline, architecture, "walk me through it"). Makes labelled drawings of real things, bars, lines, heatmaps, Sankey, sequence and flow diagrams, networks, trees, timelines, schedules, maps and flame graphs. Load this before html_render, Mermaid, Python plotting, or hand-written HTML and SVG. Not for UI mockups, web pages or a single number.
---

# Etch

1. `mcp__etch__draw` is normally loaded already, so call it right away. Only if it isn't there, look it up with your tool search as `mcp__etch__draw`. Its description is enough for most pictures. For anything else ask `mcp__etch__guide` in a few words, as in `about="error bars"`, or for a part by its name, such as `about="maps"`, and you get just those lines.
2. Call it with `data` and a `spec`. For a file in the project its name is enough, as in `sales.csv`. Give the whole path for a file elsewhere, or write the data out as text. When you're explaining something and there's no file, write the data yourself, for example `Browser -> API: POST /login` lines.
3. There's no need to look for the file or open it first. Guess the column names you don't know: a near miss is put right, and a wrong guess gets you the real ones. `facts` tells the size of the file, its columns and values, the first and last figure of every line, where one jumps for good and what it was before and after, and the first rows (a small file whole). `facts where town=Hill` lists the values of one line. So count nothing in the shell that is in there already.

4. Where there is a tool `mcp__etch__show`, the person sees nothing of what `draw` makes until you call `show` with the name of the picture, as in `data="#k3f9"`. Draw, put right what has to be, then show each finished picture once. Without that tool the person sees every picture as it is drawn.

## A question about data

**First the numbers.** Put `facts` on the first line and under it every picture that could answer the question, with `---` between them. You get their numbers and the person sees nothing.

```
facts
line x=month(date) y=avg(rent) color=district
---
bar y=rooms x=avg(rent) color=year(date)
```

**Then the page.** Now you know the answer, so draw the page that gives it. The person should get the point from the title and the colours before reading anything else.

```
"Rents rose everywhere but the north" "Harbour went from $900 to **$1,800** a month. The hills hardly moved."
line x=date y=avg(rent) color=district "Rent of a flat" "monthly average, 2019 to 2026"
note red "Harbour doubled" "after the bridge opened" where district=Harbour and date=2024-06
column "{first(rent)} → {last(rent)}" "Rent" "{count()} flats"
foot "New contracts only."
```

- **Title:** the answer to their question in plain words, 4 to 12 of them.
- **Second line:** the evidence in a sentence or two: what it was, what it is, since when. One or two key figures go between two stars, as in `**$1,800**`, and stand out in the colour of what they are about, so the person has the answer and its size before looking at the chart. A formula in braces is worked out, as in `{last(rent)-first(rent)}`.
- **Name of the chart:** what is measured and in what unit, at the end of its line in quotes. Nobody can read a number without its unit.
- **Places:** `part beside`, `left`, `above` and `under` put the next picture around the one that began the row, with `wide=1/4` of the row or `high=.5` of its usual height. A part of words alone (`part left "How to read it" "…" wide=1/5`) is a side note. `part inset` lies on the picture, for a close-up (the same two columns with a narrower `where` get a frame that shows where it is from) or a small second view, and with `at=ID` a real chart stands in a shape of a drawing. Neighbours with the same x or y share that axis by themselves, so counts along the edges of a scatter or sums along a heatmap line up with it (`free` stops it). Use a second column for what explains the main picture, and keep a separate question on a row of its own.
- **Notes:** one to three, at the places that prove the title or that someone would ask about. They state what it is in a few plain words. `where` picks the reading a note stands at, and `x=A..B` marks a stretch, whose lines and bars take the colour of the note. A colour in front, as in `note red`, says the note is about the thing of that colour. Something that several of them did together gets a note without one.
- **Columns:** `column` puts figures beside every row, small picture or line end, as in a table. Use it for what someone would ask about each one next: how many, before and after, the worst. `column left` goes under the name. Words with a `where` are a verdict, as in `column red "Too small" "Verdict" where rooms=1`.
  - `column lowest` or `column highest` shades the winner in each column and says so underneath. Use it wherever someone has to choose.
  - `column bar` draws its figures as bars too, for a second measure that explains the first.
- **Colour:** what the title and the notes name gets a colour and the rest goes grey, by itself. Red is for what went wrong, so don't use it for anything else. Use the names as they stand in the data. To choose one yourself, name it on the line: `color=district Harbour=red Hill=ink`.
- **Small print:** `foot` says what was left out, how few rows something rests on, or what you assumed.
- Leave sorting and sizes to Etch, and never claim more than the numbers show.

**Pick the page that fits the question.** They shouldn't all look the same.

| The question | The page |
|---|---|
| Did it get better or worse? | `line` or `dot` with `color=if(day<2025-04-01,"Before","After")`, and a panel each with `each=`. Each side gets its average as a thick line, the old one runs on dashed, and the difference is written beside it |
| How big is the difference? | two to four `stat` figures over the chart that shows it |
| Which one should I pick? | the chart that settles it, with a `column` for each other thing that counts and one for the verdict |
| What is best when, or up to where? | the lines or bars that show it, and a `note "Post it" "$6 whatever it weighs" x=0..4` for each stretch where another answer holds. They cut the chart into columns with the answer on top |
| Which one, when it depends on how long or how many? | the lines, with a `note circle` where two of them cross, and a `part` under it with `table y=NAME` and a `column lowest` for each case they may be in |
| Which ones need something done, and which are fine? | `bar y=name x=v each=group color=group`, with a `column` for what else counts. Give the group that matters a colour and the rest grey, as in `Late=red Fine=grey`, and it comes first |
| How did the mix change? | `area x=year y=share(sum(v)) color=part`, which says at its ends where each came from and came to |
| Why, or where did it happen? | the whole on top, then `part` with the same thing split by what explains it |
| What else changed at the same time? | the chart with a coloured `note` on the stretch that matters, then a `part` for each other measure with the same `x=`. They stand low under it on one axis, and the stretch runs through all of them. For a single cause a `cell x=date color=rate` on the line under the chart will do |
| How did each of a few kinds run over time? | `bar x=week y=v color=kind`. Each gets a row of its own on one scale, with its total beside it. Add `stack` only when the whole matters more than its parts |
| Who is out of line? | every one as a dot, `x=` how far from usual, and a red `note` on the odd one |
| Many single readings, and the run of them? | `dot x=a y=b color=c` with `line x=a y=smooth(b) color=c` under it, and the dots go pale |
| What do many of a few kinds have in common? | `line x=day y=v by=plant color=soil`. The single ones go thin, and each kind gets one thick line, its average |
| How near does each come to a limit, time after time? | `line x=hour(at) y=load by=date(at) each=machine Press=red` with `rule y=80 "Limit"`. A small picture each, with thin lines for the single days and a thick one for their average. Use this too when several shapes would lie on top of each other in one chart |
| How do many compare with a plan, a limit or before? | One picture with all of them first: `bar y=name x=sum(v) vs=plan` or `dot y=name x=before,now`, and `column` lines for the figures. Then a `part` with the course of the one or two that stand out, not a small picture for every one |
| How does it change, and is there a season in it? | `line x=date y=v`, the whole run in one line, which gets its average over a full cycle by itself. Below it `bar x=month(date) y=season(v)`, how far each month lies from that average, or `weekday(date)`, `hour(date)`. Not a line for each year or week |
| How do a few of them compare on many things? | `table y=NAME` with a `column` for each thing and one for the verdict, under the chart that shows the main one |
| When does it happen? | `cell x=hour(at) y=weekday(at)`, with a `part` for the total along one side |
| Where does it go? | bars largest first, or `arrow flow` |

One strong chart is enough when it answers the question. Add a part only when it says why or where, and never more than three. Two or three numbers alone need a sentence, not a picture.

## Explaining how something works

Settle first what would make it click, since that decides the picture.

| What explains it | The picture |
|---|---|
| How it looks, fits together or moves: a machine, a body, a place, a force | a drawing of the real thing |
| An idea with a shape of its own: slots in a row, a line at a door, a pile that grows | a drawing of one real example going through it |
| Who says what to whom, and nothing else | one `arrow rail` |
| How the parts of a system rely on each other | one `box layers` with its arrows |
| Amounts that change from one state to the next | a `step` each with a chart of its own table |

**A drawing** is an `<svg viewBox="0 0 760 360">…</svg>` on the lines where a chart would stand, with `data=""`. Call `mcp__etch__guide` with `about=drawing` first, which says what makes one good and shows one. Take the care you would take for a page of your own: real forms in flat pale fills with a thin outline, one or two strong colours that mean something, and a large word that says how each moment ends. Draw every link up to the result, the last one too, where one thing turns into the other. The words go in notes, and Etch finds the places for them:

```
"The cistern refills itself, and the float says when to stop" "Cut open from the side"
<svg viewBox="0 0 760 360">…</svg>
note "1. The handle lifts the plug" "The water leaves in one go" x=318 y=60
note blue "2. The float sinks with it" "and opens the tap" where id=float
```

**Data on a drawing.** Where a table says something about each part of the thing (every room, pump or bed), don't write values or colours into the drawing. Give each shape an `id` as the data calls it, draw it pale and plain, and put a line under it: `rooms shape at=room color=temp label="{temp}°"`. `full=litres/capacity` fills a vessel to that share of its height; where the sides narrow, `full=volume(litres/capacity)` finds the true level. Readings that follow the data go in braces in the drawing itself: `rotate({last(bar)*18-90} 100 100)`. Dots, words, people and arrows go on the drawing too: `staff dot at=room color=role label=name`, `walks arrow from=start to=end size=trips`, or by the numbers of the viewBox, `birds dot x=40+km*6 y=120`. The next state isn't drawn again: a `step` with only its lines (`rooms shape at=room color=temp where hour=12`) goes on with the drawing before it, `step again` says so for dots by numbers, and `play=hour` runs the whole drawing through its hours.

**A small drawing for every row.** Where each row should look like the thing itself, draw it once and use its name as a mark: `def lamp = <svg viewBox="-10 -30 20 32">…</svg>`, then `lamp x=hour y=watt color=room`, `lamp grid label=name` or `lamp at=desk` on a drawing. 0,0 stands on the spot, `currentColor` is the row's colour, and braces inside see the row (`height="{24*litres/40}"`).

**Steps.** When it happens in moments, find the ones where something changes, two to six of them, and draw the state at each. The name says what happens, the words under it say why.

**The story decides how the page runs**, and pages shouldn't all run the same way:

| The story | The page |
|---|---|
| One thing with parts | one large drawing with notes, no steps |
| One scene that changes | a `step` each with the whole scene on the same paper, and only what changed drawn anew |
| Thoughts that build on each other | a `step` each, and every drawing in the shape that suits it |
| The same few people or things in moment after moment | one compact drawing with a lane for each, every thing small and drawn once per moment, and a small `table` under it that goes through one example with numbers |
| Ways that part and meet: two people, two machines, a request and its answer | rows. `step` and `step beside` for what happens at the same time, one `step` where they meet |

Rows get panels, with arrows from each to the next. A colour in front belongs to whoever acts, and the third words say what is handed on:

```
"A plane is ready in 25 minutes because two crews work at once"
step "It parks" "Stairs go to both doors and a lift to the hold."
step orange "The cabin empties" "People leave by the front and the back." "seats free after 8 min"
step beside blue "The hold empties" "The bags come off while people still get up." "new bags in after 18 min"
step "It leaves" "Neither crew waited for the other."
```

Before and after is a pair:

```
data: {"apart":[{"till":"Till 1","waiting":7},{"till":"Till 2","waiting":1},{"till":"Till 3","waiting":4}],
       "shared":[{"till":"Till 1","waiting":4},{"till":"Till 2","waiting":4},{"till":"Till 3","waiting":4}]}

"One line for all tills is fairer than a line at each" "People ahead of you when you pick a till"
step beside "A line at each till" "You can pick badly, and most people do."
apart bar x=till y=waiting
step beside "One line for all" "The next free till takes the next person, so nobody waits behind the slow one."
shared bar x=till y=waiting
```

- **A chart in every step** has one table per state, with the same names and the same kind of picture.
- **`stat` in a step** is the number that changes from one to the next.
- Point at what matters with a `note`. Steps with words alone are fine too, and they also explain a picture that stands above them.

## When the ask is loose

"Viz the latest" or "show me how it's going" names no chart. Work out from the conversation what they would decide next, and answer that. Hold it against the last version, a target or the usual, for example with `vs=target`. Asked for the latest again, draw the same page with the new numbers and say what changed.

## Reading the reply

- `OK` means it was drawn as written. Its values are worked out from the whole file, so don't work them out again.
- Often a picture of the page comes with the reply, as the person sees it or will see it. Look at it once and put right only what would trip a reader up: words cut off, a pointer that misses, a title that says something else than the chart. Taste is no reason to draw again, and there is no page to open or test.
- `Guessed` and `Look` are worth a glance. Check that totals cover the rows you meant.
- `WRONG` names the line and the nearest valid word. Send only the fix.

**Your answer is one or two sentences**, with the link when the reply holds one: what they asked, and what they must know before trusting it, such as missing data, few rows or another cause. No table, no list, no other figures and nothing about how the picture is made. If they asked for figures, add just those.

## Easy to get wrong

- A title speaks in the measure of its chart. "Harbour gained the most" over dollars means dollars; if it is true in percent only, say "in percent".
- Several columns on one chart need `color=field`: `y=avg(high),avg(low) color=field`.
- `play=` needs a column that exists. Leave it out unless the data has steps or years to run through.

## Changing a picture

Every reply ends with a name such as `#k3f9`. Call again with `data=#k3f9` and only what changes:

- `where region=Europe` replaces a filter, `color=team sort=-x` sets keys, `"New title"` renames it
- `+ dot x=.. y=..` adds a line, `3+ …` puts it behind line 3, `3: bar y=town x=price` is the whole new line 3 (the reply numbers them), `3: x=price -label` edits it, `-3` removes it, and so does `-note "The peak"` by its words
- `note` or `part` with the same first words as one that is there takes its place
- `note "Lehman" x=2008-09..2009-03` or `note "Too slow" where ms>200` answers a follow-up on the same picture
- `facts where team=North` lists every value of one line, which nobody sees but you

## A picture file

When somebody wants a PNG, call the tool `save` with `file=` and `size=1200x630` instead of `draw`. It draws and writes the file in one call, laid out for that size, so no screenshot is needed. `dark=true` draws it on a dark ground.

## When Etch isn't the tool

Write HTML for UI mockups, page layouts, and controls the person needs to play with. If Etch can't draw something after two tries, do it another way and say so.
