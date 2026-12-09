# Claude Code Instructions

agent-view is a CLI that gives AI agents DevTools-level access to any Chromium-based desktop app over Chrome DevTools
Protocol (CDP).

## Commands

```bash
pnpm test     # vitest run
pnpm build    # tsc — also the typecheck; `prepublishOnly` runs it
```

The published binary is `dist/cli/index.js` (`bin: agent-view`).

<important if="you are running or changing the bench harness">

Bench harness lives in `bench/` with its own Electron app under `bench/app/`, and a Cesium map under
`bench/cesium-app/` (`npm start` = vue-cesium page, `npm start -- --page=plain` = plain CesiumJS; vite 5199, CDP 19223),
and a Tauri app under `bench/tauri-app/` serving the same `bench/app/index.html`. Nine entry points:

```bash
cargo build                       # in bench/tauri-app/src-tauri: the Tauri app smoke-background drives (skipped when not built)
npx tsx bench/smoke-devtools.ts   # end-to-end CDP / console / SharedWorker smoke
npx tsx bench/smoke-network.ts    # network capture: XHR/fetch, a 404, WebSocket frames
npx tsx bench/smoke-dialogs.ts    # modals: JS dialog auto-answer, upload, file-chooser arm
npx tsx bench/smoke-keys.ts       # key presses: typing, chords, hotkeys scoped by focus / pointer, act key + replay (reuses a running bench app)
npx tsx bench/smoke-reach.ts      # coverage delta + listeners over real CDP
npx tsx bench/smoke-heap.ts       # heap snapshot diff + retainers against a planted detached-DOM leak
npx tsx bench/smoke-cesium.ts     # Cesium scene, click --scene, scene --goto, act scene=/goto on both map pages, plus the `?hook` viewer hook
npx tsx bench/smoke-background.ts # Electron and Tauri window covered / minimised / hidden: eval, click, dom, screenshot
npx tsx bench/run.ts              # token / latency benchmark across scenarios
```

A leftover server keeps serving the code it was started with and produces failures the current source does not have.
`smoke-dialogs`, `smoke-keys`, `smoke-reach`, `smoke-heap`, `smoke-cesium` and `smoke-background` stop whatever server holds the port first; `smoke-devtools`,
`smoke-network` and `run.ts` reuse it, so stop it yourself (`agent-view stop`) before running them after a source
change. With a live server on 47922, prefix `AGENT_VIEW_SERVER_PORT=<free port>`.

</important>

## Architecture

The whole runtime is one process model:

```
CLI command  →  TCP (127.0.0.1:47922, token-auth)  →  Lazy server  →  CDP  →  Target app
```

The lazy server self-spawns on first call and shuts down after 5 min idle. CLI commands never talk to CDP directly —
they always go through the server so the CDP WebSocket and AX tree cache are reused across calls.

### Layers (read in this order to grok the codebase)

1. **`src/cdp/types.ts`** — two session kinds:
    - `RuntimeSession` — `Runtime` + `Console` + `Log` only. Created by `connectToRuntime` for `shared_worker` /
      `service_worker` targets, and by `connectToWorker` for a dedicated `worker`, attached through its page's session
      because `/json/list` may leave it out.
    - `PageSession extends RuntimeSession` — adds `Page` / `DOM` / `Accessibility` / `Input`. Created by
      `connectToPage`. Used for `page` / `iframe` targets. The interface inheritance is load-bearing — anything
      accepting `RuntimeSession` works for pages too; the type system enforces that screenshot/DOM ops cannot be
      requested on a worker.

2. **`src/cdp/transport.ts`** — the CDP boundary. The factories above; `listSupportedTargets` enumerates and filters to
   known `TargetType`s. Console subscription is registered **before** `Runtime.enable` / `Log.enable` so buffered
   messages aren't dropped. CDP host map (`127.0.0.1` vs `::1`) is per-target — Tauri/WebView2 sometimes only listen on
   IPv6.

3. **`src/server/server.ts`** — single TCP server. Owns:
    - **Session cache** — keyed `port:targetId`, so state is scoped to the CDP port, not global. `getPageSession` /
      `getRuntimeSession` reuse or create.
    - **`ConsoleStream`** (`src/cdp/_tests/console-stream.ts`) — multi-target ring buffer. `console` is **lazy-attach**:
      first call attaches matching targets (filtered by `consoleTargets` config). Anything emitted before the first call
      is lost.
    - **`NetworkStream`** (`src/cdp/network-stream.ts`) — the deliberate opposite: **eager**, attached in
      `handleLaunch`, not on the first `network` call, so page-load traffic isn't missed.
      See [ADR 0002](./docs/adr/0002-eager-network-capture-lifecycle.md). Shared workers too, kept current by a
      rescan, their response bodies fetched on `--req` only: [ADR 0010](./docs/adr/0010-network-capture-of-shared-workers.md).
    - **`AxTreeCache`** — short-TTL cache, invalidated on `Page.frameNavigated` and after `click`/`fill`.
    - **`WatchSession`** (`server/watch-session.ts`) — `watch <expr>` polls a JS expression and emits RFC-6902
      JSON-patch diffs; pairs with `inspectors/watch/`.
    - **`RefStore`** (`server/ref-store.ts`) — allocates the `[ref=N]` handles printed by `dom`/`scene`. `dom --count`
      and `dom --diff` deliberately bypass it (no mutation / ref-normalised compare).
    - **Heap snapshots** — named, insertion-ordered, parsed on `heap take` and held as typed arrays until `heap clear`
      or idle shutdown. The raw `.heapsnapshot` JSON never leaves the server.
    - **Token auth** at `~/.agent-view/token`, idle shutdown, 1 MB request cap. `AGENT_VIEW_SERVER_PORT` moves the
      server off 47922 with its own `token-<port>` (`server/port.ts`), so a dev build runs beside the installed one.
    - **`ActSession`** (`server/act-session.ts`) — per-port state of the `act` step protocol; saved runs replay in
      `server/act-replay.ts`. See [ADR 0003](./docs/adr/0003-act-step-protocol-and-replay.md); where scripts are
      stored: [ADR 0004](./docs/adr/0004-act-scripts-live-in-the-main-checkout.md); sections, use cases and the
      store-only commands (`server/act-store.ts`): [ADR 0005](./docs/adr/0005-script-store-sections-and-use-cases.md);
      steps on scene objects (`scene=`, `goto`): [ADR 0007](./docs/adr/0007-act-steps-on-scene-objects.md).

