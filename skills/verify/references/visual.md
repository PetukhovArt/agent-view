# Visual checks

## Screenshots

Keep the target drawn for capture. For background Electron windows use
`webPreferences.backgroundThrottling: false` and keep the window restored.
For Chrome use a separate window with `--disable-backgrounding-occluded-windows` and
`--disable-renderer-backgrounding`. If capture fails on a hidden window, restore it before retrying.

```bash
agent-view screenshot --scale 0.5              # Recommended: half-res PNG
agent-view screenshot --scale 0.5 --window <id>  # Specific window
agent-view screenshot --crop "Sidebar"         # Crop to element bounding box
agent-view screenshot --crop "Chart" --scale 0.5  # Crop + scale (stacks)
agent-view screenshot --crop "Active bookings" --crop-up 1  # Crop the card, not just its heading
agent-view screenshot --testid order-card      # Crop to the element with this test id
agent-view screenshot --selector ".chart"      # Crop to the first visible selector match
agent-view screenshot                          # Full-res PNG
agent-view screenshot --out shots/home.png     # Write to this path (directories created) instead of the temp dir
```

`--out <path>` takes a relative path against the directory you run in, prints the resolved path, and combines with `--scale` and every crop.

`--crop <filter>` resolves the element with the same filter syntax as `dom --filter`, then crops the screenshot to its bounding box. Prefer `--crop` over full-window screenshots whenever you only need to inspect a specific section. Falls back to full-window with a stderr warning if the filter matches nothing. `--testid` / `--selector` crop the same way and take `--crop-up`, but a miss exits 1 instead: an exact address that misses is a wrong address, and a full-window capture would spend ~19k tokens on it. Pass at most one of `--crop`, `--testid`, `--selector`.

**Hidden window**: Chromium draws no frame for a minimised or covered window or a background tab
(`document.visibilityState` is `hidden`), so `screenshot` fails at once with `Window is hidden
(minimised, covered or a background tab): …` and the launch flags that keep the window drawing.
agent-view never brings a window to the front. `dom`, `click`, `fill`, `eval` and the rest work on a
hidden window. Electron with `backgroundThrottling: false` reports `visible` even when minimised, and
there a screenshot of a minimised window still times out.

Screenshot pixels are CSS pixels, whatever the OS display scale: a point read off a full-window screenshot is the `click --pos` / `drag --from-pos` coordinate as is. Divide it by `--scale` when you passed one; on a `--crop` it is an offset from the element's top-left (the `act … @x,y` form).

A text filter usually matches the text-bearing node, so cropping on a section title returns a thin strip of that title. `--crop-up <n>` climbs `n` element ancestors before cropping — use `1` (sometimes `2`) to get the surrounding card/section. When a crop comes back text-sized, the command says so on stderr.

## Viewport and media emulation (`emulate`)
```bash
agent-view emulate --width 390 --height 844 --scale 2 --pointer coarse   # a phone
agent-view emulate --color-scheme dark                                   # light|dark; keeps the other values
agent-view emulate --reduced-motion
agent-view emulate                                                       # prints the current state
agent-view emulate --json                                                # { width, height, scale, colorScheme, pointer, reducedMotion }
agent-view emulate --reset                                               # drops every emulation
```

Prints `emulation: width=390 height=844 scale=2 color-scheme=dark pointer=coarse reduced-motion`, or `emulation: none`. `--json` prints `null` for a value not emulated (`reducedMotion`: `false`). A flag changes only the value it names; `--reset` drops the others first and then applies its own flags. `--width` / `--height` are whole CSS px (1 to 10000), `--scale` a device pixel ratio (0.1 to 10), `--color-scheme` is `light` or `dark`, `--pointer` `fine` or `coarse`. `--pointer coarse` turns touch emulation on so `(pointer: coarse)` matches; `fine` only turns it off.

The state is kept per window in the server until `--reset`, `stop` or the idle shutdown, and every other command (`screenshot`, `audit`, `act`, `eval`) sees it; a screenshot is in CSS px of the emulated viewport. A reload keeps it; a session the server re-creates gets it applied again. Verified on Chromium and Electron; not measured on Tauri (WebView2).

