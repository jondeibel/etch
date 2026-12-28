---
name: etch
description: Draw charts and diagrams with Etch (the mcp__etch__draw tool). Use it whenever something would be clearer as a picture, even if nobody says "chart" and there is no data file. Covers questions about data (trends, comparisons, "where does it go", "are we on track") and explaining how something works (a process, protocol, git history, pipeline, architecture, "walk me through it"). Makes bars, lines, heatmaps, Sankey, sequence and flow diagrams, networks, trees, timelines, schedules, maps and flame graphs. Load this before html_render, Mermaid, Python plotting, or hand-written HTML and SVG. Not for UI mockups, web pages or a single number.
---

# Etch

1. `mcp__etch__draw` is normally loaded already, so call it right away. Only if it isn't there, look it up with your tool search as `mcp__etch__draw`. Its description is enough for charts, comparisons, flows, sequence diagrams, networks and schedules. `mcp__etch__guide` is long, so read it only for what the description says is in there, such as 3D, drawings or animation.
2. Call it with `data` and a `spec`. For a file in the project its name is enough, as in `sales.csv`, and Etch finds it. Give the whole path for a file elsewhere, or write the data out as text. When you're explaining something and there's no file, write the data yourself, for example `Browser -> API: POST /login` lines.
3. Draw straight from the question, without looking for the file or opening it first. Guess the column names you don't know: a near miss is put right, and a wrong guess shows the person nothing and gets you the real ones. Don't send an empty spec to see them, because that shows a picture nobody asked for.
4. Draw one good picture for the question. Leave sorting, colours and sizes to Etch. Two or three numbers need a sentence or a small table, not a picture.

## When the ask is loose

"Viz the latest" or "show me how it's going" names no chart, so choose one:

1. Work out from the conversation what they would decide next. Draw the one picture that settles it, in the finest steps the data has.
2. Hold it against something: the last version, a target, the usual. Use `vs=NAME` for ahead or behind, for example `bar x=week y=sales vs=target`. It draws the distance and keeps the amounts one click away.
3. Put things to compare in one picture, not a panel each, and don't cut down to one thing with `where`. Keep the others in and use `focus=`.
4. Let Etch write the title, unless you know something the data doesn't.
5. Asked for the latest again, draw the same picture with the new numbers and say what changed.

## Reading the reply

- `OK` means it was drawn as written. It lists the values drawn, worked out from the whole file, so quote those, and don't work them out again or open the page.
- `Guessed` and `Look` are worth a glance. Check that totals cover the rows you meant.
- `WRONG` names the line and the nearest valid word. Send only the fix.

The person sees the picture and its values above your reply. Where the app can't show it, the reply holds a link, so pass that on. Answer in a sentence or two that says what it means, and don't repeat its values in a table or a list.

## Easy to get wrong

- Several columns on one chart need `color=field`: `y=avg(high),avg(low) color=field`.
- `play=` needs a column that exists. Leave it out unless the data has steps or years to run through.

## Changing a picture

Every reply ends with a name such as `#k3f9`. Call again with `data=#k3f9` and only what changes:

- `where region=Europe` replaces a filter, `color=team sort=-x` sets keys, `"New title"` renames it
- `+ dot x=.. y=..` adds a line, `3: x=price -label` edits line 3, `-3` removes it
- `note "Lehman" x=2008-09..2009-03` or `note "Too slow" where ms>200` answers a follow-up on the same picture

## When Etch isn't the tool

Write HTML for UI mockups, page layouts, and controls the person needs to play with. If Etch can't draw something after two tries, do it another way and say so.
