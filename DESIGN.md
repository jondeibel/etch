# Etch

An agent points at any data and writes a few short lines. Etch answers in one call with an interactive picture for the person and a text check for the agent. The language has no chart types, only pieces that combine.

What it is for, in this order:

1. World-class pictures. They are correct first, then easy to understand, then beautiful.
2. Building blocks as flexible as HTML. Anything an agent could draw by hand can be said with the pieces, or drawn as `<svg>` inside a page.
3. Data that is easy to see again. A picture is changed by saying only what changes, and the person can turn, filter and compare it on their own.
4. As quick and as light on tokens as it can be within that. An agent writes a few lines where HTML takes hundreds, and that is where the speed comes from.

A picture or a building block is never made worse to save time or tokens. Every saving that costs neither is taken: a fault that forces a redraw, a text that says something twice, a call that brings nothing new. Where a quick way and a slow way draw different pictures, the better picture wins.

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
- **Width and place:** `wide=.3` is a share of the place a bar or a `rule` has, `wide=sum(v)` makes whole bars as wide as an amount (`core/broad.blood`, where an axis of names gets places of different widths). Bars of different widths lie on each other instead of side by side. `dx=` and `dy=` move a mark in the numbers of its axis, after everything that goes by its spot is worked out, so facts and tips keep the true values.
- **Reference and notes:** `rule y=50 "target"`, `text x=2020-03 "lockdown"`
- **Nesting:** an indented line is drawn inside every box of the line above it, with the rows that belong to it, whether the boxes were placed by a word or stand on axes. All share one scale. Where there is no room or no box to go into, the reply says that the line was left out. Boxes in one place stand side by side (`core/shelves.blood`).
- **Link sets** draw with `arrow`. Ends attach to the layer that shows those things; without one, Etch makes the set `ends` itself. `rail` gives each thing a line to hang calls on (sequence diagrams).
- A line in quotes is the title. Formulas in braces are worked out in it over the rows of the picture under it, and the reply says what it came to. Names from `def` work in everything that is written. A test counts as 1 or 0, so `sum(price>5)` is how many rows meet it and `avg(price>5)` is which part. `---` starts another view of the same data; views become tabs.
- Words are kept for later keys before those are built (`core/later.blood`): `shape= image= link=`, lines that start with `slide` or `choose`, and a few more. Until then the reply says `isn't there yet`. A line that already used such a word keeps its meaning: a name it runs through (`x=high*wide wide=1..3`), a name's colour (`color=state full=blue`), a `def` that gives a value, an argument of a piece, and a table with a mark behind its name.

Rules that come from how agents fail with these languages (arXiv 2610.01873): every channel is a named key with one meaning everywhere; Etch owns all spacing; every guess is reported; anything unknown or unsupported is an error that names the nearest valid thing, never a silent drop or a lookalike.

### A page in one call

A picture can be a page: `stat` lines are big numbers on top, `part "Title"` starts another picture below (`part beside` next to it), `note` puts words on the thing they are about, and `foot` is small print. `core/page.blood` lays the page out and `core/point.blood` decides what gets colour.

A page is rows of columns (`core/placed.blood`). A `part` starts a row, `beside`, `left`, `above` and `under` say where the next one goes, and `wide=` and `high=` how much room it gets. The places hang on the picture that began the row, so the order in the spec changes nothing. Rows that use any of this are drawn twice, once to learn the heights: a picture may grow by a quarter so that columns end on one line. A column with less than 150 pixels (110 for words) goes under the others and the reply says so. Pages with three columns are laid out at 720 instead of 660.

An `inset` lies on the picture that began its row (`core/inset.blood`). `Busy` finds the emptiest place, a corner first, on charts and drawings alike; when every place has marks in it, the picture goes beside instead and the reply says so. An inset about the same two columns with a narrower filter is a close-up: a thin frame marks its part on the picture under it, with two hairlines to the inset. `x=A..B y=C..D` gives it a place on the axes and `at=SHAPE` one inside a drawing. It has a plate in the colour of the page, letters one size smaller and at most three numbers on a scale. The pointer reads what is on the plate when it is over it. On a phone it comes after its picture at full width, unless it lies in a shape with 110 pixels or more.

