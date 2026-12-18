# Runtime diagnostics

## Runtime State (`eval`)

Reads runtime values DOM/screenshot can't reveal — store contents, computed flags, worker internals.
**Requires `"allowEval": true` in `agent-view.config.json`** — if the call returns "eval is disabled", tell the user to add the flag rather than working around it.

```bash
agent-view eval "store.state.user.role"                       # default page target
agent-view eval --window "Settings" "router.currentRoute.path"
agent-view eval --target sync-worker "self.queue.length"      # SharedWorker / ServiceWorker by id or substring
agent-view eval --await "document.fonts.ready.then(() => document.fonts.status)"
agent-view eval --json "({ buttons: document.querySelectorAll('button').length })"
agent-view eval --file probe.js                               # multi-line code: read from a file
```

A result that is a Promise needs `--await`: without it `eval` exits 1 with `The result is a Promise,
still running in the page. Add --await to get its value.` (the call itself did run). An `--await`
that outlives the 45 s deadline does not stop the Promise: the timeout says so, and whatever a probe
patched stays patched until it settles, so check its restore before running it again.

Multi-line code goes through `--file`: on Windows the npm `.cmd` shim (PowerShell, cmd, `npx`) cuts an
argument at its first newline, and the rest arrives as `SyntaxError: Unexpected end of input`.

When to reach for `eval` instead of `dom`:
- The truth lives in JS state, not the DOM (Pinia/Vuex/Redux/Zustand store, Vue refs, computed values, app singletons).
- The target is a worker (`shared_worker`, `service_worker`, `worker`) — DOM doesn't exist there.
- You need a precise number/string answer, not a tree to scan.
- Verifying a `window.*` API or globally-exposed object exists. `eval` runs in the page's **main world**, so anything set on `window` directly or exposed via `contextBridge.exposeInMainWorld` is reachable. APIs placed only in an isolated-world preload (without `contextBridge`) will NOT be visible — that is not an agent bug, that is the host app's wiring.

## Reactive State (`watch`)

Streams JSON-patch diffs of an expression over time. Use when you need to see *what changed* between an action and a final state — `eval` shows the snapshot, `watch` shows the trajectory. **Requires `"allowEval": true`.**

```bash
agent-view watch "store.cart.total"                                # 250ms poll, default 10 changes or 30s
agent-view watch "appState" --until "appState.status === 'ready'"  # wait-for-condition with diff log
agent-view watch "store.user" --max-changes 1                      # capture exactly one change after a click
agent-view watch "appState" --json                                 # NDJSON, machine-readable
```

When to reach for `watch` instead of `eval`:
- Debugging "the click did X but state shows Y — what happened in between?"
- Time-based assertions ("wait until store.status === 'ready'") — `--until` exits cleanly when truthy.
- Confirming an action triggered the *expected* sequence of mutations, not just the final state.

Output: `init` line (baseline), one line per RFC 6902 op (`replace /path old → new`, `add /items/0 ...`), final `stop` line with reason. Snapshot size cap 256 KB — narrow the expression (`store.x.y`, not `store`) for large objects.

## Console (`console`)

Console attaches on the first call. Run `console --clear` before the action, wait for its result, then check `console --level error,warn`. Earlier output may be missing.

```bash
agent-view console                              # buffered messages from auto-attached targets
agent-view console --level error,warn           # filter
agent-view console --target sync-worker         # one target (title/URL substring, same fuzzy semantics as eval --target)
agent-view console --target IJ56KL              # one target (exact id)
agent-view console --follow --timeout 10        # stream window (use sparingly — 10s of waiting)
agent-view console --follow --until "ready"     # exit as soon as a message contains "ready"
agent-view console --follow --until "/error/i"  # exit on regex match (case-insensitive)
agent-view console --clear                      # baseline before an interaction
agent-view console --since "2026-04-26T10:00:00Z"
```

`--until` requires `--follow`. Exits immediately when a message matches (substring or `/regex/flags`). On timeout without match exits non-zero.

Standard pattern for "did this action error?":
```bash
agent-view console --clear
agent-view click --filter "Save"
agent-view wait --filter "Saved"
agent-view console --level error                # expect "(no console messages)"
```

Default attached target types: `page`, `shared_worker`, `service_worker` (override via `consoleTargets` in config).

## Log feed (`logs`)

`console` reads a ring buffer that dies with the server; `logs` records the same messages — page *and* every worker — into one file you can grep later. Reach for it when a bug needs a timeline instead of a snapshot: intermittent failures, long scenarios, anything spanning reloads or worker restarts.

Feeds are scoped to the CDP port, so parallel worktrees each record their own app; give each one its own feed path (the default relative `.agent-view/console.log` already does, one per checkout).

