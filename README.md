# Etch

Turns any data into an interactive picture from a few short lines. The person gets the picture. The agent gets the facts in it as text, so it can check its work without looking.

```
etch gapminder.json "dot x=fertility y=life_expect size=pop color=cluster label=country play=year" -o page.html
```

A public package would be called `etch-viz`, because `etch` is taken on npm, PyPI and crates.

There are no chart types. Nine marks (`dot bar line area box cell arrow text rule`) combine with keys (`x= color= each= in= play=`) and places (`layers web tree pack map rail`), so charts, networks, treemaps, sequence diagrams, schemas, boards and maps are all written the same way.

## Try it

From this folder, in Git Bash:

```
out/etch.exe gallery/data/gapminder.json                  # what the data holds, and a first picture to try
out/etch.exe gallery/data/miserables.json "box web color=group" -o out/page.html
out/etch.exe guide                                        # the whole language on one page
```

Data can be CSV, JSON, YAML, TOML, XML, a log, a Markdown table, Mermaid, DOT, or `a -> b: label` lines. Give several files with commas between them.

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
node page/check/host.mjs                    # the page inside a host like T3 Code
```

`DESIGN.md` has the rules each part follows.
