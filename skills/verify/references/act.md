# Step protocol (`act`)

Each action waits for the UI to settle, checks the done condition and returns a verdict
or a fresh control table. Use numbers only from the latest table.
Give `act start` exactly one of `--until-testid`,
`--until-selector`, `--until-expr`.

`--until-expr <js>` and `act wait --expr <js>` wait for a state no element shows (data loaded, an
animation over): a JS expression in the page that holds while truthy, or, when it returns a promise,
once the promise resolves, whatever its value. One that throws or rejects does not hold yet. Both run
page JS, so both need `"allowEval": true`, at recording and at replay; without it they are refused
(`… evaluates JS in the page. Set "allowEval": true in agent-view.config.json to enable it.`). A load
longer than a step's 10 s is the until's job (`--timeout`). `${NAME}` in an
expression is a parameter, pasted in as raw text: an uppercase JS template-literal slot reads as one, and
a value holding a quote breaks the expression.

```bash
agent-view act start --until-testid workspace-root   # new session for this CDP port; prints the table
agent-view act start --until-selector ".dashboard" --max-steps 20   # budget, default 30
agent-view act table                    # re-snapshot, print the table
agent-view act click 3                  # row numbers refer to the LAST printed table
agent-view act dblclick 3               # double-click (fires dblclick); recorded and replayed as such
agent-view act rightclick 3             # right-click (fires contextmenu); then pick the menu row from the next table
agent-view act click "css=#content-area canvas@120,80"   # what is no row: testid=<id> | css=<selector>; @x,y = px from its top-left
agent-view act rightclick 3@10,5        # a row, at a point of it; without @ — its centre
agent-view act click "scene=Tower 3"    # cesiumjs: a scene object by id, name or label, as click --scene; the step and replay wait for it up to 10 s (a camera still flying)
agent-view act goto "Tower 3" --height 2000   # cesiumjs: a step moving the camera, as scene --goto (lon,lat[,height] too: act goto -70.5,-33.25); --param HEIGHT=2000 saves the height as ${HEIGHT}
agent-view act click 4 --modifiers ctrl # keys held: alt|ctrl|meta|shift, comma-separated; recorded and replayed (ctrl = add to a selection)
agent-view act hover 3                  # pointer onto row 3 and rested 1 s, as `hover` (a tooltip); targets of act click: testid=, css=, @x,y, scene=
agent-view act hover "scene=Tower 3" --hold-ms 1500   # a hover preview opening after a delay; a hold other than 1000 is saved with the step
agent-view act type 1 "admin"           # fill; a native slider row takes a number: act type 53 0.5
agent-view act select 4 "Monthly"       # native <select> only
agent-view act scroll down              # wheel ~0.8 viewport at its centre; also `up`
agent-view act scroll down testid=properties-panel   # wheel over a row / element: a panel scrolls only under the pointer
agent-view act key ctrl+z              # keys to whatever has focus, as `key`; recorded and replayed
agent-view act key ctrl+d testid=editor-stage   # aimed first: pointer onto it, focus into it (a row or css= too); replay waits for it as for a click
agent-view act key ctrl+v "css=#content-area canvas@700,650"   # aimed at a point of it (an empty spot of a canvas); replay does not hit-test a point
agent-view act do "type 2 root" "type 3 secret" "click 1"   # several ops, all numbered from ONE table; stops at the first BLOCKED/DONE/error
agent-view act drag 5                   # pointer-drag row 5 onto the viewport centre
agent-view act drag 5 2                 # … onto the centre of row 2
agent-view act drag 7 testid=dashboard right   # … onto any visible element by test id, 20 px inside its right edge
agent-view act drag 7 center left       # … near the viewport's left edge; edge: left|right|top|bottom|center (default)
agent-view act drag "css=canvas@10,10" "css=canvas@200,150"   # from a point to a point: a selection frame on a canvas
agent-view act drag 7 "css=canvas@300,200"   # a tree row dropped at a point of the canvas
agent-view act drag 7 5 --html5         # a native drag-and-drop (a `draggable` row) instead of pointer events
agent-view act wait                     # no action: settle up to 3 s, print the table (not a step)
agent-view act wait --expr "window.app.store.loaded"   # a step: wait up to 10 s until it holds; replay waits on it too
agent-view act start --until-expr "document.fonts.ready" --save editor-ready --in editor   # done when the promise resolves
agent-view act save login --in auth     # writes <project>/.agent-view/scripts/auth/login.json + the index.md files, prints the path
agent-view act start --until-testid x --save auth-login --in auth   # same, written automatically on DONE (one turn fewer)
agent-view act start --until-testid settings-root --save settings-open --in settings --after auth-login --note "opens settings; the settings page is shown"
agent-view act save settings-open --in settings --after auth-login --note "opens settings; the settings page is shown"   # --note / --after on either
agent-view act save tree-row-select --in files --param ROW=files/docs/readme   # each occurrence of the value saved as ${ROW}; --param on start too, repeatable
agent-view act save tree-row-select --in files --param ROW=files/docs/readme --param-note "ROW=tree id of the row"   # what ${ROW} stands for: in the JSON, not the index; on start and save-use-case too
agent-view act save project-import --in projects --timeout 120   # replay waits up to 120 s for the until (default 15)
AGENT_VIEW_SECRET=… agent-view act replay auth-login   # re-run it with no model; exit 0 DONE, 1 FAIL, 3 STALE, 2 error
ROW=files/docs/changelog agent-view act replay tree-row-select   # ${ROW} filled from $ROW, in the after chain too
agent-view act list                     # sections of the store; needs no running app
agent-view act list files           # the steps and use cases of one section (and of the sections below it)
agent-view act delete tree-row-old      # removes the script and regenerates the indexes; needs no running app
agent-view act save-use-case file-open-use-case --in files --until-testid file-card \
  auth-login 'project-open PROJECT=${PROJECT}' "tree-row-select ROW=files/docs/readme timeout=30" --note "opens the file card; the card is shown"
```