Neighbours in such a row share an axis when they mean the same thing (`core/bonds.blood`): the same column, or `bin(v)` beside `v`, or `month(date)` beside `date`. Amounts have to overlap by 70 %, names have to be the same or a part of the others. The picture that began the row is drawn first and leaves a `Rim`, which says where its plot and its names stand, and the neighbour takes its axis from there. A neighbour that only counts or adds up, next to a picture that doesn't, is an edge: low, close by, without a grid and with one round number as its scale. `free` turns all of it off.

`facts` on the first line makes the call answer with numbers only, and the person sees nothing. The agent looks first, then draws with `data=#id`, so that the words on the page come from the file and not from a guess.

`column` puts figures beside every row of a chart, small picture or line end (`core/columns.blood`, `core/ends.blood`). `table y=NAME` is the same with nothing drawn (`core/table.blood`). In little room the figures stay in columns and the words go under the row. `step` numbers a moment of an explanation and draws its picture beside the words (`core/steps.blood`).

### What makes a page easy to read

These rules come from looking at many pictures of the same data and asking which one a person understands first. They hold for any data. No rule, example or default may be made for one question or one file, and the examples in the tool text are about other things than what Etch is tried out on.

| What a reader needs | The rule in Etch |
|---|---|
| The figures for a row stand beside it and line up, with a quieter second line under the name, so nobody has to look them up | `column`, `column left` |
| The one row that matters is found at a glance | The row, small picture or line that the title or a note names keeps its colour, and in a table it gets a band |
| Something that happens in moments is easiest to follow as numbered steps with the state drawn at each | `step`. Steps share their order and scales, and only what is new since the step before has the colour |
| Before and after stand next to the name, so the change is read without the axis | A line ends in its name and "900 → 1,800" |
| Many dots over time need a line through them, or only the noise is seen | Dots over time that jump up and down get a trend by themselves. Readings that already lie on a line don't |
| Whole numbers, wide bars and low charts read faster. Words never cover data, and no name is cut off | `same_digits` for decimals, bars of 82% of their slot with their figures, side by side too, a plot height of 0.4 of the width, words that wrap, and a dear price in `placeWords` for covering a mark |
| A dot without a name says little, and a note on one dot must not take the names of others away | Up to 24 dots are all named. Dots of one row are joined by a grey line, and dots in one place stand side by side |
| Three or four things that differ in many ways are compared in a small table with a verdict | `table`, whose words wrap and whose bare form leaves out what is the same in every row |
| Losses have a colour of their own | Bars below zero are orange, or red where more is better, unless colour already means something |
| A thing keeps its colour through every step of an explanation | A step's title never recolours the names in it, and `Name=colour` sets one on the line of a mark |
| How a real thing works is understood from a drawing of it, with its parts where they are in life | `<svg>` in a spec, see below |
| The page follows the story. One layout for every answer hides what is particular about each | Steps run the way the thing runs: apart where two things happen at once, together where they meet, with what is handed on beside the arrows (`core/arrange.blood`) |
| When the answer changes along the axis, each stretch has its verdict on top | Two or more notes that each mark a stretch of `x` cut the chart into columns with their words over them, in every panel by itself too (`core/zones.blood`). Marks of one look take the colour of their stretch |
| Rows stand in groups under headings, the ones to act on first | Names in groups keep their columns, a coloured group gets a tint and its count, and comes before the grey ones in the order the colours were named |
| A share says what it came to | A stack writes "90% → 40%" at the end of every band |
| What is said about a row stands with that row | A note about one row goes under it, and the row gets the room |
| A few series over time are clear one under the other. Piled up, only the lowest has a level foot to be read from | A stack of 3 to 5 colours over 12 or more places becomes a row for each colour on one scale, each only as tall as it needs, with its name, total and part of all beside it (`core/tiers.blood`). What hardly moves from step to step, such as a number of people, says where it is and where it came from, as adding it up means nothing |
| Someone who has to choose wants a small table with the best value in each column shaded | `column lowest` and `column highest` shade the winner in the colour its row has in the chart and say so, and names in a table have their colour from the chart beside them |
| The answer stands in bold figures under the title, before any chart, and bars show the reason as well as the result | `**…**` in the second line, in the colour of what it is about (`stressed` in `core/page.blood`), and `column bar` |
| The likely cause runs along under the chart, so that both are seen at the same moment | A `cell` layer without `y` lies under the plot on the same axis, in warm colours of its own (`core/strip.blood`) |
| People or things that come back in every step are drawn small, in one compact picture | Told in `guide about=drawing`: a lane for each, and a small table that goes through one example |
| Every figure and axis has its unit. Without one a number can't be read | A unit comes from the column's name, the title or the formula and stands on ticks, bars and figures: £, %, °C, "min". Shares made of 0 and 100 are in percent, hours of a day read "6 pm" and "noon", and an average of hundreds has no tenths |
| A second and third measure stand low under the first on the same axis, with the stretch the answer is about running through all of them | A `part` with the same `x` and another `y` joins the picture above it (`core/together.blood`). The axis is written once, a low line says its first, last and furthest value where a scale would stand, and a coloured note over `x=A..B` runs through all of them |
| A line is quiet and has a colour only where something happened | Inside a stretch that a note colours a line is red, or whatever the note is, and slate outside it. Bars and dots do the same |
| The same hours before and after lie in one chart with the difference filled in, since two charts leave the comparing to the reader | Two lines of which one is called before, until, since or after have the gap between them tinted, and the later one has the colour |
| Each chart says in a bold word or two what it is, with the unit beside it in grey, and the second line of the page holds the evidence and not a description | Quotes at the end of a mark's line name its chart, `line x=date y=avg(rent) "Rent of a flat" "a month"`. The skill asks for the evidence in the second line |
| Words lie on the picture without a box around them | Words of a note have a rim in the colour of the paper. They get a box only on something solid |
| A dozen lines drawn and named alike are a tangle. They stand back behind one thick line for each group | Seven lines or more in two to four colours (`by=` one thing, `color=` its group) go thin and lose their names, and each colour gets its average as a thick line with the group's name at its end (`core/crowd.blood`). An average ends where the first of its lines does, since after that it would jump for no reason in the data |
| A thousand readings before and after a date need height, the average of either side, the old average carried on as a dashed line and the difference in figures beside it | Stretches of colour along `x` say their averages with as many decimals as tell them apart, the first runs on dashed, and "down 6.8" stands beside it (`level_lines` in `core/point.blood`). Two or three rows of many dots get a height of 130 to 180 and a scale even beside a `column`. A `note` at one place along many dots brings up before and after in the reply |
| Names of narrow stretches stand over them in full | Words over a stretch run on over free ground up to the next one (`words_to` in `core/zones.blood`) |
| An idea that rests on a number that adds up is shown as that number, with its values, and not as the objects around it | Told in `guide about=drawing` |
| Several figures for each row are compared in columns. Folded into sentences under the rows they can't be, and words about one dot belong at that dot and not at the top | Figures stay in columns while the plot keeps enough room. Second words that are the same in every row are said once, under the heading. A note about one of many dots stands under that dot with a line to it, and the row gets the room (`Aside.spot` in `core/columns.blood`). Folded words break between two things and not inside one, and neither grid lines nor dots run through them |
| A row of dots needs a tick at its middle value to be held against the others | Rows of five dots or more have a line at their median, and the small print says so (`row_middles` in `core/render.blood`) |
| Names and last values stand close to where the lines end. Two lines of words for each push them away, and "27.6 → 41" beside "28.1 → 41.9" is hard to compare | Where the blocks would move further than their own height, the name and the figure share a line, the figures in a column (`core/ends.blood`). Figures at the same place in a column have as many decimals |
| A colour without a reason sends the reader looking for one | A note without a colour, about something several did alike, leaves the line it stands on as it is. It colours a line only when its words name that line, or when nothing else on the page has a colour (`core/point.blood`) |
| Shapes that would lie on each other get a small picture each, with the single weeks thin and their average thick, under a limit with a name | Thin lines and a thick average in each panel of `each=`, a limit named once, and grey panels around the one with a colour (`core/crowd.blood`). In one chart a grey line that leaves the others has its name where it is furthest from them (`core/apart.blood`) |
| A bar stands for its own date. The Mondays of a round scale under bars that are Thursdays are wrong | Up to 14 bars along time have their own date under the middle and their figure on top (`core/stands.blood`) |
| A cause is only understood when its last link is drawn too, and waves and arrow heads worked out by hand come out bent | `guide about=drawing` asks for every link up to the result, and a job for every part. `arrow="1"` and `wave="8"` on a line of a drawing work out the head and the wave (`core/waving.blood`) |

