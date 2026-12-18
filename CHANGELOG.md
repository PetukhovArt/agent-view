# Changelog

## Unreleased

- Added native act-decider setup for Antigravity CLI and Codex alongside Claude Code, with direct recording and replay through verify when delegation is unavailable.

- Changed verify to check that a completed recording was saved and report missing recordings separately.
- Changed UI recording to use Balanced at medium effort and visual checks to use a vision model at high effort.

- Added npm provenance: each version is published from the GitHub release workflow through npm trusted publishing, with a signed statement of the commit and workflow that built it

## 0.28.0 (2026-11-23)

- Added `audit --scene`: audits a canvas scene through the app scene hook, whose nodes may now carry `bounds` (page CSS px), `id` and `parent`; reports `scene-text-out`, `scene-overlap` and `scene-offscreen` in the same shape and exit codes as `audit`, and exits 2 saying so when the engine, the hook or the nodes give no bounds

- Added `audit`: reads the window's layout and reports offscreen, clipped, text-clip, overlap, target-size and contrast findings (one line each, `--json`, `--rules`, `--root`, `--min-target`, `--shot <png>` draws the rects); exit 1 on an error finding, 2 when it cannot run; under `emulate --pointer coarse` the target-size minimum is 44 px and an error

- Added `emulate`: a window's viewport (`--width`, `--height`, `--scale`), `--color-scheme light|dark`, `--pointer coarse|fine` (coarse turns touch emulation on) and `--reduced-motion`, kept until `--reset` so `screenshot`, `act` and the rest see it; no flags prints the state, `--json` prints it as JSON

- Added `screenshot --out <path>`: writes the PNG to that path, creating its directories, instead of the temp dir

- Fixed `audit` `clipped`: an icon, image or control cut by a `text-overflow: ellipsis` or `line-clamp` box is now an error (only the truncated text is exempt), and content in a scroll container that a scroll reaches (a column scrolled out of a table inside an `overflow: hidden` panel) is no longer reported as cut by the panel

## 0.27.0 (2026-11-13)