Scripts live per project in `<project>/.agent-view/scripts/`, `<project>` being the directory of
`agent-view.config.json`. In a git worktree they go to the **main** checkout (same subdirectory), so
every worktree of a project shares one store. The store is split into **sections**, subdirectories named
after screen areas (`auth`, `tree`, `editor/canvas`). A step or use case lies in the area of its done condition:
the screen it sits on, not the component (`billing__invoices__…` → `billing`; a widget on the workspace →
`workspace`), not the areas it passes through on the way. There is no `shared/`: any script is reusable from where
it lies. `act save` / `start --save` need `--in <section>`. A name is unique across the whole store and is
all `replay`, `--after` and a use case use — moving a file to another section breaks nothing; saving a
name that lies in another section is refused. A script in the store root (saved before sections) still
replays and is listed as "In no section yet"; a name missing from the store is read from the old
`~/.agent-view/scratch/<name>.json` (read-only).

`act delete <name>` prints `Deleted <path>`; it refuses a script a use case or an `after` still names,
listing every one (`act delete scene-open — still named by pick-use-case (a step), tree-row-select
(after): delete or re-save them first`), and a name not in the store (`— no such script in <store>`).

Each save and delete rewrites `index.md` in every section and in the store root. `act list` prints the root one,
`act list <section>` one section — read the section before recording, a step you need may be there:

```
C:\proj\.agent-view\scripts · replay: agent-view act replay <name> · one section: act list <section>
- `auth/` — 1 step
- `files/` — 2 steps, 1 use case
- `settings/` — 1 step

C:\proj\.agent-view\scripts\libraries · replay: agent-view act replay <name>
Steps:
- [project-open](project-open.json) — opens the project; the tree is shown · params PROJECT · after auth-login
- [tree-row-select](tree-row-select.json) — selects a tree row; the row is highlighted · params ROW
Use cases:
- [file-open-use-case](file-open-use-case.json) — opens the file card; the card is shown · params PROJECT · requires files/fixtures/docs.sh
```