One scene with the whole cause and three numbered notes of a line or two explains more than a long page. A note says in a few plain words what a thing is, and the skill asks for that.

Still missing: a small table lined up under the stretches of a chart, words at the ends of an axis that say which way is which, branch diagrams, lanes with bars and arrows between times, and words for every message of a sequence.

Looking closely at pictures of many other questions finds the small faults: words of a note that vanished when they found no place, a heatmap faded by its own notes, a week that started on Wednesday, a trend in other colours than its dots, axis names that spelled out a formula ("Month ÷ 12" is "Years"), words of a note that stood in the panel of something else, six columns of figures folded into lines of words while the bars kept most of the width, numbers of bars lost behind a target line, the longest bar without its number, folded words on top of bars side by side on a phone, a reused shape that lost the colour of the group it was made in and came out black, words about a narrow stretch that stood far away because a filled gap was taken for a full box, a thin line that led over another point, words of a note on top of the axis, prices without their pence, a colour the agent had asked for that a note on another line turned grey, small print about the whole page cut off under its last picture, letters of a drawing with a place each that stood in a heap, a title about Thursdays that didn't find Thu in the data, pence beside thousands of pounds, a percent sign on a count per hundred, small print that repeated what the chart had just said of its lines or spoke of shading a phone doesn't show, a key with one name in it that the heading had said already. Each became a rule with a test in `core/layout_tests.blood`, `core/plain_tests.blood` or `page/check/check.mjs`.