- Added install of the `verify` skill for Codex (`codex plugin marketplace add PetukhovArt/agent-view`) and for Cursor, OpenCode, Grok and other agents (`npx skills add PetukhovArt/agent-view`)
- Added elements inside iframes to every element command: an iframe the window's process renders (an embedded same-origin SPA), and the iframes nested in it, print in `dom` under their `Iframe` node, and refs, `--filter`, `--testid`, `--selector`, `wait`, `key`, `upload`, the `act` table and steps and `act replay` find and click elements in them at their point on the page. They used to answer `No element found` and act-decider clicked such an app by pixel. An iframe another process renders (a cross-site one) is still not searched, and `dom`, the `act` table and every not-found error now end with `Not searched: cross-origin frame in another process, out of agent-view's reach: <url>` instead of a bare not-found.
- Added `"webgl": { "engine": "app-hook" }`: `scene`, `snap`, `click --scene`, `scene --goto` and the act `scene=` / `goto` steps on any engine (MapLibre, three.js, a 2D canvas) through a Scene Hook the app sets, `window.__AGENT_VIEW_SCENE__` with `nodes()`, `locate(query)` and `goto(target)`. The contract is in the verify skill's command reference, Scene section. With no hook on the page `scene` prints `No scene: window.__AGENT_VIEW_SCENE__ is not on the page, …` and a scene step waits for it. See ADR 0009.
- Added `key <keys>` and `act key <keys> [target]`: real key presses over CDP, any hotkey — chords of `alt|ctrl|meta|shift` and any DOM key name or one character (`ctrl+z`, `ctrl+shift+z`, `Escape`, `F5`, `MediaPlayPause`, `"ArrowDown ArrowDown Enter"`). The page gets `key`, `code` and `keyCode` as a US keyboard sends them, the modifiers pressed as keys of their own, and a printable key types into a focused field. With `--testid` / `--selector` (or an `act` target) the keys are aimed first: the pointer moves onto the element and focus goes to it, so a hotkey scoped to a panel reaches it; an `act` target takes `@x,y`, a point of it (an empty spot of a canvas). `act key` is recorded and replayed; replay waits for its target as for a click.
- Added `hover` and `act hover <target>`: the pointer comes onto an element or a scene object as a user's does, in a series of `mouseMoved` from where it last was, then rests on it `--hold-ms` (default 1000, at most 10000), so `mouseenter` / `mouseover` / `pointermove` fire and a tooltip, a hover preview or a highlight opening after a delay shows. `hover` takes the targets of `click` (ref, `--filter`, `--testid`, `--selector`, `--pos`, `--scene`); `act hover` the targets of `act click` (row, `testid=`, `css=`, `@x,y`, `scene=`). `act hover` is recorded and replayed; replay waits for its target as for a click, but a disabled control is hovered too (its tooltip says why).
- Added `act type <n> <number>`, which sets a native slider row (`input type=range`), recorded and replayed like a field. It used to refuse the row as `not a text field`.
- Added dedicated workers (`new Worker`): they show up in `targets` and answer `eval --target` and `heap take --target`: they are reached through their page. Electron leaves them out of the DevTools target list, so they were missing. A worker the list does carry is reached through its page too, not over a connection of its own, which timed out in one app (`CDP session setup for worker timed out`). `console`, `logs` and `network` still do not see them.
- Added shared workers to `network`: the `fetch` / XHR of a `SharedWorker` list with the page's, each line ending `[shared_worker:<id8>]`, and `--target`, `--follow`, `--until` and `--req` work on them. `network --target <worker>` used to print `(no network activity)` while the worker was talking to its server. With `captureBody` the request body is kept at once and the response body is fetched when `--req` asks for it: a response body asked of a worker that has just ended kills the whole app (Chromium and Electron, every time), so it is never asked then, and `--req` prints `response body: unavailable: <why>`. See ADR 0010.
- Changed a replay `FAIL` or `STALE` to be followed by `on screen: …` with the notices the page shows (`alert` / `status` roles: a snackbar, an error banner), so a refusal the app reported is read instead of waited out in silence.
- Changed a command without `-w` to stay in the window the previous command on that CDP port used, while it is open. A popup the app opened used to take every later command.
- Changed `eval` of an expression that returns a Promise, without `--await`, to exit 1 with `The result is a Promise, still running in the page. Add --await to get its value.` It used to print `{}`, as if the call had done nothing.
- Changed an `eval --await` that hits the 45 s deadline to say the Promise still runs in the page and that what it patched stays patched until it settles. A probe re-run after the timeout used to wrap its own still-installed patch.
- Changed the verify skill's memory-leak method to repeat the action with `click` / `key` / `fill` / `drag` or `act replay`, as the user would. It used to list `eval` among the ways to drive it; `eval` now only reads state between repetitions.
- Changed where a step or use case is saved: into the section of its done condition's area, the screen it sits on, not the component (`billing__invoices__…` → `billing`, a widget on the workspace → `workspace`), and not the areas it passes through. `act-decider` derives the section from the done condition and no longer takes one from its caller; `integration/` is gone, a use case crossing areas lies where its done condition is. Move an existing `integration/` by hand: scripts are found by name in any section.
- Changed `network` capture to follow targets that come and go: a window or shared worker that appears later is captured within about 2 s without another `network` call, a shared worker that a reload re-creates keeps its capture, and the requests of a window or worker that is gone stay in the list, for `--target` and `--req` too.
- Fixed `click`, the act click ops and their replay pressing without moving the pointer first: they now move the pointer onto the point before pressing, as a user's hand does. The press used to arrive with no move before it, so a handler that reads the last pointer move (a map's draw tool placing a point) did not see the click at its point; a 2 px `drag` stood in for it.
- Fixed `act replay` timing out midway on a use case whose scripts wait longer than the 45 s request deadline in total no longer times out midway: the server's deadline grows by each replayed script's step and `until` timeouts, and the CLI waits for the server to answer.
- Windows: Fixed `launch` with an npm / pnpm / yarn command (`"launch": "npm run dev:cdp"`) failing with `spawn EINVAL`: Node refuses to spawn a `.cmd` directly since its CVE-2024-27980 fix, and launch failed with `spawn EINVAL`. A `.cmd` / `.bat` now runs through cmd.exe, each argument quoted.
- Fixed `act replay` clicking through a dialog left open over a `testid=` / `css=` target: it waits for the target to be uncovered, as for a table row, and ends `FAIL: … still covered by <what>`. It used to click the dialog and report a misleading `STALE` on the next step. A step at a `@x,y` point is not hit-tested, nor a drag's drop target: the panel a drag starts from often lies over it and closes once the drag starts.
- Fixed `click`, `wait`, `fill`, `upload`, `listeners`, `screenshot` crops and the `act` steps keeping the element they found alive: each releases its DevTools handles when it ends. A heap diff after closing a widget used to show it as leaked (`DevTools console` among its retainers), WebGL context and all.
- Fixed the CLI running its commands on a leftover server of another agent-view version, which served them with its own code (an older one dropped `--until-expr` and failed every check). The server refuses a request from another version; the CLI stops it, starts its own and resends, printing `agent-view: server <old> replaced by <new>`. A server from 0.26 or older does not check: run `agent-view stop` once after upgrading.
- Fixed `click`/`wait`/`fill --filter` hanging on a minimised or covered window or a background tab until the 45 s deadline: they search the full accessibility tree, which needs no frame. `screenshot` fails at once with `Window is hidden …` and the launch flags that keep the window drawn (README, "Commands"); agent-view never brings the window to the front.
- Fixed a shared worker that Chromium re-created behind an agent-view session (a reload while `console`, `logs` or `network` held it) staying paused for good, its `onconnect` never set, when that session closed: on `agent-view stop`, the idle exit or a CDP timeout. agent-view resumes the worker before it lets go.
- Fixed `heap take` on large heaps: it reads the snapshot chunk by chunk as DevTools sends it, instead of joining it into one string first: a heap of ~700 MB and up failed with `Invalid string length`. The renderer's own memory while V8 writes the snapshot is unchanged.

## 0.26.0 (2026-10-06)

- Added `--height <metres>` on `scene --goto` and `act goto`: the camera height over an object or coordinates, so the camera can come down low over an object instead of keeping the current height. Coordinates that already carry a height plus `--height` are refused (`height given twice`). `act goto` saves it as typed, so `--param` can mark it; replay refuses a `${HEIGHT}` filled with no number before any step (exit 2). Goto steps saved by 0.25.0 replay as before.
- Fixed a live `act click scene=<object>` (and `act dblclick` / `rightclick`) and a live `act goto` wait up to 10 s for the object, as replay does, instead of failing at once with `Scene object "x" is covered or off screen` right after a camera flight starts. After 10 s the step fails unrecorded: `click scene=x — <why> after 10s — not recorded`. `click --scene` still answers at once.
- Fixed a scene step with no engine configured, or with an adapter that cannot locate objects, fails at once instead of after 10 s; in replay it exits 2 (could not run) instead of 3 (STALE).

## 0.25.0 (2026-10-06)

### Added
- `scene` reads CesiumJS maps (`"webgl": { "engine": "cesiumjs" }`): every entity of `viewer.entities` and of each data source, with its id, name (the label text when it has none), graphics kinds and its point on the page — none when it has no position, is off the canvas or behind the globe. The viewer is found with no app code on a vue-cesium page (its `$VueCesium` registry) and on a page loading `Cesium.js` as a global script; an ESM build sets `window.__CESIUM_VIEWER__ = { viewer, Cesium }`. Every viewer found is kept in `window.__agentView.cesium` for `eval`.
- `click --scene <object>`: clicks a scene object by id, name or label text where it is drawn now, so a window resize or a panel opening does not move the click. Refused when the object is not among the objects Cesium picks at that point or HTML covers it there.
- `scene --goto <lon,lat[,height]>` or `scene --goto <object>`: moves the camera straight down over a place or a scene object, with no animation; with no height it keeps the current one.
- `act click scene=<object>` and `act goto <place>`: steps on scene objects, saved and replayed. Replay finds the object again for up to 10 s: STALE when it is gone, FAIL when it stays covered. See ADR 0007.

## 0.24.0 (2026-10-01)

### Added
- `act start --until-expr <js>` (and on `act save-use-case`): done when a JS expression in the page is truthy, or, when it returns a promise, once the promise resolves — for a state no element shows (data loaded, an animation over). `act wait --expr <js>` waits up to 10 s for one and records it as a step that `act replay` waits on. Both run page JS, so recording and replaying them need `"allowEval": true`; save checks them like any other string (a uuid refuses, `--param` marks them).

### Fixed
- `act replay` no longer ends STALE when a step's control is found before it is drawn — a row a virtual list draws a frame after opening, a list re-rendered by a data refresh (`Could not compute box model`). It finds the control again and acts within the step's 10 s, also for a `scroll` over an element; STALE only if it is still not drawn then. Any other failure still ends STALE at once, so input already sent (a drag) is never repeated.

## 0.23.0 (2026-10-01)

### Added
- `act delete <name>`: removes a saved script and regenerates the indexes. Refused while a use case lists it as a step or a step names it as `after`; the refusal lists every one.

### Fixed
- Every read of an element's box waits until it stops moving (two reads two animation frames apart agree, up to 1 s), so an element sliding in — a toast — is hit where it comes to rest instead of missed on its first frame. Covers `click`, `drag`, `screenshot` crops, `act` steps and `act replay`; a static element costs two frames.

## 0.22.0 (2026-10-01)

### Changed
- The script store `index.md` (and `act list`) prints one short line per script: `- [<name>](<name>.json) — <note> · params … · after <step> · requires <fixture>`. The until, the step count, a use case's step chain, the start route and the timeout are left to the JSON — a section index no longer has to be read whole to pick one script.
- `act save`, `act start --save` and `act save-use-case` refuse a `--note` over 120 characters or on several lines, a `--param-note` for a parameter the script does not take, and a uuid anywhere in the script (until, steps, a `--param` value, the note, a param note): a uuid differs between projects and machines, so such a script fits only where it was recorded. `act start --save` refuses before the run, not at DONE. Saved scripts holding one still replay.

### Added
- `--param-note NAME=<text>` on `act start`, `act save` and `act save-use-case`: what a `${NAME}` parameter stands for, kept in the script JSON (`paramNotes`) instead of in the note.

## 0.21.3 (2026-10-01)

### Added
- `--modifiers ctrl,shift` on `click` and on `act click` / `dblclick` / `rightclick`: keys held through the click (`alt|ctrl|meta|shift`), so the page sees `ctrlKey` and the like — a ctrl-click adds a tree row to the selection. `act` records the keys with the step and `act replay` holds them again.

## 0.21.2 (2026-09-30)

### Changed
- `screenshot` (and the one in `snap`) comes out in CSS pixels at any OS display scale, so a point read off it is a `click --pos` / `drag --*-pos` coordinate. At 125% it was in device pixels, and a click on a spot read off it landed 1.25× further right and down: on a window's close button. On a HiDPI screen the image is smaller than before (cheaper in tokens); `--scale` now scales the CSS-pixel image. Saved `act` scripts are unaffected: their `@x,y` were always CSS pixels.

### Fixed
- A shared worker no longer stays paused after a window reload. While agent-view held a session on it, Chromium started the worker the reloaded page re-created paused on `waitForDebugger` (its `onconnect` never set, its module never run) until the session resumed it; agent-view now does, and resumes one it finds paused when it attaches.

## 0.21.1 (2026-09-30)

### Added
- `act drag … --html5`: a native HTML5 drag-and-drop (a `draggable` tree row onto a canvas point or another row) instead of pointer events; recorded and replayed as such.

### Changed
- A use case skips only its leading steps whose until already holds. It skipped the nearest reached step with every one before it, as an `after` chain does, so a step whose until holds from the start — «close the dialog», «activate the Демо tab» — skipped all the steps before it and could only stand first.

## 0.21.0 (2026-09-30)

### Added
- Sections in the script store ([ADR 0005](./docs/adr/0005-script-store-sections-and-use-cases.md)). `act save` and `act start --save` take `--in <section>` (required): the product area the script drives (`auth`, `tree`, `editor/canvas`), a subdirectory of `.agent-view/scripts/`. Names stay unique across the whole store, so `replay`, `--after` and use cases name a script alone and moving it between sections breaks nothing; a name that lies in another section is refused. Every save writes an `index.md` per section and a root one listing the sections. `act list` prints the sections, `act list <section>` one of them and the sections below it (`editor` → `editor/canvas`); an emptied section loses its `index.md`. Scripts in the store root still replay and are listed as "In no section yet".
- Use cases. `act save-use-case <name>-use-case --in <section> --until-testid|--until-selector … "<step> [NAME=value …] [timeout=<s>]" …` saves a user goal as an ordered list of saved steps, each with its own parameter values (a value may be `${NAME}` from env), with a done condition of its own; `integration` is the section for one that crosses areas. It needs no running app and refuses a missing step or an unbound parameter. `act replay` runs the steps in order without their `after`, skipping the nearest one already reached with every one before it. `--requires <path>` names a fixture in `<section>/fixtures/`; replay prints it under the verdict and never runs it.
- `act click` / `dblclick` / `rightclick` / `drag` take `testid=<id>` and `css=<selector>` besides a row number, and `@x,y` — a point from the element's top-left instead of its centre: a spot on a canvas, a selection frame, a tree row dropped at a point. `act scroll up|down <row | testid= | css=>` wheels over that element, so a panel scrolls instead of the page. Recorded and replayed as such.
- `--timeout <seconds>` on `act save` / `act start`: how long replay waits for the until after the steps (default 15), for a long import or build; a use-case entry overrides it with `timeout=`.

### Changed
- A control is saved with which of the visible controls sharing its test id (or, without one, its role + name) it is, so the × of the second tab replays on the second tab, not the first.
- `act start --save` refuses a bad name, a missing `--in` or a name that lies in another section before the run, not at DONE. `--timeout` refuses anything but a positive number of seconds.
- A step's name may not end in `-use-case`, nor start with `.`.

### Fixed
- `act replay` rejects an `after` that is not a script name (a hand-edited `../x`) instead of reading a file outside the store.
- `act replay` finds a control laid out just outside the viewport (a field below the fold of a scrollable panel) and scrolls it into view instead of reporting STALE "not on screen".
- After `act replay`, the next `dom` reads the page as the replay left it; it could get the accessibility tree from before the last replayed action for up to 300 ms.

## 0.20.1 (2026-09-29)

### Fixed
- Windows: every `act` call flashed a console window. The server runs without a console, so the `git rev-parse` that finds the script store (and the `powershell.exe` port-owner lookup) opened one of their own; both now start hidden.

## 0.20.0 (2026-09-29)

### Added
- Parameters in saved `act` scripts. `act save <name> --param NAME=value` (also on `act start … --save`, repeatable) saves every occurrence of the value in test ids, names, typed text and the until as `${NAME}`. `act replay` fills `${NAME}` from the env var `NAME` in every script of the `after` chain, and refuses the run before any step when one is unset (`"x" needs ROW — set as env vars`, exit 2). `act list` and `INDEX.md` show `params ROW …`. A step whose target varies (a tree row, a project) no longer has to be a shell script. Scripts without placeholders replay as before.

### Fixed
- `act replay` checks the `after` chain from the nearest prerequisite back. A prerequisite already reached is skipped together with the ones before it. Before, each was checked on its own from the first, so one whose state the next step had used up (a context menu closed by its item) ran again and failed with its until never shown.

## 0.19.0 (2026-09-29)

### Added
- `act dblclick <n>` and `act rightclick <n>` double-click and right-click a row of the control table, so a step that opens a context menu or fires a `dblclick` handler can be recorded and replayed instead of scripted in shell. `act do` takes them too. Saved scripts store them as ops of their own; scripts recorded before replay unchanged.

## 0.18.1 (2026-09-28)

### Changed
- The `verify` skill names `act start --until-selector <css>` next to `--until-testid` for recording a path, and says the control table comes from the accessibility tree. Agents read the old line as "no test id, no `act`" and drove flows one click at a time instead.

## 0.18.0 (2026-09-25)

### Added
- `act` scripts are stored per project ([ADR 0004](./docs/adr/0004-act-scripts-live-in-the-main-checkout.md)). `act save` and `start --save` write to `.agent-view/scripts/` next to `agent-view.config.json` in the main checkout, and every git worktree of the project uses that same folder. `act replay` falls back to the old `~/.agent-view/scratch/`.
- `act list` prints the project's scripts, one line each, and works without the app running. Every save regenerates `INDEX.md` in the same folder with the same lines.
- A script can carry `--note <text>` (what it is for) and `--after <name>` (a script to run first, usually a login). `act start` records the start route: the hash, or the path of an http page. `act replay` runs the `after` script first and skips it when its done condition already holds.
- `eval --file <path>` reads the code from a file. On Windows the npm `.cmd` shim cuts an argument at its first newline, so multi-line code passed as an argument never reached agent-view.
- The plugin's `act-decider` saves every run, names it `<section>-<target>` when no name was given, and adds a note. The `verify` skill makes agents check `act list` and replay a script before they explore the UI.

## 0.17.1 (2026-09-23)

### Added
- The plugin ships the `act-decider` agent: a Sonnet subagent at low effort that drives one scenario through `act` from a goal and a done condition, and saves it for `act replay`. Before, it lived only in a local `~/.claude/agents`.

## 0.17.0 (2026-09-23)

### Added
- Test ids. `dom` prints `[testid=…]` next to the ref of every accessibility-tree node that carries one. Unnamed wrappers with a test id are now printed too, because component libraries put the id on the wrapper. Test ids are often set through props, so the live DOM is the only place to read them. `click`, `fill`, `wait` and `screenshot` take `--testid <id>`. A test id survives HMR, navigation and copy changes; a ref and a text filter do not. The new config field `testIdAttribute` names the attribute. Without it, `data-testid`, `data-test-id`, `data-test`, `data-qa` and `data-cy` are all read.
- `--selector <css>` on the same four commands, for projects without test ids. Both act on the first visible match and say `(first visible of N)` when there are several. Hidden matches are skipped, so `wait --testid` holds until the element shows. A miss exits 1, `screenshot` included.
- `act` — a step protocol for a cheap model to drive a scenario ([ADR 0003](./docs/adr/0003-act-step-protocol-and-replay.md)). `act start --until-testid <id>` (or `--until-selector`) prints a numbered table of visible controls; `act click|type|select|drag <n> …` acts on a row, settles, checks the done condition and prints DONE or the next table in one call. `act scroll up|down` and `act wait` do the same without a row. `act do "…" "…"` runs several steps decided from one table. Rows are re-mapped when the page re-renders and refused when covered; a window reload under a step (login) is ridden over. `act save` / `start --save` records the run by test id or role + name; `act replay <name>` re-runs it inside the server with no model: exit 0 DONE, 1 FAIL (the app did not answer, or a control stayed disabled or covered), 3 STALE (a control is gone — re-record), 2 when it could not run. Passwords are masked in the table and never stored; replay reads `AGENT_VIEW_SECRET`.
- `AGENT_VIEW_SERVER_PORT` runs the server on another port, with its own token file, so a dev build can run beside the installed one.
- `click` and `fill` refuse more than one way of addressing the element (`<ref>`, `--filter`, `--testid`, `--selector`, `--pos`). Before, one silently won, and `fill 12 "abc" --testid x` typed `12`. `wait` takes exactly one of `--filter` / `--testid` / `--selector`, and `screenshot` at most one of `--crop` / `--testid` / `--selector`.

### Fixed
- `fill` on a `<textarea>` threw `Illegal invocation`, because it called the `<input>` value setter. `fill` on a wrapper element now fills the `input` or `textarea` inside it, so `--testid` works on components. An element with no field exits 1; before, `fill` set a stray `value` on it and reported success.

## 0.16.1 (2026-09-23)

### Fixed
- `screenshot --scale` / `--crop` (and `snap --scale`) no longer shrink the app. They passed a `clip` to `Page.captureScreenshot`, and Chromium resizes the render view to the clip for the capture, restoring it only when the capture completes. On a hidden, minimised or covered window it never completes, so after a timeout or a server restart the app stayed drawn at the clip size (640×360, halving on every retry) inside a full-size window. The capture is now always a plain full-viewport PNG; crop and scale run in-process.

### Changed
- Scaled screenshots are PNG, not WebP/JPEG. Vision tokens depend on pixel size, not file size.

## 0.16.0 (2026-09-17)

### Changed
- `agent-view drag` now performs real HTML5 drag-and-drop. Mouse events alone never start one in Chromium — `dragstart` does not fire and `drop` never arrives — so the README's "HTML5/pointer DnD" claim was false and verifiers were passing on synthetic DOM events. `drag` enables `Input.setInterceptDrags`, presses and moves, and when `Input.dragIntercepted` arrives it finishes with `Input.dispatchDragEvent` (`dragEnter` → `dragOver` × N → `drop`) carrying the app's real `dataTransfer`. No event within 1 s → the pointer drag completes as before, with a warning. Output names the path and, for HTML5, each intercepted MIME type with its data, so a verifier can see the drag carried the app's payload.
- New flags: `--cancel` (end with `dragCancel`), `--html5` (fail instead of falling back), `--pointer` (never intercept), `--mask <n>` (override `dragOperationsMask`, for `effectAllowed`/`dropEffect` diagnostics).
- `drag` now hovers the source before pressing, on both paths.

## 0.15.0 (2026-09-09)

Memory. Every command so far reads what the app is or what it ran; none reads what it keeps.
"Does opening this dialog ten times leak?" had no answer short of the DevTools Memory panel by
hand, and the `.heapsnapshot` behind it is far too large to ever put in front of an agent.

### Added
- `agent-view heap take|summary|diff|retainers|list|clear` — named V8 heap snapshots compared by class. `take` runs a full GC, parses the snapshot inside the server and keeps only the class table and the typed-array graph, so nothing heavy crosses to the CLI. `diff a b` prints the node / byte / detached-DOM deltas and one row per class that changed, largest size growth first; `--detached` and `--filter` narrow it. `retainers <class>` names what holds the instances one hop up (`Array []`, `RowRegistry .el`), counting distinct instances and ignoring weak edges, with V8's `(object elements)` backing stores folded into their owner. Works on workers through `--target`.
- `skills/verify/references/memory-leaks.md` — the method (baseline → repeat ×10 → target → diff → retainers → final), how to read a diff, and a table of what each diff shape usually means. Loaded on demand from the tool-selection table, not on every trigger.
- `bench/smoke-heap.ts` — plants 200 detached `<div>`s in the bench app and checks that the diff and the retainers name them and the `Array` holding them, and that releasing the array frees them.

### Notes
- Own implementation, no dependency. `chrome-devtools-mcp` gets the same feature by vendoring the whole `devtools-frontend` repository as a submodule and bundling its 180 KB heap-snapshot worker; that engine's retained sizes, dominator trees and full retaining paths are deliberately not reproduced here. The one named hop is enough to point at the map, list or closure at fault, and for anything deeper the DevTools Memory panel on the same CDP port shows the same class names.
- Class names are V8's, not normalised: DOM nodes print as `<div class="row">` and `Detached <canvas>`, so an element with a unique `id` becomes its own class, as in DevTools. Quote them on the command line.
- Snapshots live in the lazy server and go away when it idles out. The three-snapshot method fits comfortably inside that window; there is no on-disk store.
- The snapshot is parsed from one joined string, so heaps above roughly 500 MB (V8's string ceiling) are out of reach. Duplicate-string scans and the DevTools "retained by event handlers / console / context" filters are not offered; `--detached` is the one categorised filter.

## 0.14.0 (2026-09-08)

Reachability. A review could not tell "no user action reaches this code" apart from "I did not
check": every existing command reads what the app *is*, none reads what it *ran*. So a verifier
looking at a diff could never negate a reachability claim, and the only thing that ever did was
starting the app by hand.

### Added
- `agent-view coverage [--clear] [--filter <text>] [--file <text>] [--count] [--all] [--max-lines <n>] [-t <target>]` — which JavaScript functions ran since the last `--clear`, grouped by script URL. Built on the V8 precise-coverage delta: `--clear` resets the counters, the next call reads and resets them again, so exactly one action sits inside the window. Same `clear → act → check` shape as `console` and `network`. Works on workers through `--target` — the only way to prove SharedWorker code ran.
- `agent-view click --right` — right-click via CDP mouse `button: right`, which makes the renderer fire `contextmenu`. Same code path as the left click, so it works with `<ref>`, `--filter` and `--pos`, and combines with `--double`.
- `agent-view listeners --filter <text> | --ref <n> | --selector <css> [--depth <n>]` — the event listeners bound to a node, each with the 1-based `file:line` its handler was declared at. Answers "what is wired to this button" without reading the source.

### Notes
- **Only positive answers are bought.** Showing a path exists costs one run of that path; showing no path exists costs every path. Both commands return a defined value for an empty result (`(no code executed since --clear)`, `(no listeners on this node)`) with exit 0, and neither ever claims unreachability — an empty `coverage` narrows the claim to "*this* action did not reach it".
- **Every `coverage` read is also a reset.** Two calls in a row report different things. That is what makes one click attributable, but it reads as a bug if you don't expect it.
- Granularity is the function, not the line, so no source map is involved: in a dev build the module URL already is the file path. Unnamed functions print as `<anonymous>@<byte-offset>`.
- Coverage lives in the V8 isolate — `location.reload()` wipes it. Reading before any `--clear` is a usage error naming the recovery, not an empty result.
- `node_modules`, runtime bundles and url-less (`eval`'d) scripts are hidden unless `--all`: a script with no URL cannot be pointed at in a review comment.
- `listeners --selector` exists for the same reason as `upload --selector`: a hidden or `aria-hidden` node never enters the AX tree, so it has no `[ref=N]` and no other flag can address it. `(no listeners on this node)` is about that node only — a delegated handler on an ancestor needs `--depth`.
- Out of scope here, planned separately: breakpoints and async call stacks (`trace`), line-level coverage, and reactive-dependency tracking. All three stop the app or need source-map remapping; none of them was needed to answer the reachability question.

### Changed
- **The `verify` skill is now tiered.** `SKILL.md` had grown to 511 lines, two thirds of it a per-command manual, and all of it loaded on every trigger — a request to take one screenshot also paid for the file-picker section and the WebGL section that opens by telling you to skip it. The body is now 213 lines of routing (command index, cost-ordered tool table, execution discipline, workflow, resilience); flags and output contracts moved to `skills/verify/references/commands.md`, and the design-reference comparison rubric to `skills/verify/references/design-conformance.md`. Both are one level deep, so no reference chains. No rule was dropped: six that were stated in two or three places (stale refs, `--window`, no-blind-sleep, screenshot cost, the eval-first default) now have one home each, and `## Important Notes` is gone because every one of its bullets was a restatement.
- The skill `description` — which sits in context every turn for everyone who installs the plugin — is down from 748 to 646 characters, keeping the discriminating triggers.
- The tool-selection table gained the row it was missing: `network --clear` before / `network --url` after, for "did the expected API call fire".
- Harness-specific wording removed from the skill body: the design-conformance step now names the capability (load an image into context) instead of one harness's tool, and `pnpm` is offered as an example rather than a requirement.

