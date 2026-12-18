# Connect and interact

For commands that target a window, use `--window <id|name>`. Without it a command uses the window the previous
command on this CDP port used, while that window is open, so a popup the app opens does not take
over. The first command, and the first after the server restarts, takes the first app window
CDP lists, usually the newest: pass `--window` there. Output is plain text, except `discover` (JSON) and
`screenshot` (a file path). Refs (`[ref=N]`) and req handles (`[req=N]`) are reallocated on every
listing call — always expand from the most recent one.

## Contents

- [Discovery & launch](#discovery--launch) — `launch`, `discover`, `stop`
- [DOM inspection](#dom-inspection) — `dom`
- [Interaction](#interaction) — `click`, `hover`, `fill`, `key`, `drag`
- [Modals & file pickers](#modals--file-pickers-dialog-upload) — `dialog`, `upload`
- [Waiting](#waiting-wait) — `wait`

### Discovery & Launch
```bash
agent-view launch                      # Start app from config, wait for CDP readiness (all runtimes incl. Tauri)
agent-view discover                    # List windows (JSON) — get window IDs
agent-view stop                        # Stop the lazy server
```

**Port conflict**: if the configured port is held by a non-CDP process (e.g. a stray webpack-dev on the same port), `agent-view launch` exits non-zero with `code: PORT_CONFLICT` and reports the owning PID/process name.

**Server of another version**: the first call that reaches a server started by another agent-view version replaces it and then runs, printing `agent-view: server <old> replaced by <new>` on stderr. If an older server lacks this check, run `agent-view stop` once after upgrading from one.

**Tauri**: launch works the same as Electron, but the wait timeout is 10 min (cargo builds are slow). A port conflict on the Tauri devUrl port is almost always a parallel browser-dev.

### DOM Inspection
```bash
agent-view dom                          # DOM accessibility tree (default window)
agent-view dom --window <id|name>       # Specific window
agent-view dom --filter "button"        # Filter by text/role
agent-view dom --depth 3                # Limit tree depth
agent-view dom --compact                # Merge single-child chains onto one line (~40-60% fewer tokens)
agent-view dom --count                      # Count of all visible nodes (single integer line)
agent-view dom --filter "row" --count       # Count matching nodes — e.g. "does this table have 5 rows?"
agent-view dom --max-lines 200          # Hard line budget; refs for truncated nodes still stored
agent-view dom --diff                   # Lines changed since last dom call (+ added / - removed)
```

`--count` skips tree output and ref mutations — cheapest way to assert "element exists N times" without loading the full tree into context.

**Test ids.** A node carrying a test id prints it: `button "Save" [testid=save-btn] [ref=12]`. An
unnamed wrapper that carries one is printed too (`generic [testid=email] [ref=6]`), because
component libraries put the id on the wrapper. The attribute is `testIdAttribute` from
`agent-view.config.json`; without it `data-testid`, `data-test-id`, `data-test`, `data-qa` and
`data-cy` are all read. A test id survives HMR, navigation and text changes; a ref does not. Once
`dom` has shown a test id, address the element with `--testid` (below). Limit: an element absent
from the AX tree prints no line. An inline `<span data-testid>` holding only text prints as its
`StaticText`, without the id. `--testid` still finds it.

**Iframes.** An iframe the window's own process renders (same-origin, as an embedded SPA usually is)
is part of the window: `dom` prints its tree under its `Iframe` node, and refs, `--filter`, `--testid`,
`--selector`, `wait`, `upload` and the `act` table and steps reach elements in it and in iframes nested
in it, clicked at their point on the page. Matches across frames count together (`first visible of 2`),
the main document's first. An iframe another process renders (a cross-site one) has its own `iframe`
target in `targets`, and agent-view does not search it: `dom`, the `act` table and every
not-found error end with `Not searched: cross-origin frame in another process, out of agent-view's
reach: <url>`. Reach it only by a point, `--pos x,y` or `act click css=iframe@x,y`, read off a screenshot.

### Interaction
```bash
agent-view click <ref>                  # Click element by ref from dom output
agent-view click --filter "Save"        # Find element by text and click
agent-view click --pos 100,200          # Click by coordinates — CANVAS ONLY, see below
agent-view click <ref> --double         # Double-click (fires dblclick handlers); works with --filter / --pos too
agent-view click <ref> --right          # Right-click (fires contextmenu); works with --filter / --pos too
agent-view click <ref> --modifiers ctrl # Keys held through the click: alt|ctrl|meta|shift, comma-separated (ctrl = multi-select)
agent-view click --testid save-btn      # By test id (see "Test ids" above)
agent-view click --selector "tr:nth-child(3) button"  # By CSS selector
agent-view click --scene "Tower 3"      # cesiumjs, app-hook: a scene object by id, name or label, where it is drawn now; --right / --double too
agent-view hover --testid save-btn      # Pointer onto it as a user's, rested 1 s: tooltips, hover previews, highlights
agent-view hover --scene "Tower 3" --hold-ms 1500   # Same targets as click (ref, --filter, --selector, --pos, --scene); --hold-ms 0..10000
agent-view hover --pos 5,5 --hold-ms 0  # Move the pointer off whatever it rests on (a tooltip closes)
agent-view fill <ref> "text"            # Type into input field
agent-view fill --testid email "a@b.c"  # A test id on a wrapper resolves to the input/textarea inside
agent-view key ctrl+z                   # Press keys on the focused element: hotkeys, Escape, Enter, arrows
agent-view key "ArrowDown ArrowDown Enter"   # Space-separated chords, pressed in turn
agent-view key ctrl+c --testid stage    # Aim first: pointer onto the element, focus into it (--selector too)
agent-view drag --from <ref> --to <ref>          # Drag element to another element by ref
agent-view drag --from-pos 50,80 --to-pos 200,300  # Drag by coordinates (for canvas / Pixi)
agent-view drag --from <ref> --to <ref> --steps 25 --hold-ms 60  # Smoother movement, longer hold
agent-view drag --from-pos 385,303 --to-pos 1250,589 --cancel  # HTML5: dragCancel instead of drop
agent-view drag --from-pos 385,303 --to-pos 1250,589 --html5   # Fail unless an HTML5 drag started
```

`drag` presses and moves via CDP; if Chromium starts an HTML5 drag (`draggable=true`) it takes it
over with `Input.dispatchDragEvent` and drops with the app's real `dataTransfer`, otherwise it is a
plain pointer drag. The first output line says which: `via html5 drop` followed by one line per
MIME type (`application/json: "..."`) — check the payload is the app's, not a text selection — or
`via pointer` with a warning when no HTML5 drag started. Start HTML5 drags on a cell without a
control: an input/select/button under the cursor swallows `dragstart`. Endpoints can mix
ref and coordinate (e.g. `--from <ref> --to-pos 400,300`). For canvas/Pixi targets always use
`--from-pos`/`--to-pos` — derive the centroid via `agent-view eval` from the scene graph.
Refs are resolved fresh on each call, so window resizes between snapshots are tolerated.
Increase `--steps` for handlers using `globalpointermove` so intermediate frames are not skipped.

`key <keys>`: a chord is `alt|ctrl|meta|shift` joined by `+` to one key — a DOM key name, any case
(`Enter`, `Escape`, `Tab`, `Delete`, `Backspace`, `ArrowDown`, `Home`, `PageUp`, `F5`, `Numpad7`; short
`esc`, `del`, `space`, `up|down|left|right`) or one character (`ctrl+z`, `ctrl++`, `shift+/`; a letter
in any case, `shift` makes it upper). The page gets `key`, `code` and `keyCode` as a US keyboard sends
them, the modifiers pressed as keys of their own around the chord, and a printable key without
ctrl/alt/meta types its character into a focused field. Any other DOM key name in its own casing
(`MediaPlayPause`, `BrowserBack`) is sent as `key` and `code` with `keyCode` 0 — a misspelt one too, so
read the app's reaction, not the `Pressed` line.
Without `--testid` / `--selector` the keys go to whatever has focus. With one, they are aimed first as
a user would: the pointer moves onto the element (an app that scopes hotkeys by the panel under the
pointer) and focus goes to it or its nearest focusable ancestor, else leaves the focused element for the
body. Output `Pressed ctrl+z` / `Pressed ctrl+c on testid "stage"`; exit 1 with `"hyper+z": hyper is
no modifier — alt|ctrl|meta|shift` or `"ctrl+escap": no key escap — a DOM key name (Enter, Escape, ArrowDown, F5, MediaPlayPause …) or one character`.
On macOS a native editing shortcut (`meta+c` in a text field) reaches the page's listeners but not the
editor's built-in copy.

With `--modifiers` the output ends in `holding ctrl+shift` (`Clicked ref 3 holding ctrl`); an unknown
key exits 1 with `--modifiers x — comma-separated alt|ctrl|meta|shift`.

The pointer moves onto the point before every press of `click` and the act click ops, as a user's does,
so a handler that reads the last move (a map's draw tool) sees the click's point. `hover` brings the
pointer in as a hand does: ten moves a frame apart from where the last `click`, `hover`, `drag` or aimed
`key` left it — from 40 px up-left of the point when unknown (a new server) or already on it, so
`mouseenter` fires again — then rests it `--hold-ms` (default 1000) before answering: `Hovered testid
"save-btn", held 1000ms`, `Hovered scene "Tower 3" at (640, 410), held 1500ms`. The pointer stays there
after the command; the next `hover` elsewhere (or `hover --pos` on an empty spot) moves it off, and a
tooltip opened by the last one may cover what you read next. A bad hold exits 1 with `--hold-ms x —
whole milliseconds, 0 to 10000`; the target errors are those of `click`.

Every read of an element's box (a click or drag on an element, not `--pos`; a `screenshot` crop; the
`act` cover check) waits until two reads two animation frames apart agree, so a toast sliding in is
hit where it comes to rest, not missed on its first frame. An element still moving after 1 s (a looping
animation) is taken where it is then. A static element costs two frames. `act` steps and `act replay` click the same way.

`--testid` / `--selector` act on the **first visible** match; hidden copies (`v-show`, a closed
popover) are skipped. When several match, the output says so — `Clicked testid "row" (first visible
of 3)` — and the address is too broad: narrow it, e.g. a `--selector` with `:nth-child`. Exit 1 with
`No element matches testid "x"` when nothing matches, and with `None of 2 element(s) matching
testid "x" is visible` when every match is hidden. Pass exactly one of `<ref>`, `--filter`,
`--testid`, `--selector`, `--pos`, `--scene`. `fill` exits 1 with `No input or textarea at or inside the
element` when the element holds no field.

`--scene <object>` (engines `cesiumjs`, `app-hook`; `hover --scene` too) matches the entity id, name or label text exactly, and clicks
its point on the canvas at the time of the call, so a pan, zoom or resize in between does not
matter: `Clicked scene "Tower 3" at (640, 410)`. Exit 1 with ``No scene object "x". Run
`agent-view scene` ``, `2 scene objects "x": <id>, <id> — address one by id; …` (an id `scene` shows
as a uuid is generated per load: fine for one click, refused in a saved act script), or `Scene object
"x" is covered or off screen` when it has no point, is not among the objects drawn at that point, or
HTML over the canvas would take the click (behind the globe: `scene --goto "x"` first). On an engine
whose adapter cannot locate objects: `The pixi adapter cannot locate scene objects`.

**Coordinates are a last resort.** `--pos` / `--from-pos` / `--to-pos` exist for canvas and WebGL,
where no ref exists. On DOM, use `--testid` when `dom` shows one. Otherwise run
`dom --filter "<text>"` → take the `[ref=N]` → `click <ref>`, or `click --filter "<text>"` in one
step. A coordinate pair breaks on any layout
shift, scroll, zoom, or window resize, and it clicks whatever now sits at that point — silently.
If you reach for `--pos` on a DOM element, first say why the ref was not usable.

### Modals & file pickers (`dialog`, `upload`)

A modal that agent-view cannot answer stops a run dead: the window looks frozen, every
later command times out, and nothing says why. Two kinds, handled differently.

**JS modals — `alert` / `confirm` / `prompt` / `beforeunload` — are answered for you.**
Nothing to set up. While agent-view is attached these never block the page: the default
standing answer is *dismiss*, and each one is recorded. `agent-view dialog` is the
reliable place to read that record; the console feed carries the same line
(`[agent-view] confirm auto-dismissed: <message>`) but only from the moment console
attaches, so a modal answered before your first `console` call reaches `dialog` alone.

```bash
agent-view dialog                      # standing answer + every modal this window has seen
agent-view dialog policy accept        # confirm() → true from now on
agent-view dialog policy accept --text "name"   # prompt() → "name"
agent-view dialog policy dismiss       # back to the default
agent-view dialog dismiss              # answer one that is open right now
agent-view dialog accept --text "x"    # …ditto, accepting
```

`dialog accept` / `dialog dismiss` exist for a modal that was already open **before**
agent-view attached — that one produced no event, so no policy applied to it.

**Native file pickers never open — you answer them in advance.** Which mechanism applies
depends on how the app opens the picker, and `dialog arm` sets up all of them at once,
so you do not have to know:

```bash
# The input already exists in the DOM (even hidden) — no picker at all, cheapest path
agent-view upload --selector "#file-input" --file ./fixtures/a.png
agent-view upload --selector "#imgs" --file ./a.png --file ./b.png   # multi-select
agent-view upload --ref 12 --file ./a.png                            # if the AX tree exposes it

# The input is created inside the click handler, or the app calls a native dialog API
agent-view dialog arm --file ./fixtures/a.png    # then click the button that opens it
agent-view dialog arm --cancel                   # act as if the user pressed Cancel
agent-view dialog disarm                         # let real pickers open again
```

Rules that actually bite:

- **Arm before the click.** A picker cannot be caught once it is open. `arm` is one-shot —
  it is spent by the first picker and interception turns itself off, so a later click
  opens a real OS dialog.
- **Click through `agent-view click`, never `eval "el.click()"`.** Chromium refuses to
  open a file picker without user activation, and an eval-driven click carries none: the
  picker is silently dropped and never intercepted.
- **Hidden inputs have no ref.** `display:none` / `v-show="false"` keeps them out of the
  AX tree, so `dom` never prints one. Use `--selector`. `upload` has no `--filter` on
  purpose: an accessible name lands on the label, not on the input behind it.
- **`beforeunload` is always dismissed**, whatever the policy — accepting it navigates
  away and loses the state you are checking.
- Paths are resolved against your cwd and must exist — CDP accepts a bad path silently and
  the app then reads an empty file.
- `agent-view dialog` after the fact shows what was intercepted and what was answered.

Known limits: `showOpenFilePicker()` (File System Access API) exposes no input to fill, so
it can only be cancelled. Electron does not implement `window.prompt` at all. Native
dialogs opened straight from an Electron **main** process (`dialog.showOpenDialog` behind
an IPC channel) are out of reach — CDP does not see the main process.

### Waiting (`wait`)

```bash
agent-view wait --filter "Saved"                    # until the text appears in the AX tree
agent-view wait --filter "Saved" --timeout 20       # max wait in seconds (default 10)
agent-view wait --filter "Row 5" --window "Main"    # specific window
agent-view wait --testid order-saved                # until an element with this test id is visible
agent-view wait --selector ".toast.success"         # until a selector match is visible
```

Exactly one of `--filter`, `--testid`, `--selector`. Exits as soon as the element appears; exits
non-zero on timeout — so `&&` after it is a real gate.
A mounted but hidden match (`v-show`, `display:none`, `visibility:hidden`) does not end a
`--testid` / `--selector` wait. On timeout the error says whether nothing matched or every match
was hidden.