### Bars made of parts

A chart of steps in time, two versions in each small picture, showed what such bars were missing.

- **Order.** When no two bars disagree about which part follows which, the stack, the key and the colours keep the order of the data, and a bar may leave parts out (`core/turn.blood`). Bars that disagree go by how often a part occurs. A colour picked by hand moves nothing, and a part that would get nearly the same colour by itself takes another one.
- **Numbers.** A number stands in its part when it has 3 px on either side. One that was asked for and doesn't fit stands over the part, and the rows get the room for it.
- **Notes.** Parts have nothing free between them, so a row makes room under it for words about its parts, with a line under each of them (`core/room.blood`). The thin line from words to their mark never runs through a number or other words, and through another bar only if every other place is worse. Words that still have to leave the picture get a number in their colour, and so does the mark.
- **Figures.** A `column` beside small pictures with names in them has one for every name in each picture.

### A look that was asked for

- A given colour is drawn as given. On a light page a fill so pale that it would vanish gets the edge of a card (`page/page.js`); on a dark page a colour too dark to be seen is drawn lighter and the reply says so.
- `ramp=`, `colors=` and `Won=teal` work on the line itself. A colour for a name that isn't in the picture, a colour without a key, and two ways to colour one mark are told, never dropped.
- `thick=` on a bar is its thickness, and a row grows if it has to.
- Marks on the same date share a centre: when bars fill a day, a rule or a dot on that day moves to its middle (`core/centre.blood`).
- Parts whose lengths add up to the same whole in every place have to lie end to end from one line on. If they don't, the reply says so with a spec that does it (`core/endtoend.blood`).
- The rows of a page leave no hole: parts that don't fit on one line share the next one's whole width.
- A figure (`stat`) in a picture that plays is that of the moment on show, unless its own `where` names one.

### What a question costs

`bench/simple.py` asks four plain questions (a trend, a ranking, a comparison, a flow), each in two fresh sessions, and prints seconds, requests and tokens for every build it's given. Its limits only point at a change. The pictures are looked at side by side as well, and a better picture is worth more than a second.

Every session gets a room of its own (`bench/room.py`): a new folder outside every project, with no memory, no personal instructions and no git, so that neither side of a comparison knows more than its question.