### Internal
- `Profiler` on `RuntimeSession` (workers have it too), `DOMDebugger` on `PageSession` (only pages do) — the existing interface split already expresses that.
- scriptId → URL comes from a momentary `Debugger.enable` → replayed `scriptParsed` → `Debugger.disable` scan, gated on the scriptIds actually asked for (not a fixed pause) and skipped entirely when they are already known. `Profiler.getBestEffortCoverage()` was tried first and rejected: once precise coverage is running it returns an empty script list. The `Debugger` domain is never left enabled — that would keep V8 deoptimized for every other command on the session.
- New `bench/smoke-reach.ts` proves both commands end-to-end over real CDP, including that a later `dom` still works after a scan.

## 0.13.1 (2026-08-18)

Parallel checkouts. One daemon serves every checkout on the machine, and `console`, `network`
and `logs` kept their state globally — so two worktree slots running at once read and wrote
each other's.

### Fixed
- **`logs`, `console` and `network` are now scoped to the CDP port.** Previously a `logs` call from one worktree answered with whatever recording already existed: it wrote and truncated the *other* worktree's `.agent-view/console.log` and its tail mixed in messages from the other slot's port. Buffers, `--req` handles, the recorder and the feed path now live in a per-port bucket, so parallel slots (`agent-view` from N worktrees on N CDP ports) no longer see each other. Single-checkout behaviour is unchanged.
- `logs start` refuses a feed file another port is already recording into, instead of interleaving two apps' records in one file. Use a per-slot path (`--file`, or the default relative `.agent-view/console.log` inside each worktree).