## Layout audit (`audit`)
```bash
agent-view audit                                      # every rule, whole page
agent-view audit --root settings-panel                # a test id or selector, and what it holds
agent-view audit --rules overlap,target-size          # offscreen, clipped, text-clip, overlap, target-size, contrast
agent-view audit --min-target 32                      # px; default 24, 44 under a coarse pointer
agent-view audit --shot out/audit.png                 # viewport PNG, every finding's rect drawn on it
agent-view audit --json                               # { viewport, coarsePointer, scanned, truncated, counts, findings }
agent-view audit --max-lines 200                      # findings printed before the rest is counted (default 50)
```

One line per finding, then `audit: 1 error, 1 warning, 800x600 viewport, 64 elements` (`audit: no findings, …` when clean):

```
error offscreen paragraph "Pushed past the edge" testid=bad-offscreen @720,10 136x16 — extends past the right by 56 px of the 800 px wide viewport
warn  target-size button "Close" testid=bad-small-button @20,290 16x16 — 16x16 px, below 24 px
```

`error` rules: `offscreen`, `clipped`, `text-clip`, `overlap`. `target-size` is `warn`, and `error` under a coarse pointer (`emulate --pointer coarse`); `contrast` is `warn`. A finding without a test id ends with `selector=<css>`. `--json` finding: `{ rule, severity, target: { testid?, role?, name?, text?, selector }, rect: { x, y, width, height }, detail }`, rect in viewport CSS px.

Exit `0` no error finding (warnings alone exit 0), `1` at least one error finding, `2` the audit could not run (unknown `--rules` name, no element for `--root`, no window). Never flagged: `display: none`, `visibility: hidden`, opacity near 0, zero-size, sr-only, content a scroll container can scroll to, ellipsis and line-clamp text (not an icon or control cut by such a box), closed drawers parked off-canvas, layers (dialog, popover, tooltip, `z-index`) over content, collapsed `<details>`. It audits the viewport the window has now: run `emulate` first to audit a phone, `--color-scheme dark` for the dark theme. No `allowEval` needed: the page is read by a fixed script, never by caller code.

`audit --scene` audits a canvas scene instead of the DOM, through the Scene Hook (`"webgl": { "engine": "app-hook" }`) whose nodes carry `bounds` (see Scene below). Text nodes are the nodes whose `type` contains `text` or `label` (any case); invisible nodes, and nodes under an invisible one, are skipped. Same finding shape, `--json`, `--shot` and exit codes; findings are all `error`:

| Rule | Finds |
|---|---|
| `scene-text-out` | a text node whose bounds are not inside its parent's bounds (a parent with no bounds is skipped) |
| `scene-overlap` | two text nodes with the same parent whose bounds intersect |
| `scene-offscreen` | a text node whose bounds cross the viewport edge; one wholly outside is fine |

`--rules` then takes those names; `--root` and `--min-target` do not apply. A finding's `target` is `{ testid: <node id>, role: <type>, name, selector: "Panel \"Legend\" > Text" }`, the selector being the path through the nodes. Exit `2` with a message when it cannot run: another engine (`This engine gives no bounds: …`), no hook on the page (`No scene: …`), or a hook whose nodes carry no `bounds` (`This scene gives no bounds: expose a bounds { x, y, width, height } in page CSS px on its nodes through window.__AGENT_VIEW_SCENE__.nodes()`).

## Scene

These commands read the scene graph from canvas-based rendering engines. Skip this section if the project has no `webgl` field in config.

```bash
agent-view scene                        # Scene graph from configured engine
agent-view scene --filter "player"      # Filter by object name/type
agent-view scene --verbose              # Extended props (scale, alpha, rotation)
agent-view scene --diff                 # Changes since last call
agent-view scene --compact              # Merge single-child chains onto one line (reduces output)
agent-view snap                         # DOM + Scene combined
agent-view snap --scale 0.5             # DOM + Scene + Screenshot (path appended as === Screenshot === section)
agent-view scene --goto 10.5,45.25,5000    # cesiumjs, app-hook: camera straight down over lon,lat (degrees) at height (m)
agent-view scene --goto -70.5,-33.25    # … keeping the current height; negative lon/lat as is
agent-view scene --goto "Tower 3"       # … over a scene object by id, name or label
agent-view scene --goto "Tower 3" --height 2000   # … at 2000 m; --height fits either form, not lon,lat,height
```