```bash
agent-view logs start --truncate           # start clean; keeps recording across reloads
agent-view logs                            # tail last 200 records (alias of `logs tail`)
agent-view logs tail --grep "ws closed"    # substring or /regex/
agent-view logs tail --since -2m           # -30s | -5m | -2h | 09:31 | 09:31:02.500 | ISO
agent-view logs tail --level error,warn -n 50
agent-view logs clear                      # truncate feed + drop console buffer (baseline)
agent-view logs status                     # attached targets, feed size, tick count
agent-view logs stop
```

Feed format — one record per line, always `HH:MM:SS.mmm [level] [type:id8] text`, local time, embedded newlines escaped as `\n`. That makes external `grep`/`awk` safe on it; a wrapped stack or JSON payload never breaks line-oriented filtering.

Default file `.agent-view/console.log` in the project root (override with `logFile` in config or `--file`). Caps at 8 MB, then rotates once to `<file>.prev` (`logMaxBytes` to change). Recording suspends the server's 5-min idle shutdown, so a long scenario keeps writing.

Standard pattern for "it fails once every N runs":
```bash
agent-view logs start --truncate
# … drive the scenario, reload, retry as many times as needed …
agent-view logs tail --level error,warn
agent-view logs tail --grep "/socket|retry/" --since -5m
agent-view logs stop
```

**Probes** (`--probe <file.js>[@target]`, requires `allowEval`) inject JS that logs into the same feed — use it when the evidence you need isn't logged by the app (wrap a method, count events, dump a scheduler). The probe is re-injected automatically whenever its context is gone: page reload, worker restart. Write it idempotent and let it report via plain `console.log`.

```bash
agent-view logs start --probe ./probes/orchestrator.js@shared_worker --probe ./probes/audio.js@index.html
```

## Network (`network`)

Request/response timeline, headers, timing, bodies, and WebSocket/SSE frames. Use to confirm an expected API call fired, diagnose a silent 404 / CORS block / missing auth header, or verify "button disabled until the network completes".

```bash
agent-view network                              # recent requests, newest at the bottom
agent-view network --req 3                       # expand one: headers, timing, body / WS frame log
agent-view network --status 4xx,5xx              # only failures (class or exact code, e.g. 404)
agent-view network --method POST                 # mutations among reads
agent-view network --type xhr,fetch              # drop document/image/font noise
agent-view network --url "*/api/save*"           # URL substring or * glob
agent-view network --follow --until "/api/save"  # stream until a matching request fires
agent-view network --clear                       # baseline before an interaction
```

**Eager, unlike `console`.** `network` captures from app launch, so page-load traffic (initial XHR/fetch, auth handshakes, boot 404s) is usually already buffered by the time you call it — in most cases you don't need to reload. `console` is the opposite (lazy: attaches on first call, loses earlier output). Call this asymmetry out so it isn't mistaken for a bug. Caveat: for very fast apps the earliest request can fire before capture attaches. If boot traffic looks missing, don't conclude "no request fired" — reload (`agent-view eval "location.reload()"`) and re-check before deciding.

`[req=N]` handles are reallocated on every list call (like `dom` refs) — expand from the most recent list. Sensitive headers are redacted by default (`--raw-headers` reveals them). Response/request **bodies** require `"captureBody": true` in config; WebSocket frame payloads are visible by default.