## 0.13.0 (2026-08-16)

Modal handling. A modal agent-view could not answer used to end a run: the window looked
frozen, every later command timed out, and nothing explained why.

### Fixed
- **JS modals no longer hang the session.** `connectToPage` enables the CDP `Page` domain, which makes Chromium stop showing `alert` / `confirm` / `prompt` / `beforeunload` natively and wait for the client to answer — and nothing answered. Any `alert()` in the app froze the renderer for good. Every page session now answers on its own (default: dismiss) and records the modal as a console warning, `[agent-view] confirm auto-dismissed: <message>`, so a surprising `false` is explainable.

### Added
- `agent-view dialog` — standing answer plus the log of modals and intercepted pickers for a window. `dialog policy accept|dismiss [--text]` changes what future modals return; `dialog accept|dismiss` answers one that is open right now, which is the only way out of a modal that opened *before* agent-view attached.
- `agent-view upload --file <path>… --selector <css> | --ref <n> | --filter <text>` — puts files into a file input via `DOM.setFileInputFiles`; no picker opens. `--selector` exists because upload inputs are usually hidden (`display:none`, `v-show="false"`), which keeps them out of the AX tree and leaves them without a `[ref=N]`. Paths are resolved against cwd and checked — CDP accepts a missing path silently and the app then reads an empty file.
- `agent-view dialog arm --file <path>… | --cancel` / `dialog disarm` — holds an answer ready for the next native file picker, so it never opens. Covers the input that is created and removed inside the click handler, which no selector can address. One-shot: spent by the first picker, after which interception turns itself off. Two engines are armed together and the caller need not know which applies — CDP file-chooser interception for webview pickers, and a `window.__TAURI_INTERNALS__.invoke` shim for `@tauri-apps/plugin-dialog`, whose dialog runs in Rust past the webview where CDP cannot reach it.