- A question about data takes two calls, `facts` and then the page. One call saved a request and about 250 written tokens, but all six pictures drawn that way lacked the line of evidence, and most of their titles only named one number.
- `facts` brings the first rows of a file. Before, agents opened the file themselves to see them.
- Faults cost more than words. Two names in one pair of quotes, a pound sign typed twice and a needless `new` each made agents draw the same picture again.

### Drawings

An `<svg>` where a chart would stand is a drawing (`core/svg.blood` reads it, `core/svg_whole.blood` writes it into the scene as it is, `core/art.blood` lays it out). A model draws well when it is told what makes a drawing good, which is `guide about=drawing` (`DRAWING` in `app/guide.blood`). Etch does the rest, because that is what a model gets wrong or leaves out:

- **Callouts** are notes with a place on the paper. Etch finds room for each, off the strong marks and words of the drawing and off each other, and takes a smaller drawing when that pays. In little room they turn into numbers with their words underneath, and a number stands beside what it is about.
- **Steps** share one size, so that states can be compared. Four tall drawings stand two by two.
- **Values in braces** (`core/braces.blood`) are worked out on the tree of tags, after it is read and before looks are handed down, so a value can never become a tag and passes the same filter as what was typed. In a tag an unreadable formula is wrong, in a text it may be code and stays. A line whose length is an amount gets flat ends, since a round one would add half its width.
- **Data on the shapes.** `rooms shape at=room color=temp` gives each row the shape whose `id` it names (`core/bound.blood` ties them, `core/dye.blood` colours the outlines and writes the labels). The colours, key, facts and tooltips are those of a chart. A shape without a row is pale and named in the reply, but only when it is drawn like those that have one: the terrace of a floor plan isn't a room without a thermometer. A shape that only a filter leaves out says so in other words than one the data says nothing about.
- **How full.** `full=` cuts the outline itself at the level (`core/pour.blood`), so bends, holes, turned shapes and open vessels are right, and no clip has to be carried along. Only a share is taken. A bare 62 is refused with ways to write it, because a level against a guessed top is a wrong picture that looks right. More than all of it is drawn to the brim with its figure on the shape, since a full vessel looks the same at 100% and at 112%.
- **A level is a height unless the line says otherwise.** A gauge on the wall reads height, and most amounts in a table are shares of what fits. The two are the same only where the sides are straight, so `full=area(…)` and `full=volume(…)` measure the outline slice by slice (`level_of`), the second as a body turned around its middle. It isn't guessed from the shape: only the writer knows whether a column is a gauge or an amount.
- **Marks on the paper.** Under a drawing every mark but contours and layouts stands on its paper (`core/paper.blood`): by the numbers of the viewBox with y downwards, as the drawing itself is written, or on the shape that `at=` names. There are no axes, so a column of names or dates in `x=` is refused with both ways out, and so are numbers that lie far beside the paper: such a line was meant as a chart. Rows on one shape stand beside each other, in rows that follow its form, because dots on top of each other say one where there are five. An arrow with `from=` and `to=` ends at the outlines and takes the straightest way that runs over no other shape and no word. A piece such as `person(20)` keeps its own up inside its brackets; `dx=` and `dy=` behind them move the whole of it in the numbers of the paper, as they do for a dot.
- **One drawing in several states.** A step or part with a line that can only stand on a drawing goes on with the last one of its page, and `again` says so for the others (`core/reel.blood`). A step that repeats a mark of the drawing without the word is a chart, and the reply asks. The states share their paper, size, colours and scales.
- **A drawing that plays** is worked out anew for every moment, so a needle, a level, a label and a person all move from one `play=`. The page is sent the first moment whole and of every other only the tags that changed (`core/once.blood`), which is how sixty moments of a plant stay near 200 KB beside the page itself. Numbers in those tags glide from one moment to the next. A level is a window over the whole outline there, since a cut outline has another number of points at every height. `play=` runs the first picture of a page and is refused further down, where it used to be ignored and piled every moment on one chart.
- **A drawing as a mark.** `def lamp = <svg>…</svg>` makes a piece that stands wherever a shape such as `circle(5)` can: on axes, in a grid, on a map, in a web and on another drawing (`core/own.blood`). It is a shape whose outline is its paper, so places, names, hovering and pointing are those of every other shape, and only what is painted differs. Each row works out the braces, `currentColor` takes the row's colour, and the page is sent the first piece whole and of the others only the tags that differ. Its size is the room its neighbours leave, at least 24 px high, because a fixed size was either lost on a wide chart or a heap on a phone. `size=` scales it by area. On a dark page the greys of a piece turn when its face does, or a dark needle would vanish on its dial. There is no shared symbol for equal pieces: 2,000 of eight tags open in half a second, and a chart with more of them wants dots.
- **Whose numbers a note says.** On a drawing a note can stand anywhere, so its `where` doesn't only find a shape, it also says which rows the words are about (`Layer.about`). A `where` that finds no row refuses the picture, and words that go by several rows are told in the reply.
- **Words on a phone.** A shape's own label stays in it: in more lines, then smaller. A short reading beside a shape may touch its edge. What still has no room gets a number where it would begin, counted in reading order, and the reply says which.
- **Nothing calls out.** Only attributes on the list are kept, every value that names something outside the drawing is left out (`calls_out`), animations may only move what is on the list and never a link, and a saved page forbids fetching as a whole. `page/check/silent.mjs` tries 80 ways beside a server that counts.
- **Dark pages.** What lies behind everything (muted, and running across the paper or pale and up against its edge) turns dark, and so do empty plates that were next to white. Things keep their order from dark to light, since that can be the point: a new moon must not shine and a lit cabin must not go out. Our first version turned every grey around and got both wrong. Colours marked `g#rrggbb` in the scene are ground, `#rrggbb` are things.
- **Words** keep their hue and get as light or dark as it takes to read them on what they lie on.