Engines: `"engine": "pixi"` reads `window.__PIXI_DEVTOOLS__`; `"engine": "cesiumjs"` finds the
viewer in this order: a vue-cesium app (`$VueCesium` of each `[data-v-app]` root), then the viewer global
`window.__CESIUM_VIEWER__ = { viewer, Cesium }` (the app sets it; an ESM build has no `window.Cesium`),
then plain CesiumJS through the global `window.Cesium` (the scene is read on the next frame). A Cesium
scene prints one entity per line, keyed by its id; the name is the entity's `name`, else its label
text, and the type lists its graphics:

```
Viewer "cesiumContainer" via=vue-cesium
  Entities
    billboard+label "Tower 3" (640,410) id=tower-3
    billboard+label "Far side" id=9f6ff9e9-…
    polygon id=5e5f034f-…
  DataSource "clusters"
    billboard (358,76) id=cl-2
```

`(x,y)` is the page point a click lands on; none means no position, off the canvas or behind the
globe. `--verbose` adds `lonlat=lon,lat,height`. `--goto` prints `Camera over (10.5000, 45.2500) at
5000 m`, or `Camera over "Tower 3" (…) at … m` for an object. A height both in the coordinates and as
`--height` exits 1 with `height given twice: in 10.5,45.25,5000 and as --height 2000`; a height that is no
number with `--height <metres>: "x" is not a number`, and `--height` without `--goto` with `--height goes with --goto`. A `scene`, `click --scene` or `--goto`
call also keeps every viewer it found in `window.__agentView.cesium` (`[{ key, via, viewer, scene,
Cesium }]`), so a later `eval` reaches the Cesium API without hunting for it; before the first such
call it is unset, and plain CesiumJS found by its frames has no `viewer` there, only `scene` and `Cesium`.

An act step on a scene object needs a unique name or label, or an id that is no uuid: a uuid id Cesium
generates for an entity without one changes on every load, a uuid the app or its backend sets differs
between machines, and `act save` refuses a script holding one.

`"engine": "app-hook"` serves any engine (MapLibre, three.js, a 2D canvas): agent-view reads no engine,
it calls the Scene Hook the app sets. With no hook on the page, `scene` prints `No scene: window.__AGENT_VIEW_SCENE__
is not on the page, or its nodes() returned no SceneNode[]`, and a scene step waits for it like a loading
scene. The app implements, in its own types:

```ts
type SceneNode = {
  type: string; name: string
  x?: number; y?: number            // page CSS px of the click point; omit when off screen
  visible: boolean
  bounds?: { x: number; y: number; width: number; height: number } // page CSS px; only `audit --scene` reads it
  id?: string                       // names this node for a `parent` below
  parent?: string                   // the `id` of the parent in a flat list; nesting in `children` already gives one
  children?: SceneNode[]
  extras?: Record<string, string>   // printed inline, e.g. { id }
  verboseExtras?: Record<string, string> // printed with --verbose
}
type SceneMiss = { error: string; reason: 'missing' | 'covered' | 'fatal' }
type SceneGoto = ({ lon: number; lat: number } | { scene: string }) & { height?: number }

window.__AGENT_VIEW_SCENE__ = {
  nodes(): SceneNode[] | Promise<SceneNode[]>,
  // the object whose id, else name or label, is query: its page point if a click there reaches it,
  // missing when none or several answer (name the ids), covered when it is hidden or under HTML
  locate(query: string): { x: number; y: number } | SceneMiss | Promise<…>,
  // camera straight down over target, no animation; height absent keeps the current one
  goto(target: SceneGoto): { lonLat: [number, number, number] } | SceneMiss | Promise<…>,
}
```

`agent-view audit --scene` audits the same nodes (see Layout audit); it needs `bounds` and ignores the rest of the page. `bounds` is the node's box in the page's CSS px, as `getBoundingClientRect` reports it; a node without it is skipped.

`scene` prints the nodes under one `Scene` root, in the order `nodes()` returns them; keep it stable, or
`--diff` reports moves. A hook that throws ends the step with `__AGENT_VIEW_SCENE__.<method> threw: …`.