4. **`src/cli/`** — thin shells. `cli/index.ts` registers commander commands; `cli/commands/*.ts` opens a TCP socket to
   the server and writes a `ServerRequest` JSON line. No business logic here.

5. **`src/adapters/`** — per-runtime config (`electron`, `tauri`, `browser`). Each returns a `PageSession` via
   `listSupportedTargets` + `connectToPage`. Add new runtimes by registering in `adapters/registry.ts`.

6. **`src/inspectors/`** — mostly pure formatters (DOM tree → compact text, scene graph extractors). `scene/` is
   engine-pluggable through a scene adapter per engine (`scene/adapters/`: PixiJS, CesiumJS, and `app-hook`, which calls the app's Scene Hook instead of reading an engine,
   [ADR 0009](./docs/adr/0009-any-engine-through-the-app-scene-hook.md)); an adapter that can
   locate scene objects (CesiumJS) also drives the page: `click --scene`, `scene --goto` and the act `scene=` / `goto`
   steps run its page scripts. `heap/` also parses: it turns
   the `.heapsnapshot` JSON into the typed-array graph the server keeps, then formats views of it. `format.ts` holds
   the helpers every inspector prints with (`capLines`, `formatBytes`).

<important if="you are changing what a command may execute, capture, or store">

### Security gates

Two flags in `agent-view.config.json` are **project-owner opt-ins**, both off by default. The token already
authenticates the local socket; these gate what the socket is allowed to do. Don't bypass either.

- **`allowEval`** — gates every path that runs arbitrary JS: `eval`, `watch`, `logs --probe` and the `act`
  expressions (`--until-expr`, `wait --expr`, and `act replay` of a script holding one).
  Enforced in `src/server/server.ts` (`handleEval`; `handleAct` passes it to the act run as `isEvalAllowed`).
- **`captureBody`** — response bodies are fetched eagerly at `loadingFinished` and kept in the ring only when this is
  `true`. Off, only metadata and headers are stored, so secret-bearing bodies stay out of agent context.

</important>

<important if="you are adding, moving, or renaming a test file">

### Test layout

Two layouts coexist: `src/cdp/`, `src/adapters/` and most of `src/inspectors/` put tests in `_tests/` (or `_tests_/`)
sibling directories; `src/server/` and `src/config/` colocate them next to the source. Match the directory you are in.
`tsconfig.json` excludes `**/*.test.ts` from the build.

`src/cdp/_tests/console-stream.ts` is source, not a test — the server imports it from there.

</important>

## Conventions enforced in this repo

- **All work is committed straight to `main`**: no feature branches and no per-task worktrees.

- **Console is lazy-attach**: `console` has no back-buffer, so any doc or skill describing it must teach
  `clear → act → check` (see `skills/verify/SKILL.md`). This is a console rule, not a house rule for every stream —
  network attaches eagerly on purpose ([ADR 0002](./docs/adr/0002-eager-network-capture-lifecycle.md)). A new per-target
  stream picks its lifecycle from where its value sits, and records the choice as an ADR.
- **Adapters return `PageSession`**, not raw CDP clients. Don't leak `chrome-remote-interface` types past `src/cdp/`.
- **`dist/`** is gitignored but published — never commit the output.

## Reference docs in repo

- [`GLOSSARY.md`](./GLOSSARY.md) — domain glossary (Target / Session / Console Stream / `allowEval`). Single source of
  truth for naming.
- [`docs/adr/`](./docs/adr/) — accepted architecture decisions. Read before reversing a lifecycle or capture choice.
- `skills/verify/SKILL.md` — how an agent should *use* agent-view (DOM-first workflow, tool-selection table, execution
  discipline). Per-command flags and output contracts live one level down in
  `skills/verify/references/commands.md` — **that** is the file to edit when you change CLI surface or output text, and
  agent UX depends on the exact strings in it.
- `CHANGELOG.md` — canonical for release notes. Every shipped feature lands here.

## Releasing

A feature or fix lands locally: commit it to `main`, add its line under `## Unreleased` in `CHANGELOG.md` (one line per change, starting `Added`, `Changed`, `Fixed`, `Removed` or `Breaking:`), run
`pnpm build`. The global `agent-view` is npm-linked to this checkout, so the build is what puts the change in use.
Leave `main` unpushed: a push to `main` carrying an untagged version publishes it.

A release batches several such changes and starts only when the user asks for one: rename `## Unreleased` to `## x.y.z (<date>)` and add an empty `## Unreleased` above it, run
`npm version <major|minor|patch>` (the `version` hook syncs `.claude-plugin/plugin.json`), then push.
`.github/workflows/release.yml` publishes to npm through trusted publishing (OIDC: no token secret; the trusted publisher on npmjs.com names `PetukhovArt/agent-view` and `release.yml`, so renaming the workflow file breaks publish), creates the tag and writes the GitHub release with that
CHANGELOG section as its body. A missing CHANGELOG section fails the run before `npm publish`.