A line is `- [<name>](<name>.json) — <note> · params … · after <step> · requires <fixture>`, empty fields
left out; the until, the steps, the start route, the timeout and the param notes are only in the JSON.
The note says what happens in the app; a check outside it (a file's content, a checksum) belongs to the
test scenario, not to the script. Save refuses, with nothing written — `start --save` before the run, but
for a param note, checked at DONE:
- a `--note` over 120 characters or on several lines — one sentence, what it does; how it ends;
- a `--param-note` for a parameter the script does not take;
- a uuid anywhere in the script — until, steps, a `--param` value, the note, a param note
  (`"…" holds a uuid, which differs between projects and machines — target by visible text or a path`).

**Use cases.** A saved `act` run is a **step**: one small action, reusable. A **use case** is a user
goal made of saved steps, in order, with a done condition of its own; its name ends in `-use-case` (a
step's never does). `act save-use-case <name>-use-case --in <section> --until-testid|--until-selector|--until-expr …
"<step> [NAME=value …] [timeout=<s>]" …` needs no running app; it refuses a step not saved, a parameter a
step takes but the entry does not bind (`"tree-row-select" needs ROW — "tree-row-select ROW=…"`), an
empty value, one it does not take, and a `--requires` that is not a file under `<section>/fixtures/`. A value may be `${NAME}`, filled from the env var `NAME` at replay, so one step can
appear twice with different values. `timeout=` overrides the step's own. `--requires <path>` (repeatable)
names a **fixture** — setup outside the UI (files on disk) kept in `<section>/fixtures/`: replay never
runs it, it only prints `requires (not run by replay): <path>` under the verdict. A use case prepares its
data through its own fixtures and assumes no other use case ran: use cases replay in any order. Inside a use case the
steps' `after` is not run; the list is the whole order. Replay skips only its leading steps whose until
already holds (project open, scene open); from the first one not reached, every step runs — a later step
whose until holds from the start (a dialog closed, a tab active) is not a reason to skip the ones before it.

Parameters: `--param NAME=value` (NAME of `A-Z 0-9 _`) replaces every occurrence of the value in the
steps' test ids, names and typed text, a goto's `--height` and in the until with `${NAME}`, longest value first; a value
found nowhere refuses the save (`--param ROW: "…" is in no step and not in the until`). Replay takes
each `${NAME}` from the env var `NAME`, for every script of the `after` chain; scripts without
placeholders replay as before.

Empty store: `No saved scripts in <store> — record one with act start … --save <name> --in <section>`. `start` is
recorded at `act start`: the hash route, else path + query of an http(s) page (never the origin);
informational, replay does not navigate there. `--after <name>` names a prerequisite (a login).

Table — interactive controls visible in the viewport, renumbered from 1 on every print, capped at
150 rows (`… N more below — act scroll down`). Named `alert` / `status` nodes (a snackbar) are listed
too, so the driver sees why a form came back. A field wrapper that boxes a field of its own role
(Vuetify `v-field` around its input) is folded into the inner one. After the AX rows come `item`
rows: elements with no interactive role but a test id and computed `cursor: pointer` (a
`<div @pointerdown>` widget-bar entry), so they can be clicked or dragged; one inside a control is
that control. Password values print as `••••`, or `empty`:

```
act step 2/30 · 14 controls · until testid "workspace-root"
[1] textbox "Login" testid=login-input · "admin"
[2] textbox "Password" testid=password · ••••
[3] button "Sign in" testid=login-btn
[4] checkbox "Remember me" · checked
```

First line of an op's output:

| Line | Meaning |
|---|---|
| `✓ click [3] button "Sign in" · 240ms` | acted and settled; the new table follows |
| `✓ rightclick [5] treeitem "Scene 1" · 180ms` | same for `dblclick` / `rightclick`: the line names the op |
| `✓ ctrl+click [4] treeitem "Gauge" · 160ms` | `--modifiers`: the keys held prefix the op |
| `✓ click [3] button "Sign in" · window reloaded · 900ms` | the window reloaded under the action (login); settled on the new document |
| `✓ drag [7] item "Chart" testid=widget-bar__chart → testid=dashboard right · 310ms` | dragged: `→` names the target and edge |
| `✓ click css=#cv @120,80 · 150ms` | a point of an element: `@x,y` from its top-left |
| `✓ drag css=#cv @10,10 → css=#cv @200,150 · 200ms` | point to point |
| `✓ scroll down testid=properties-panel · 120ms` | wheel over that element |
| `✓ key ctrl+d → testid=editor-stage · 210ms` | keys pressed; `→` names where they were aimed |
| `✓ hover testid=gis-btn · 450ms` | pointer brought in and rested its hold; the time is the settle after it (`hover scene=x at (640, 410)` for a scene object) |
| `✓ wait expression "window.app.store.loaded" · 400ms` | `act wait --expr` held; recorded as a step |
| `DONE: until testid "workspace-root" · 3 steps · 4.1s` | until condition visible; nothing follows |
| `BLOCKED: [3] button "Sign in" is gone` | row no longer on screen, no unique match; fresh table follows, nothing was done |
| `BLOCKED: [3] covered by div.overlay testid=spinner` | something else receives the click; fresh table follows, nothing was done |
| `BLOCKED: step budget 30 exhausted` | `--max-steps` reached |

`act wait` runs even after the budget is spent. Errors (non-zero exit):

- `` run `agent-view act start` first ``, `act start --until-testid <id> | --until-selector <css> | --until-expr <js> — exactly one`
- `wait expression "…" not true after 10s — not recorded` (`act wait --expr`; also `still pending`, `threw <error>`)
- `click scene=Tower 3 — Scene object "Tower 3" is covered or off screen after 10s — not recorded` (a scene
  object missing or covered for 10 s; also `hover scene=…`, `goto Tower 3 --height 2000 — …`); with no engine or an adapter that
  cannot locate, the error alone, at once
- `--height <metres>: "x" is not a number`, `height given twice: in 10.5,45.25,5000 and as --height 2000` (`act goto`)
- `` this act run is DONE — `agent-view act start` for a new one `` (any step after DONE; `table` / `wait` still work)
- `No row [n] in the last table (1-N)`
- `[n] is a <role>, not a field — pick a textbox, combobox or slider row` (`type` on a row that takes no value);
  `No input or textarea at or inside the element` (`type` on a native `<select>` — use `select`; on an ARIA
  slider with no `input type=range` — use `act key ArrowRight <n>` on it)
- `not a native select — click it`, `No option "x" in [n]`
- `act do: "…" — each step is click|dblclick|rightclick|type|select <n> [text]` (checked before any step runs; a
  failing step prints the `✓` lines of the ones before it)
- `act key <keys> [n | testid=<id> | css=<selector>][@x,y] — keys: ctrl+z, Escape, "ArrowDown ArrowDown Enter"` (after
  a bad chord's own line, as for `key`),
  `act scroll <up|down> [n | testid=<id> | css=<selector>]`,
  `` act drag <n | testid=<id> | css=<selector>>[@x,y] [to[@x,y]] [edge] [--html5] — edge is one of left|right|top|bottom|center ``,
  `act click <n | testid=<id> | css=<selector>>[@x,y]`, `--modifiers x — comma-separated alt|ctrl|meta|shift`,
  `act hover <n | testid=<id> | css=<selector>>[@x,y] | scene=<object> [--hold-ms <ms>]`, `--hold-ms x — whole milliseconds, 0 to 10000`
- `No element matches testid "x"` / `None of 3 element(s) matching selector "…" is visible` (a `testid=` / `css=` target)
- `act save <name> --in <section>: the area of its done condition …` (no or bad `--in`; `act start --save` checks it
  up front), `"x" already lies in tree — save it into --in tree, or move or delete <path>`,
  `act save x-use-case — a recording is a step, its name does not end in -use-case`

The saved script names each control by test id, else role + name — never by row number — plus which
of several visible controls sharing that role + name it is (the × of every tab, `#2` in replay lines);
a `testid=` / `css=` target is saved as given, with its `@x,y`. It stores no password. `act replay`
runs it inside the server: each step waits (50 ms polls, 10 s cap) only for its own control to be on
screen, enabled and uncovered, then acts (a `testid=` / `css=` target: on screen and uncovered; at a
`@x,y` point, on screen only); a control found but not yet drawn (a virtual-list row, a list
re-rendered under it) is found again and acted on within the same 10 s; a window reload mid-run is
ridden over. A `key` step aimed at a target waits for it the same way; one without presses at once.
A `hover` step waits as a click does, on screen and uncovered, except that a disabled control is
hovered too (its tooltip says why it is disabled); a `scene=` hover waits as a scene click, then rests
the step's hold.
A `wait --expr` step gets 10 s. The until then gets
15 s, or the script's `--timeout`. The `after` chain runs first, checked nearest-first (once, no wait):
the nearest prerequisite whose own until already holds is skipped together with every one before it,
and the ones after it run; the main script's until is not pre-checked. A use case runs its steps the
same way, labelled `step` instead of `prerequisite`. Its one line, ending in the total time:

| Line | Exit | Meaning |
|---|---|---|
| `DONE: replay login · 2 steps in 0.1s, then testid "x" · 1.8s` | 0 | until met; the steps took 0.1 s, the app the rest |
| `DONE: replay settings-open · after login skipped · 1 steps in 0.1s, then testid "y" · 0.6s` | 0 | same; prerequisites listed `skipped` or `ran` |
| `DONE: replay file-open-use-case · auth-login skipped, project-open ran, tree-row-select ran, then testid "file-card" · 4.2s` | 0 | a use case: each step `skipped` or `ran` |
| `FAIL: prerequisite login — steps ran, testid "x" not visible after 15s · 16.2s` | 1 | a prerequisite did not reach DONE; its step lines read `FAIL:` / `STALE: prerequisite login: step 2/2 …` |
| `FAIL: step project-open — steps ran, testid "tree-root" not visible after 60s · 61.0s` | 1 | same for a use-case step; its step lines read `STALE: step project-open: step 1/2 …` |
| `FAIL: replay login — steps ran, testid "x" not visible after 15s · 16.2s` | 1 | the app did not answer — likely a bug |
| `FAIL: step 2/2 click button "Sign in" testid=login-btn — still disabled after 10s · 10.4s` | 1 | the control is there but stayed `disabled` / `covered by …` — likely a bug |
| `FAIL: step 1/2 click testid=filter-icon — still covered by div.v-overlay__scrim after 10s · 10.2s` | 1 | same for a `testid=` / `css=` target: a dialog or overlay left open over it |
| `STALE: step 2/2 click button "Sign in" — not on screen within 10s · 10.3s` | 3 | the script no longer fits the app — re-record it |
| `STALE: step 3/3 drag target testid=dashboard not found · 10.5s` | 3 | same, for a drop target |
| `STALE: step 1/2 select combobox "Period" — no option "Monthly" · 0.2s` | 3 | same, for an option (or `not a native select`) |
| `FAIL: replay data-load — steps ran, expression "window.app.loaded" not true after 15s · 15.3s` | 1 | an `--until-expr` never held; also `still pending`, `threw <error>` |
| `FAIL: step 2/3 wait expression "window.app.loaded" not true after 10s · 10.2s` | 1 | a `wait --expr` step never held |
| `STALE: step 2/3 click treeitem "readme" — Could not compute box model. · 10.4s` | 3 | the control was found but never drawn, or kept being re-rendered, for 10 s |
| `STALE: step 2/3 click button "Close" — <CDP error> · 0.4s` | 3 | acting failed otherwise (a panel that toggled shut); input already sent is never repeated |
| `` STALE: step 1/2 goto Tower 3 --height 2000 — No scene object "Tower 3". Run `agent-view scene` after 10s · 10.2s `` | 3 | a scene step's object stayed missing; `FAIL` (1) when it stayed covered |

A `FAIL` or `STALE` line is followed by `on screen: status "Server unavailable", alert "…"` when the page
shows notices (`alert` / `status` roles with text: a snackbar, an error banner) — the app's own word on
why, read before guessing.

Exit 2, message on stderr: the replay could not run — `No saved script "x"` (also for a missing
prerequisite), `"x" types a password — set AGENT_VIEW_SECRET`, `"x" has no done condition`,
`"x" after-chain loops: x → login → x`, `"x" evaluates JS in the page … allowEval …` (an expression
anywhere in the chain, without `allowEval`), `"x" needs ROW, SCENE — set as env vars` (checked for the whole
chain before any step), `"x-use-case": step "y" needs ROW — bind it in the use case`,
`"x": goto Tower 3 — --height <metres>: "abc" is not a number` (a `${HEIGHT}` filled with no number, checked
the same way), and for a scene step with no engine or an adapter that cannot locate, `step 1/2 goto Tower 3 — <error>`. A use case with
`requires` adds a second line under its verdict: `requires (not run by replay): tree/fixtures/stub.sh`.