What we learned about the advice: the first drawings had strong colours everywhere, black outlines and plain boxes, and looked poor. A good one has about 20 flat shapes, quiet greys and two strong colours that each meant something. With that written down, six fresh sessions each drew a good picture of something Etch was never tuned on, in 34 to 115 seconds and with no second try at the drawing itself. Flat pale fills with a thin outline look better than gradients and soft shadows. One large word that says how each moment ends, with a tick or a cross, helps, and so does a second view of the same moment lined up with the first. The advice says all of this now.

### What a page to send holds

A page that is saved (`-o`, or the page for an app that can't show pictures) goes to people who never saw the data. So it is drawn a second time, from data in which every column that its picture doesn't show is blank (`core/shown.blood`, `Desk.kept`). A column is shown when a line draws it as it is: an axis, a colour, a label, `tip=`, the names of boxes. One that is only tested, sorted by or added up is used and not shown. Tests and totals read the true values (`true_cell`, `true_nums`); everything that Etch writes by itself, such as hover cards, names and titles, reads the blank ones. That way round a new feature can't bring a name along by accident.

- **The lines under "Drawn from"** have `…` for every value that nobody can see in the picture (`core/masked.blood`), such as the names a `where` leaves out. Remarks are left out.
- **Rows keep their numbers** only between pictures where a reader could match the marks by eye (`Palette.tie_rows`). Otherwise two harmless pictures side by side would say who is who.
- **Data that was typed** is called "typed data", and files go by their names without folders.
- **The reply** names the columns that hover cards do without, and how to put one in. Pictures in a chat keep their full hover cards.

The page still has the marks in the order of the file, and an average over one row is that row's number.

### Changes

`core/change.blood` lays a change over the text of a spec, and the new text is read like any other. So a changed picture is the same as one drawn from the whole spec, and every rule holds for both.

- Etch never guesses between two meanings. A mark on several lines, or a whole new line without `+`, comes back as WRONG with the ways to say it, and the picture stays as it was.
- A key goes to the main line, which is the first that isn't a rule, a text or an arrow, and to the lines that said exactly the same.
- A filter takes the place of tests on the same columns wherever they stand, also inside a `set`. Otherwise it holds for the whole view, and for every view when no tab is named.
- Line numbers are those of the spec before the change. The answer lists the changed lines under their new numbers.
- `-where` takes the main line's tests, and the same ones on other lines. A dot on the highest value keeps its own test, or it would become a dot on every value.
- Lines told apart only by colour stay apart when one colour takes the place of the names: the column becomes their `by=`.
- A change with a mistake in it changes nothing and gets no name, whether the spec or the drawing found the mistake. Only what never was a whole picture gets one, so that two mistakes can be put right one after the other.
- `#k3f9, more.csv` is that picture with more data. Two names are the data of both, for a new spec.
- `app/memory.blood` keeps the specs. A picture's name comes from its data and its spec, so the same picture always has the same name. It keeps where the files are as well. A page that is saved (`-o`, or the link for an app without pictures) has only their names (`page_to_keep` in `app/picture.blood`), and a file is never named by more of its folders than it takes to tell it from another.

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
- **Grey first, one thing in colour:** with a note, a `focus=` or a `vs=`, what the picture is about gets blue (or red when the note says red) and the rest is grey. A stack of more than four colours picks out the one or two that are named. A colour stays with its name through the big numbers, the main chart and the parts below.
- **Averages where a line jumps:** a series that changes level at a note or a change of colour gets a thick line per stretch at its average, over the pale readings, and "Thick lines are averages." in the small print.
- **What explains is lower than what answers:** the charts of a `part` are lower than the first one, and a chart whose name only repeats the heading of its part loses it.
- **Notes stand where they belong:** a note finds its place from `where` or `x=`, and goes above when it would cover bars. Charts that fill their area keep numbered notes above.
- **Big numbers are the key:** a `stat` line with the name of a colour gets its dot, and the legend goes.
- **Said once:** an axis title that the title or subtitle already says is left out.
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

## Questions about code

There is no picture for code. Files, links and commits are tables like any other, and `guide about=code` (`CODE` in `app/guide.blood`) says where to start with each question. The tool's own text only points there, since it is paid for on every request and is nearly as long as Claude Code allows. Where the rules come from, and how sure they are:

| Rule | Source | How sure |
|---|---|---|
| Settle one question first. No picture shows a whole system. | Kruchten 1995, SEI, Brown, Fowler; no study found | experts agree |
| One level of detail and one kind of arrow. | the same | experts agree |
| Links come from a script, and what is left out is said. | ToCS 2026: one strong model named links with 98% precision but found only half of them | measured |
| About 20 boxes, 50 with few links, then group, cut down or use a grid. | Yoghourdjian et al. 2020: people fail half the time at 100 boxes with 2 links each, 75 with 4, 50 with 6, in still pictures | a cap is measured, the number is ours |
| Where bugs are likely needs history, not size alone. | Nagappan and Ball 2005, Nagappan et al. 2008, Hassan 2009; all correlations | measured |
| What is risky is found by reading. | our own trial: told to chart history, an agent named the most edited file and missed code that could delete a user's data | one trial |
| What could break and what has changed together are two things. | Geipel and Schweitzer 2012; Ajienka and Capiluppi 2017 | measured |
| Sorted bars for "which has the most". | Wettel et al. 2011: a spreadsheet beat the 3D city on exact answers | measured, small |
| A grid for layers and loops. | Sangal et al. 2005, who make such a tool | opinion |
| Where to start is a suggestion. | nothing found | not known |
| "Why" is answered in words. | LaToza and Myers 2010: the most asked of the hard questions | the need is measured, the answer is ours |

Whether pictures of code made by an AI help anyone understand it faster has not been studied, as far as we found.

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

A drawing is `{"k":"art","x":0,"y":0,"w":446,"h":164,"vb":"0 0 640 236","art":["g",{},[…]],"c":"ink"}`, its tags as `[name, attributes, children]`.

Text `y` is the baseline, and `b` its pieces, each with 1 if it is bold. `on` names the colour token of the mark a text sits inside, so the page can pick ink that reads on it. `ends` holds the ids a line joins.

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
- T3 puts a picture in the chat for every call of a tool with that address. Claude Code looks at its picture and draws again until it is right, so the person saw every draft. For Claude Code in T3 Code (`desk.drafts`) `draw` therefore has no address, and a tool `show` with the name of the picture has it. Agents that get no picture of their page keep the one call.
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
