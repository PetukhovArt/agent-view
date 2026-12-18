---
name: verify
description: "Verifies a running Chromium, Electron or Tauri app over CDP with agent-view. Use when checking UI changes, reproducing bugs, recording or replaying a flow, comparing designs, or diagnosing runtime state, console errors, requests, code coverage and memory leaks."
---

# Verify a running app

Run checks in the current session. Delegate only a missing recording to `act-decider` when available.
If a caller distributes scenarios, assign one scenario per agent.

## 1. Define the checks

- **Plan supplied** → follow [scenario mode](references/scenario-mode.md) in plan order.
- **Design references supplied** → compare every pair using [design conformance](references/design-conformance.md).
- **Otherwise** → name the expected observable outcome for each requested behavior.
  After a UI change, cover every changed file that renders or drives UI with at least one check.

## 2. Connect

Run the installed `agent-view` binary from the target project (`pnpm exec agent-view` for a local dependency).
The project needs `agent-view.config.json` (`agent-view init`) and a CDP-enabled app.
Give the app its own port, e.g. `--remote-debugging-port=9876` for Electron.

Run `agent-view discover`. If the app is down, use `agent-view launch` and discover again.
Identify the intended window by title and URL. With multiple windows, pass `--window <id>` on the first
targeted command and when switching windows. Confirm the starting state with `agent-view dom`.

## 3. Reach the starting screen

For a known destination, use the [act protocol](references/act.md). Keep the action under test separate
from setup so you can start capture before it runs.

1. Run `agent-view act list`, then `agent-view act list <section>` for the destination screen.
   Check prerequisite steps, required fixtures and parameters. Replay does not run fixtures.
2. Run `agent-view act replay <name>` for a matching path. On DONE verify the starting state.
   On STALE record the broken step again under its existing name. On FAIL keep the unmet expectation
   and collect the reported evidence. For a configuration error, correct the missing prerequisite first.
3. For a missing path, give `act-decider` (Claude Code: `agent-view:act-decider`) the goal, observable
   done condition, working directory, relevant environment, parameters and prerequisite name.
   Use one step per reusable action. Group repeatable sequences with `act save-use-case`.
4. **No delegation available** → record directly. For example, run
   `agent-view act start --until-testid settings-root --save settings-open --in settings --note "Open settings and show the settings page"`.
   Choose one action from the latest table, e.g. `agent-view act click 3`. Repeat from each new table.
   On BLOCKED, try a different available action. Stop if the same step blocks twice or the budget runs out.
5. For either recording route, require DONE and confirm the saved name in `agent-view act list <section>`.
   Report an unsaved recording separately from reaching the screen.

## 4. Act and observe

Read the matching reference section for flags, output and failures. Commands below omit `agent-view`.

| Evidence needed | Reference and command |
|---|---|
| Visible text, role, count or change | [DOM](references/commands.md#dom-inspection) · `dom --filter`, `--count`, `--diff` |
| Pointer, keyboard or form input | [Interaction](references/commands.md#interaction) · `click`, `hover`, `drag`, `key`, `fill` |
| Modal or file picker | [Dialogs](references/commands.md#modals--file-pickers-dialog-upload) · `dialog`, `upload` |
| Page or worker state | [Runtime](references/diagnostics.md) · `targets`, `eval`, `watch` |
| Errors or requests | [Capture](references/diagnostics.md#console-console) · `console`, `network`, `logs` |
| Handler location or executed code | [Reachability](references/diagnostics.md#reachability-coverage-listeners) · `listeners`, `coverage` |
| Retained objects | [Leak investigation](references/memory-leaks.md) and [heap flags](references/diagnostics.md#memory-heap) |
| Viewport, layout or pixels | [Visual checks](references/visual.md) · `emulate`, `audit`, `screenshot` |
| Canvas or WebGL objects | [Scene](references/visual.md#scene) · `scene --diff`, `snap` with `webgl` configured |

1. **Capture first.** For actions that can fail silently run `console --clear` before the action
   (console attaches lazily), then `console --level error,warn` after the result.
   Network capture starts at launch. Clear with `network --clear` only to isolate a later action.
   For coverage, use `coverage --clear` before the action and `coverage --file <pattern>` after.
   Limit reachability claims to the path exercised. For runs spanning reloads use `logs start` then `logs tail`.
2. **Perform one user action.** Prefer a visible test ID, then accessible role and name, unique text,
   then CSS. Refresh refs after navigation or reload. Use read-only expressions for observations
   when `allowEval` is enabled. To check a global, report the literal result of `eval "typeof window.X"`.
3. **Wait for the expected signal.** Use `wait --testid <id>` or `wait --filter "<text>"`,
   `watch "<expr>" --until "<condition>"`, `console --follow --until "<pattern>"` or
   `network --follow --until "<url>"`. Otherwise bound the number of `dom --filter X --count`
   attempts in advance and report the count. Use conditions instead of fixed delays.
4. **Check the outcome.** Inspect output and exit status before dependent commands. Use `&&`
   in POSIX shells or PowerShell 7, and `if ($?) { … }` in Windows PowerShell.
   A successful input command proves only that the input ran. Check the resulting state against
   the original expectation. For pixels, inspect a crop or a scaled screenshot last.

## Recovery

- Missing element after reload → `wait --filter "<text>" --timeout 5`. A timed-out expectation fails.
- Unresponsive after input → check `dialog` for a blocking modal.
- CDP disconnect → rediscover the target. For `PORT_CONFLICT` report the owning PID and process.
  Leave unrelated processes running.
- `CDP_TIMEOUT` → recheck state before retrying once. Restart only a test app you control if needed.
  For other transient errors allow at most two retries. Check for side effects before repeating input.

## Report

Give one line per check with one verdict and the evidence command plus its result.

```text
login error | fail — dom --filter "Wrong password" --count → 0, expected 1
```

Use `pass` for observed agreement, `fail` for a mismatch, `requires_visual_review` for a pending
image judgment and `skipped` for a check that could not run. Include the reason for each skip.
Finish with counts for all four verdicts. Keep design ratings with their corresponding checks.

## Model selection

When selectable, use Balanced with medium effort for recording and a vision-capable Balanced model
with high effort for image comparison. Pass model and effort on a fresh spawn where supported.
For optional lookup run `node "<skill>/catalog/select.mjs" <host> balanced medium` or use
`balanced high --vision` for images. Use this file's directory for `<skill>` and `agy`, `claude`
or `codex` for `<host>`. If lookup fails, continue CLI checks in the current session.
Report unavailable capabilities. Never select Max automatically.