### Notes
- `beforeunload` is always dismissed, whatever the policy says. Accepting it navigates away in the middle of a run and loses the state under inspection; staying put is the recoverable answer.
- `upload` deliberately has no `--filter`. An accessible name resolves to the label or button carrying it, not to the `<input type=file>` behind it, so a filter match would set files on the wrong node. `--selector` addresses the input itself.
- A file chooser answer is guaranteed either way: if the files cannot be attached (the input went away mid-flight) the page is sent a `cancel` instead, because the chooser is already suppressed and silence would hang the app.
- An arm does not outlive a navigation, and a fresh arm is no longer cancelled by the previous one finishing.
- Arm before the click, and click through `agent-view click`: Chromium refuses to open a file picker without user activation, so an `eval`-driven `el.click()` is silently dropped and never intercepted.
- Out of scope: `showOpenFilePicker()` exposes no input to fill and can only be cancelled; Electron does not implement `window.prompt`; native dialogs opened from an Electron **main** process stay unreachable until `eval --main` ships.

## 0.12.0 (2026-07-25)

### Removed
- `verify-recipe` skill, and the recipe format it authored, along with the `verify` skill's Recipe Execution Mode. Unused in practice; the rigor it carried (invariants first, failed expectation is FAIL, reload checkpoint, defensive `eval` reads) stays in `verify`'s Execution discipline, which now applies to ad-hoc and plan-driven runs alike. The plugin ships one skill.

## 0.11.0 (2026-07-25)

### Fixed
- `--target` / `--window` accept the 8-char id prefix `targets` prints (case-insensitive, ≥4 chars, ambiguous prefix reported). Worker handles were unusable before.
- `/json/list` probe (5s) and WebSocket handshake (10s) now time out — a port accepting TCP without answering HTTP froze every command. Env: `AGENT_VIEW_CDP_PROBE_TIMEOUT_MS`, `AGENT_VIEW_CDP_CONNECT_TIMEOUT_MS`.
- Non-streaming commands answer within a deadline (45s + own `--timeout`; `launch` unbounded), returning `CDP_TIMEOUT` and dropping that port's cached sessions. Sessions also evicted on WebSocket disconnect. CLI backstop: 120s.
- CLI exits after auto-starting the server — the `READY` pipe kept its event loop alive (the "first call hangs >120s" symptom).
- Token is written only after the port bind succeeds; a server losing the bind race used to clobber it, leaving every call `Unauthorized`. `stop` needs no token, and the CLI replaces an orphaned server on `Unauthorized`.
- Config is located by walking up the directory tree, so commands work from a subdirectory.
- Dev mode spawns its server on Windows again (`npx.cmd` + `shell: false` → `EINVAL`; now `process.execPath` + tsx CLI).
- CDP session bring-up (`Runtime.enable` and friends) is bounded like the handshake. A target that accepted the socket and then went silent — a worker that died between `/json/list` and connect — hung the caller forever.

### Added
- `agent-view logs start|tail|status|clear|stop` — durable file feed of page + worker console. One record per line (`HH:MM:SS.mmm [level] [type:id8] text`, newlines escaped), so `grep`/`awk` and `tail --grep/--since/--level` stay reliable. Targets are re-discovered every 3s, recording suspends idle shutdown, feed rotates at `logMaxBytes`. Config: `logFile`, `logMaxBytes`.
- `logs start --probe <file.js>[@target]` injects JS that reports through `console.log`, re-injected after page reloads and worker restarts. Requires `allowEval`.
- `screenshot --crop-up <n>` climbs `n` element ancestors before cropping (title → its card). Text-sized crops warn on stderr.

## 0.10.2 (2026-07-22)

### Fixed
- `agent-view --version` now reports the real version. It was a hardcoded literal that drifted from `package.json` on every release (reported `0.10.0` after `0.10.1` shipped). The version is now read from `package.json` at runtime, resolving to the same path in dev (`src/cli`) and build (`dist/cli`).

## 0.10.1 (2026-07-22)

### Fixed
- Default window selection no longer picks the DevTools frontend. Opening DevTools on a Chromium app registers a first-in-list `devtools://` **page** target; commands without an explicit `--target`/`--window` selected it instead of the app window, so DOM/screenshot/eval ran against the DevTools UI. The Electron and Browser adapters now filter targets through the shared `isAppTarget` (already used by Tauri), and the server's default target resolution skips `devtools://` / `about:blank` / `chrome-extension://` pages.

## 0.10.0 (2026-06-15)

`agent-view network` — CDP `Network` domain capture. Closes the largest remaining verify-flow blind spot: the silent failures that never reach the DOM, the console, or the store — a 404 that doesn't throw, a CORS block, a missing `Authorization` header, a realtime socket that never receives its message.

### Added
- `agent-view network` — lists captured requests, one compact `[req=N]` line each; `--req N` expands one for headers, timing, body, or the WebSocket/EventSource frame log.
  - Filters mirror `console`: `--url` (substring or `*` glob), `--method`, `--status` (class `4xx`, exact `404`, or `failed` for requests with no HTTP response), `--type` (comma list of resource types), `--since`, plus `--follow` / `--until <pattern>` and `--target` / `--window` scoping.
  - **Eager capture** — traffic is buffered from app launch, so page-load requests (initial XHR/fetch, auth handshakes, boot 404s) are typically present without a reload. This is a deliberate divergence from `console`'s lazy-attach (ADR 0002); a very fast first request can still precede attach, so reload-and-recheck if boot traffic looks missing.
  - WebSocket and EventSource are first-class: each connection is listed by URL with a direction-tagged (`↑`/`↓`) frame log; `webSocketClosed` / `webSocketFrameError` surface as terminal frames.
  - Sensitive headers (`Authorization`, `Cookie`, `Set-Cookie`, `X-Api-Key`, …) redacted by default; `--raw-headers` reveals them. Binary bodies render as `[binary N bytes]`.
