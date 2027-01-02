# How an open chat gets a new Etch by itself

`etch mcp` is a starter (`app/starter.blood`). It stays as long as the chat, runs the server as a second process, `etch mcp behind 1`, and passes every line on, byte for byte. When the file it was started from changes, it starts the new program and goes over to it between two lines. No app needs another setting.

## What the two say to each other

The starter knows no JSON. An open chat keeps the starter it began with, so it should rarely change, and what matters is decided by the server. The server ends its answer to each line with a mark, a line that begins with the byte 30 and never reaches the chat:

| Mark | Meaning |
|---|---|
| `hello 1 TOOLS` | Ready, speaks protocol 1. `TOOLS` changes when a description does. It comes after the server has drawn a small picture for itself. |
| `busy REPLY` | Before a request: what the chat gets should the server not live to answer. |
| `done` | The answer is complete, even if there was none. |
| `done keep` | A later server has to hear this line too: the opening of the chat, and the first time the app asks for the page. |
| `done worked` | It was a call, and it is answered. |
| `done bad` | The line was refused. A new server that says so of a kept line isn't used. |

The starter has one line of its own, `rest`: the server is only kept in reserve and lets go of its browser.

A server that no longer speaks protocol 1 doesn't get into chats that were opened with it. The version they have goes on.

## Going over

Before it passes on a line, with nothing in progress, the starter looks at the file (time, size, number on the disk). If it changed:

1. It waits for its turn. Chats of one person go over at least a second apart. One that has to wait answers with the version it has and asks again at its next line. A chat that isn't used starts nothing.
2. It checks that the program is whole: every part that its header names is there. A half-copied one never starts.
3. It starts the program, waits for `hello`, sends the kept lines and drops the answers.
4. If the file changed again meanwhile, the new server is let go and the next line tries again.
5. It announces other tools with `notifications/tools/list_changed`. An app that ignores this goes on with the old description, and old calls still work.

## When a new version fails

**It isn't ready.** The old server goes on, and stderr says why. The same file is tried again after a minute, another one at the next line.

**It fails at a real call.** The old server stays in reserve until the new one has answered three calls. If the new one ends, or gives no answer for a minute, the old one answers that same call and goes on. That file isn't tried again.

**It ends later, with nothing in reserve.** The chat gets an answer that says that Etch broke off, a new server starts, and the next call works.

**It draws something wrong.** No program can tell. Put the earlier one back in its place and open chats go over to it as to any other, as long as it has a starter.

If half an answer has reached the chat it can't be taken back. The chat closes then, as it did before there was a starter.

## Pictures on screen

Names such as `#k3f9` are files on the computer, so they outlive the server. A page sends `redraw` with the number of the format it reads (`FORMAT` in `page/page.js` and `app/server.blood`). The number goes up only when a page on screen couldn't show a newer drawing, not when it would only miss something in it.

A server of another format sends its own page with the picture in it. The old page puts it in its place and stands between it and the host: it answers the greeting, with the filters in `etch.only`, and passes on the rest. Where that doesn't work, the old picture stays and says "Ask for it again." So do pages from before the number, once the format changes. The names `data`, `spec`, `only`, `since` and `format` stay for good.

## Ending

The server ends when its input closes. If the starter is ended by force, Windows ends the servers with it through a job object that leaves out what they started, so the keeper of the browser can still clear up. Elsewhere a small thread in the server looks twice a second whether the starter is still there.

## Off switch

`ETCH_NO_SWITCH=1` runs the server without a starter. The benchmark and the checks set it, except `page/check/switch.mjs` and `setup/check.mjs`, which test the change itself.

## Checks

- `page/check/switch.mjs PROGRAM STAND` plays the chats. `stand/` is a small program that takes the place of a version that fails in a given way.
- With `browser` behind it, it checks the pictures for the agent and that no browser is left.
- `page/check/host.mjs` has the change of pages, and the pages of 0.1.0 and 0.2.0 with this server.
- `setup/check.mjs` updates twice while a chat is open.