**Shared workers are captured too**, their lines ending `[shared_worker:<id8>]`; `--target <name>` (the worker's name, its title in `targets`) shows only theirs. A worker that a reload re-creates stays in capture, and one that appears later joins on its own within ~2 s. When a worker or window is gone, its requests stay in the list, and `--target` still finds them. A shared worker's response body is fetched only by `--req`, not at load: a body asked of a worker that has just ended kills the app, so after its end `--req` prints `response body: unavailable: <why>`. Dedicated and service workers are not captured.

Standard pattern for "did the save call fire and succeed?":
```bash
agent-view network --clear
agent-view click --filter "Save"
agent-view wait --filter "Saved"
agent-view network --url "*/api/save*"          # expect one POST with status 200
```

## Reachability (`coverage`, `listeners`)

Use these before writing "no user action reaches this code" in a review. Reading a diff cannot prove reachability; running the app can.

**Only positive answers are cheap.** Proving a path exists costs one run of that path. Proving no path exists costs every path, so it is never bought. Both commands therefore treat an empty result as a valid answer with exit 0 — never as a failure — and neither ever proves unreachability.

`coverage` reports which functions ran since the last `--clear`, grouped by script URL:

```bash
agent-view coverage --clear                     # open the window: counters reset
agent-view coverage                             # what ran since --clear (and reset again)
agent-view coverage --file "OrderForm"          # scripts whose URL contains this
agent-view coverage --filter "onSubmit"         # function name or script URL contains this
agent-view coverage --count                     # just the number of executed functions
agent-view coverage --all                       # include node_modules / runtime / url-less scripts
agent-view coverage --max-lines 40              # cap the output, tail `… N more lines`
agent-view coverage --target sync-worker        # a worker's own window
```

Standard pattern for "does clicking Save reach the code I changed?" — `clear → act → check`:
```bash
agent-view coverage --clear \
  && agent-view click --filter "Save" \
  && agent-view coverage --file "OrderForm"     # expect the handler by name
```

**Every read is also a reset**, so two `coverage` calls in a row report different things — that is what makes one click attributable. Empty output is `(no code executed since --clear)`: it means *this* action did not reach the code, not that nothing can. Granularity is the function; unnamed functions print as `<anonymous>@<offset>`. Coverage lives in the V8 isolate, so a reload wipes it — `--clear` again after `location.reload()`. Reading before any `--clear` is an error telling you to run `--clear` first. `node_modules`, runtime bundles and url-less (`eval`'d) scripts are hidden unless `--all`.

`listeners` reports what is bound to one node and where each handler was declared:

```bash
agent-view listeners --filter "Save"    # node by accessible name, as in `click --filter`
agent-view listeners --ref 12           # node by ref from `dom`
agent-view listeners --selector "#save" # node by CSS — for nodes the AX tree never exposes
agent-view listeners --depth -1         # whole subtree (CDP depth; default 0)
```

Positions are 1-based (`file.vue:88:14`) and paste straight into a review comment. `(no listeners on this node)` means the node itself has none — the handler may still be delegated from an ancestor, so try `--depth -1` from a parent before concluding anything. An unresolvable script falls back to `scriptId:7:88:14`. Reach for `--selector` only when the node has no `[ref=N]` — hidden and `aria-hidden` elements never enter the AX tree.

## Memory (`heap`)

Named V8 heap snapshots, compared by class. Use the memory leak workflow for snapshot selection and interpretation.

```bash
agent-view heap take --name baseline            # full GC, then snapshot; default names are s1, s2, …
agent-view heap take --name target -t worker    # a worker's own heap
agent-view heap diff                            # the two most recent snapshots
agent-view heap diff baseline target            # by name
agent-view heap diff --detached                 # detached DOM nodes only
agent-view heap diff --filter "OrderRow"        # class name contains this
agent-view heap summary                         # classes of the latest snapshot by size
agent-view heap retainers "Detached <div class=\"row\">"   # who holds the instances, one hop up
agent-view heap list                            # snapshots the server holds
agent-view heap clear                           # drop them
```

`take` prints one line: `Snapshot "target" (page:Orders): 184,203 nodes, 41.2 MB, 240 detached DOM nodes (960 KB)`. The JSON never leaves the server; only the class table and the graph are kept, and they go away when the server idles out (5 min) or on `clear`.

`diff` prints a header with the node, byte and detached deltas, then one row per class whose count or size changed, largest size growth first: `class  Δcount  Δsize  count`. Class names are V8's: JS objects by constructor (`OrderRowVM`), DOM nodes by tag and attributes (`<div class="row">`, `Detached <canvas>`), everything else by kind (`(string)`, `(closure)`, `(compiled code)`). Two snapshots with nothing changed print `(no class changed between "a" and "b")`, exit 0. `diff` before two snapshots exist is an error naming the recovery.

`retainers <class>` prints `retainer  instances` rows: `Array []` means the instances are elements of an `Array`, `RowRegistry .el` means they are the `.el` property of a `RowRegistry`. Distinct instances are counted, not edges; weak edges and the class's own instances are excluded. A class with no instances prints `(no instances of "X" in "s")`, exit 0. Quote the class name: it contains spaces and angle brackets.

`--max-lines <n>` caps `summary`, `diff` and `retainers` with the usual `… N more lines` tail.

## Targets (`targets`)

When `--window` doesn't show what you expected, or you need a worker target id for `eval`/`console`:

```bash
agent-view targets                                       # everything connectable
agent-view targets --type shared_worker,service_worker   # filter
agent-view targets --json                                # machine-readable
```

You usually don't need this — `eval --target <substring>` and `--window <name>` both do fuzzy matching. Reach for `targets` when the substring is ambiguous.

`targets` prints ids truncated to 8 chars, and `--target` / `--window` accept that printed handle (case-insensitive id prefix, ≥4 chars) as well as a full id or a title/URL substring. An ambiguous prefix is reported as ambiguous rather than resolved to an arbitrary target. Worker targets often share a blank title, so the printed id prefix is the reliable handle for them.

Dedicated workers (`new Worker`) are listed as `worker`, found through their page: Electron leaves them out of
the DevTools target list. `eval --target` and `heap take --target` reach them; `console`, `logs` and `network`
do not see them.