- Config: `captureBody` (default `false`) gates response bodies and request payloads — opt-in since bodies can carry tokens/PII; WebSocket frame payloads are visible regardless. `networkBufferSize` (default `200`) sets the per-target ring capacity.

### Internal
- `NetworkStream` (per-target ring, `drain(filter)`, `subscribe`) modeled on `ConsoleStream`; `attach` registers the subscription before `Network.enable` so no events are lost. Pure network formatter under `inspectors/network/`. ADR 0001 (native capture over `chrome-devtools-mcp`), ADR 0002 (eager lifecycle). New `bench/smoke-network.ts` proves end-to-end capture over real CDP.
- CLI `--version` corrected to track `package.json` (was stale at `0.9.0`).

## 0.9.2 (2026-05-14)

Follow-up to 0.9.1. Documentation-only.

### Documentation
- Config table: corrected `launch` to required (the type and validator both require it) and documented the range/valid-value constraints for `port`, `consoleBufferSize`, and `consoleTargets` (the latter accepts any subset of `page` / `iframe` / `shared_worker` / `service_worker` / `worker`).
- README header badges: switched the three npm-page links from `npmjs.com` to `www.npmjs.com` (canonical host; some Markdown renderers don't follow the 308 redirect for scoped packages).

## 0.9.1 (2026-05-14)

Documentation-only release. Major README restructure. No code or CLI changes.

### Documentation
- New centered header with logo (`assets/logo.svg`, Lucide `scan-eye`, MIT), badge row (npm version, downloads, package size, license, node, GitHub stars), and an in-page nav strip.
- New "Why agent-view" section above Quickstart: seven concrete claims (worker introspection, multi-window targeting, multi-runtime support, real CDP input events, `watch` JSON-patch diffs, token-saver flags on `dom` / `screenshot`, daemon-cache performance).
- Restructured top half: the old "5-minute quickstart", "What it does", "Why CLI, not MCP?", and "Install & Update" sections folded into a single "Quickstart (Claude Code)" with collapsible per-runtime CDP setup.
- New mid-document layout: "Manual CLI usage", a "Features" command-summary table, and "Using agent-view with other agents".
- Reference material moved to the end as an appendix: `Enabling CDP`, `Config`, `Commands` (full flag reference for every CLI command), `Performance`, `Troubleshooting`, `License`.
- Removed the duplicate "Not just a CDP wrapper" subsection (its content is now covered by "Why agent-view").
- CHANGELOG: replaced two stale references to the removed `CONTEXT.md` with the current `GLOSSARY.md` path.

## 0.9.0 (2026-05-14)

Double-click support and main-world `eval` semantics documented to close a recurring false-negative "API not exposed" pattern.

### Added
- `agent-view click --double` — double-click via CDP `clickCount` 1,1,2,2 sequence (no artificial delay; same code path for `<ref>`, `--filter`, and `--pos`). Fires DOM `dblclick` handlers.

### Documentation
- `verify` skill: hard rule (Execution discipline #7) — agents MUST run `agent-view eval "typeof window.X"` before claiming a `window.*` API is missing. Companion bullet in the `eval` section explaining main-world / `contextBridge` semantics, plus a row in the "Picking the right tool" table.
- README: new note in the `eval` section spelling out that `Runtime.evaluate` runs in the page's main world and showing the three ways to expose an API (vanilla `window.x = ...`, Electron `contextBridge.exposeInMainWorld`, Tauri/WebView2 bootstrap). Closes a class of false-negative "API not exposed" reports.

## 0.8.2 (2026-05-12)

Tauri launch resilience, structured port-conflict detection, and verify-skill rigor edition.

### Fixed
- `listTargets` could leak `ECONNRESET` from a closing keep-alive socket as an `uncaughtException`, crashing the lazy server mid-`launch`. The server now installs a process-level guard that swallows `ECONNRESET`/`ECONNREFUSED`/`EPIPE` from CDP probes and re-throws everything else.
- `isRunning` now catches all errors from `listTargets` and returns `false` instead of rejecting.

### Added
- `PortConflictError` in the launcher: before spawning, the port is TCP-probed and the owning PID/process name is resolved (PowerShell `Get-NetTCPConnection` on Windows, `lsof` elsewhere).
- `ServerErrorCode.PortConflict` (`PORT_CONFLICT`) — `agent-view launch` returns a structured `{code, data:{port,pid,processName}}` response instead of a generic error.
- `agent-view launch` CLI: in a TTY it prints the conflict (PID + process name) and offers a retry prompt — user closes the conflicting process or starts the app manually, then presses Enter. Non-interactive callers (agents/CI) get the structured error and a non-zero exit.
- `verify-recipe` skill: rigor edition. New required sections — `## Bug-class invariants` (Classes A UI≡Model, B Round-trip, C Reversibility/identity, D No phantom state, E Config conformance) and `## Discipline rules` (7 rules: FAIL is FAIL, UI-vs-model is the bug, defensive eval reads, no hardcoded IDs, mandatory reload checkpoint, invariants run first, no pre-baked `requires_visual_review`). Step 1 questions expanded from 4 to 7 (persistence, views, configured constraints). Worked example replaced with scene-editor group component.
- `verify` skill: new "Execution discipline" section — 6 numbered rules the executor must apply on every run. Recipe Execution Mode gains explicit invariants-first step, distinction between "recipe stale" and "feature broken", and a round-trip checkpoint step.
- RFC draft `docs/rfcs/2026-05-12-unforgeable-evidence.md` — design doc for future session-manifest support so an external reader can mechanically verify that evidence in `07-{k}-verification.md` came from a live CDP session. Not implemented in this release.

### Changed
- `agent-view launch` now auto-spawns Tauri apps using the 10-minute timeout that already existed for slow cargo builds. An earlier internal iteration of 0.8.2 refused Tauri launch entirely — that approach is replaced by the port-conflict path above, which fails fast with a structured error when the port is held, rather than refusing wholesale.
- Poll interval raised from 1s to 2s.
- `verify` skill: added explicit Tauri note in Discovery & Launch and Resilience sections.

## 0.8.1 (2026-04-27)

Architectural rollback (plugin/docs only — no CLI changes). Removes the `verify-runner` and `design-conformance-runner` Haiku subagents introduced in 0.6.0 and the Bringup DSL added in 0.8.0. Recipe execution returns to inline (main-agent driven) with the original `Repro Steps` / `Evidence Commands` / `Regression Checks` structure. The `verify-recipe` skill is decoupled from `verify`: it authors recipe files only — no dry-run, no integration with execution. Design conformance is preserved as a recipe section and an inline workflow in the `verify` skill.

### Why
Each release between 0.6.0 and 0.8.0 fenced in problems introduced by the previous one (subagent flailing → hard budgets → bringup phase to handle setup). In practice the runner aborted on selector ambiguity and the parent agent re-investigated anyway, doubling work and adding subagent latency. The 0.5.0 token-savers (`--count`, `--compact`, `--diff`, `--crop`, `eval`, `watch`) already mitigate the original context-bloat problem the subagent was created to solve.

### Removed
- `agents/verify-runner.md`, `agents/design-conformance-runner.md`, and the `agents/` directory
- "Recipe Execution Mode" delegation logic from the `verify` skill
- `## Bringup`, `## Manual Preconditions`, `## Machine Preconditions`, the IF/wait DSL, env-var credentials section, and dry-run validation step from the `verify-recipe` skill
- "Three-phase preconditions" table and "Phase 2 (delegated to Haiku)" section from README
- Subagent entries from the domain glossary and the `.claude-plugin/plugin.json` description
- `agents` entry from `package.json` `files`

### Kept (from 0.6.0–0.8.0)
- 5-minute quickstart in README (added 0.6.0)
- `verify-recipe` skill (the skill itself stays; recipe template reverted to 0.5.0 sections)
- `## Design Conformance` recipe section (added 0.6.0; execution moved inline into the `verify` skill — no subagent)

### Migration
0.6.0–0.8.0 recipes containing `## Bringup` / `## Manual Preconditions` / `## Machine Preconditions` remain valid markdown but are not interpreted specially anymore. The `verify` skill reads them as documentation describing the expected state and performs the actions inline. Re-author via `verify-recipe` to align with the simplified format. Recipes from 0.5.0 work as-is.

## 0.8.0 (2026-04-27)

Adds idempotent bringup so recipes can drive the app from any starting state — auth screen, fresh shell, mid-state, already-ready — without manual setup. Cuts Manual Preconditions to ~zero for most features and makes recipes safe to re-run.

### Added — `## Bringup` section in recipes

Three precondition phases now: `## Manual Preconditions` (only what `agent-view` physically can't do), `## Bringup` (idempotent setup the runner executes itself), `## Machine Preconditions` (pure state queries that confirm bringup landed).

Each Bringup step has the form:
```markdown
### B<N>. <title>
- if `<state-eval>` is `<falsy criterion>`:
    <action command 1>
    <action command 2>
  wait for `<post-condition eval>` to be `<truthy criterion>`, timeout <Ns>
```

The runner always evaluates the IF first. If the system is already in the target state → skip the actions, advance. Otherwise → run actions in order, then poll the post-condition until truthy or timeout. Re-running a recipe when the app is ready costs ~3 seconds (only state-checks, zero actions).

### Added — `verify-runner` Phase 1

- Executes Bringup steps with separate budgets: `bringup_max_total_commands: 15`, `bringup_max_wall_time_seconds: 60`.
- New abort statuses: `bringup_failed` (post-condition didn't land — bringup spec wrong), `bringup_timeout`, `bringup_budget_exhausted`.
- Bringup snapshot screenshot (final unconditional `agent-view screenshot` step) is captured into the report so the user can see "where bringup left the app" if anything downstream fails.
- `mode: dry_run` now covers Bringup + Machine Preconditions + first Evidence Command — full validation that a freshly authored recipe is healthy end-to-end.

### Added — `verify-recipe` skill

- Interview reorganized into three blocks: A (what's verified), B (bringup — auth, modes, setup with programmatic-API preference), C (assertions, design refs).
- Bringup template auto-generated from interview answers. Skill prefers programmatic APIs over UI clicks and asks the developer for them explicitly.
- Credentials use env-var references (`$AGENTVIEW_PASSWORD`) by default. Skill warns when it sees a literal password in a Bringup command and offers to convert to env-var.
- Dry-run validation prompt now exercises the full bringup → preconditions → step-1 chain.

### Changed — `verify` skill

- Pre-flight no longer asks the user "is the app set up?" when Manual Preconditions is empty — bringup handles setup. Skill spawns runner immediately.
- Recipes auto-detected by format (0.6 / 0.7 / 0.8). Older recipes still run with format-warning caveats; failures are reported with appropriate context.
- New report status handling: `bringup_failed`, `bringup_budget_exhausted`, `bringup_timeout` map to recipe-author-error guidance ("re-author this Bringup step"), distinct from `precondition_failed` (bringup landed but state weird) and `cascading_failures` (Evidence stale).

### Changed — README

- New section: "Three-phase preconditions (0.8.0+)" explaining the Manual / Bringup / Machine split with the GIS recipe as worked example.
- Recommended workflow Phase 1 prompt updated: skill now asks for programmatic APIs and env-var names, not for manual setup steps.

### Migration

0.7.0 recipes still execute. The runner detects missing `## Bringup` and proceeds to Machine Preconditions. To benefit from idempotent bringup, regenerate the recipe via `verify-recipe` — the skill will interview for the bringup-relevant info you didn't provide before.

## 0.7.0 (2026-04-27)

Hardens the recipe execution loop. The 0.6.0 subagents could "flail" when a recipe step's command didn't match the expected output — burning tool calls to find missing UI elements. This release introduces hard budgets, a separation between manual and machine preconditions, and a dry-run mode so authoring can validate a recipe before a full run.

### Added — `verify-runner`

- **Hard budgets**: `max_tool_calls_per_step: 2`, `max_tool_calls_total: 30`, `max_consecutive_failures: 3`. Prevents runaway exploration when a recipe is stale or preconditions weren't met.
- **`no_exploration` rule**: the runner is now explicitly forbidden from running any Bash command not literally written in the recipe. If a step's output doesn't match `Expected:`, mark `failed` with the actual output and continue — investigation is the parent agent's job.
- **Two-phase execution**: Phase 1 runs `## Machine Preconditions` first; if any fail, the runner aborts with `precondition_failed`, echoes the `## Manual Preconditions` block back to the user, and skips the entire Evidence section. Phase 2 runs Evidence Commands only if Phase 1 passed.
- **`mode: dry_run`**: executes only Machine Preconditions + the first Evidence Command. Used by `verify-recipe` to validate a freshly authored recipe before committing to a full run.
- **Structured abort reasons** in the report: `cascading_failures`, `budget_exhausted`, `precondition_failed`, `malformed_recipe`.

### Added — `design-conformance-runner`

- Same budget/no-exploration discipline: `max_tool_calls_per_pair: 3`, `max_tool_calls_total: 20`. Prevents the same flailing failure mode for visual checks.

### Changed — `verify-recipe` skill

- **Recipe template now splits Repro Steps into `## Manual Preconditions` (human-readable, not executed) and `## Machine Preconditions` (runnable `agent-view` checks).** Every Manual Precondition should have a paired Machine Precondition that proves it took effect; gaps are surfaced during the interview.
- **Interview expanded** with two new questions: "UI mode requirements" (what view/mode must be active) and "State assertions for each manual step" (what JS expression proves the setup happened). Catches the common "I forgot to mention we need to be in map mode, not settings" failure mode at authoring time, not at runtime.
- **Dry-run validation step**: after saving the recipe, the skill offers to spawn `verify-runner` in `dry_run` mode against the live app to validate that preconditions are reachable and the first Evidence Command runs. Catches a stale recipe before it ships.

### Changed — `verify` skill

- **Pre-flight check**: before spawning the runner, the skill now reads the recipe, surfaces the Manual Preconditions to the user, and asks for confirmation that the app is set up that way. Refuses to spawn if the user says no.
- **Better failure handling**: `precondition_failed` reports are relayed verbatim with the Manual Preconditions block; `cascading_failures` / `budget_exhausted` are flagged as "recipe likely stale, update before retrying".
- Older 0.6.x recipes without a `## Machine Preconditions` section still run, but failures are flagged with a recipe-format caveat in the summary.

## 0.6.0 (2026-04-27)

### Added — bundled subagents

- `verify-runner` (Haiku) — executes a `.claude/verify-recipes/<slug>.md` recipe end-to-end and returns a compact JSON report. The `verify` skill now delegates recipe execution to this subagent so the main agent's context stays clean (~50k → ~2k tokens for a typical recipe).
- `design-conformance-runner` (Haiku) — compares pairs of (actual screenshot, expected design reference) and reports visual deviations against the mockup. Local image files only (Figma exports, hand-off PNGs, screenshots from disk) — no Figma URL fetching.

### Added — `verify-recipe` skill

- Optional **Design Conformance** section in generated recipes. The skill now asks for design reference paths during context-gathering and, if provided, emits a screenshot↔reference mapping table that `design-conformance-runner` consumes. Anti-pattern explicitly added: never invent design ref paths when the developer didn't supply them.

### Added — `verify` skill

- **Recipe Execution Mode**. When a recipe file is referenced (or auto-discovered in `.claude/verify-recipes/`), the skill spawns `verify-runner` instead of executing inline. If the recipe contains a Design Conformance section, `design-conformance-runner` is spawned in parallel and reports merged.

### Added — README workflow docs

- `5-minute quickstart` checklist at the top.
- `Quick start with Claude Code (Prompting)` — replaces the old CLI-only quickstart with a Claude Code-first flow, with raw CLI usage moved to a `Without Claude Code` fallback block.
- `Recommended workflow with Claude Code` — canonical 3-phase prompt flow (author recipe → run via Haiku subagent → iterate on failures), with one-shot prompt and anti-patterns sections.
- Removed the standalone `Output format` section (duplicated info already in `Commands`) and the duplicate login-flow CLI example.

### Internal

- Plugin manifest now ships `agents/` alongside `skills/`. Updated `package.json` `files` array accordingly.

## 0.5.0 (2026-04-27)

### Added — token-savers

- `agent-view dom --compact` — merge single-child chains onto one line (`group > section > button "Save" [ref=N]`). 40–60% fewer tokens on deep trees, refs preserved.
- `agent-view dom --count` — return only the count of matching nodes as a single integer line. Skips tree formatting and ref-store mutation entirely.
- `agent-view dom --max-lines <n>` — hard line budget with a `… N more nodes` summary tail. Refs for truncated nodes are still stored so they remain addressable.
- `agent-view dom --diff` — emits only `+`/`-` lines that changed since the last `dom` call for the same target. First call returns the full tree (no prior snapshot). Refs are normalised before comparison so monotonic ref growth doesn't mark every line as changed.
- `agent-view scene --compact` — same single-line / single-child-merge mode for the WebGL scene graph.

### Added — screenshots

- `agent-view screenshot --crop <filter>` — crop the screenshot to the bounding box of a matched element. Reuses the same filter syntax as `dom --filter`. Falls back to a full-window capture with a stderr warning when nothing matches.
- WebP encoding for scaled screenshots — when `--scale < 1`, captures at `format: 'webp', quality: 80` instead of JPEG. ~30% smaller files; transparent JPEG fallback when the runtime doesn't support WebP.

### Added — workflow

- `agent-view snap --scale <factor>` — `snap` now optionally captures a screenshot at the given scale and appends a `=== Screenshot ===` section with the file path.
- `agent-view console --follow --until <pattern>` — exit the follow stream as soon as a console message matches `<pattern>` (substring or `/regex/flags`). Avoids burning the full `--timeout` when the expected log arrives early.
- `agent-view console --target <substring>` — fuzzy resolve by id, then title, then URL substring (mirrors `eval --target`).
- `[cache]` annotation — first line of `dom` output is prefixed with `[cache]` when the AX tree was served from the in-process cache.

### Added — new marketplace SKILL

- New `verify-recipe` skill in the plugin (alongside `verify`). Triggers on phrases like "write verify recipe for X" / "generate verification plan for fix Y". Walks through the hard-debug methodology (REPRO → narrowed signal → cheapest-first command sequence) and emits `.claude/verify-recipes/<slug>.md`.

### Fixed

- `dom --diff` no longer reports the entire tree as changed when only refs differ between calls. Comparison now happens on a ref-normalised key while the emitted lines retain real refs.

### Internal

- `AxTreeCache` returns a `{ nodes, fromCache }` pair so the server can annotate hits.
- `findByFilter` reused by `screenshot --crop`.
- 211 unit tests passing.

## 0.4.0 (2026-04-27)

### Added

- `agent-view drag` — HTML5/pointer drag-and-drop via CDP `Input.dispatchMouseEvent`
  (`mousePressed` → N × `mouseMoved` → `mouseReleased`). Endpoints by ref or coordinates;
  flags `--from`, `--to`, `--from-pos`, `--to-pos`, `--steps`, `--button`, `--hold-ms`, `--window`.
  Closes #1.
- `PageSession.getBoxCenter` and `PageSession.dragBetweenPositions` on the CDP session API
- `agent-view watch <expression>` — reactive state debugger. Polls a JS expression at
  fixed interval, streams JSON-patch (RFC 6902) diffs to stdout. Flags `--interval`,
  `--duration`, `--max-changes`, `--until`, `--full`, `--json`, `--target`, `--window`.
  Gated by `"allowEval": true`. Closes long-standing "what changed between click and
  final state?" gap.
- `WatchSession` server-side handler with NDJSON streaming over the existing socket
  framing; idle-timer pause while streaming handlers are alive
- `fast-json-patch` dependency for diff computation
- `bench/app` — drag/drop section (handle + drop-zone in fixed-size absolute stage) for
  end-to-end exercise of the new `drag` command

## 0.3.0 (2026-04-26)

### Added

- `agent-view targets` — list every CDP target (pages, iframes, shared/service/dedicated workers)
  with optional `--type` filter and `--json` output
- `agent-view eval <expression>` — `Runtime.evaluate` against any connectable target. Gated by
  `"allowEval": true` in `agent-view.config.json`. Supports `--target`, `--window`, `--await`, `--json`
- `agent-view console` — buffered console stream from auto-attached targets; flags
  `--target`, `--follow --timeout`, `--level`, `--since`, `--clear`
- `screenshot --scale <0..1>` — CDP clip + JPEG encode; ~3–12× fewer Claude vision tokens
- `dom --text` — DOM `textContent` fallback when the AX tree returns no match
- `dom --filter` — depth now defaults to unlimited so deep matches aren't truncated
- `src/cdp/console-stream.ts` — `ConsoleStream` deep module: per-target ring buffer,
  level/since/target filtering, live subscription
- `GLOSSARY.md` — domain glossary

### Changed

- `CDPConnection` removed in favour of `PageSession` (extends `RuntimeSession`). Page-only methods
  are now type-checked; passing a worker session into a page handler fails at compile time
- `connectToTarget` renamed to `connectToPage`; new `connectToRuntime` factory for worker targets
- `transport.listSupportedTargets` returns typed `TargetInfo[]` filtered to known types
- `AgentViewServer` handler dispatch uses a single registry instead of a `Set` + `switch`
- Connection cache is now kind-tagged (`page` | `runtime`) — page sessions transparently serve
  runtime requests because `PageSession extends RuntimeSession`

### Config

- `allowEval: boolean` — opt-in gate for `eval`. Required because the local socket is shared
  across CI agents that should not be able to run arbitrary JS by default
- `consoleBufferSize: number` (default 500) — per-target console ring capacity
- `consoleTargets: TargetType[]` — auto-attached target types for `console`
  (default: `["page", "shared_worker", "service_worker"]`)

## 0.2.0 (2026-04-20)

### Performance

- **Opt A — AX tree cache (300ms TTL):** `getAccessibilityTree` results are cached
  per connection with a 300ms TTL. Cache is invalidated on `click`, `fill`, and
  `Page.frameNavigated`. `dom_cold` improved 80%, `cycle_dom_click_dom` improved 37%.

- **Opt B — Parallel CDP calls in click:** `clickByNodeId` now runs `DOM.resolveNode`
  and `DOM.getBoxModel` in parallel (Batch 1), then scrolls (Batch 2), then fires
  both mouse events fire-and-forget (Batch 3). Reduces serial round-trips from 5 to 3.

- **Opt C — `Accessibility.queryAXTree` for targeted lookups:** Plain string and
  `role:name` filters use `Accessibility.queryAXTree` instead of fetching the full
  tree. Heuristic / regex filters (`~` prefix or special chars) still use full tree.
  Falls back gracefully on Electron < 11 (API unavailable).

### Added

- `bench/` — reproducible Electron benchmark harness with 7 scenarios and
  baseline/delta reporting (`npx tsx bench/run.ts`)
- `src/cdp/ax-cache.ts` — `AxTreeCache` class (TTL, invalidate, invalidateAll)
- `CDPConnection.queryAXTree` — targeted AX lookup by accessible name/role
- `parseFilter` — exported for tests; routes filter strings to fast or full-tree path

### Changed

- `connectToTarget` now requires an `AxTreeCache` parameter (injected by server)
- `RuntimeAdapter.connect` signature updated to accept `AxTreeCache`
- `findByFilter` uses `queryAXTree` for simple filters; returns "not found" immediately
  on empty queryAXTree result (no double-cost fallback)

## 0.1.0 (2026-04-06)

### Added
- CLI commands: `init`, `discover`, `dom`, `click`, `fill`, `screenshot`, `scene`, `snap`, `launch`, `wait`, `stop`
- Lazy TCP server with auto-shutdown after 5min idle
- CDP transport with IPv4/IPv6 dual-stack support
- Runtime adapters: Electron, Tauri (with internal target filtering), Browser
- PixiJS scene extractor with diff support
- DOM accessibility tree inspector with ref IDs and filtering
- Multiwindow support via `--window` flag
- Claude Code plugin with `verify` skill
- Security: TCP auth token, shell injection protection, buffer limits, args validation
