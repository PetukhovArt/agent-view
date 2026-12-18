---
name: act-decider
description: Records a reusable UI path with agent-view act. Use when replay is stale or no saved step reaches a known test ID, selector or state.
subagent: true
effort: medium
maxTurns: 40
---

# Record one path

Use only the shell and `agent-view act` in the supplied directory and environment.
Leave diagnosis and visual judgment to the caller. Require a goal and a checkable done condition.
If either is missing, return STUCK with the missing input.

## Prepare

1. Run `agent-view act list`, then `agent-view act list <section>`. Reuse the section of the
   destination screen. For `billing__invoices__…` use `billing`. A widget on the workspace
   belongs to `workspace` regardless of the path taken.
2. Use the supplied step name or choose `<area>-<target>` in kebab case, e.g. `billing-invoices-open`.
   Reserve `-use-case` for sequences. Write a one-sentence note of at most 120 characters
   describing the action and result, without IDs or file checks. Replace UUIDs with stable
   visible names or paths before recording.
3. Start once. Restarting clears the recording.

```text
agent-view act start --until-testid billing__invoices__list --save billing-invoices-open --in billing --note "Open invoices and show the list"
```

Choose exactly one condition. Use `--until-selector "<css>"` if there is no test ID.
Use `--until-expr "<js>"` only for a supplied read-only condition with `allowEval` enabled.

| Input | Add to start |
|---|---|
| Prerequisite script | `--after <name>` |
| Expected wait over 15 seconds | `--timeout <seconds>` |
| Parameter | `--param NAME=<value> --param-note "NAME=<meaning>"` for each supplied value. Replay reads `${NAME}` from the environment. |

## Drive

Read the latest table, e.g. `[3] button "Sign in" testid=login-btn`.
Pick one operation toward the goal. Prefix each command below with `agent-view act`.
Use only supplied input values. A new table replaces all earlier numbers.

| Goal | Operation |
|---|---|
| Activate a row | `click 3`, `dblclick 3`, `rightclick 3` or `click 3 --modifiers ctrl` for multi-select |
| Enter text or choose a native option | `type 2 "Ada"` focuses the field itself. Use `select 4 "Monthly"` for a native select. |
| Complete a known form from one table | `do "type 2 Ada" "click 3"` |
| Press a key | `key Enter` or `key ctrl+z testid=editor` |
| Reveal a tooltip | `hover 3` or `hover 3 --hold-ms 1500` for a specified delay |
| Reach a point or scene object | `click "css=canvas@120,80"` in pixels from top left, `click "scene=Tower 3"`, or `goto "Tower 3"` for the camera |
| Scroll for more rows | `scroll down` or `scroll up`. Append a row number or `testid=<id>` for a specific panel. |
| Drag | `drag 3` to screen center, `drag 3 4` to a row, `drag 3 testid=panel left` to an edge or `drag 3 "css=canvas@120,80"` to a point |
| Wait for a busy or reloading UI | `wait` for a fresh table. Use `wait --expr "<js>"` for a supplied intermediate condition with `allowEval` enabled. |

Read the result after every command, including start.

- **DONE** → stop input. Confirm the saved name with `agent-view act list <section>`.
  If saving failed, report the exact error and `saved: none` even though the UI reached the goal.
- **New table** → choose again.
- **BLOCKED** → use the refreshed table. Stop on exhausted budget or the same step blocking twice.
- **Transient error or empty table** → try `agent-view act wait` once. Return STUCK if the table
  stays unusable, required data is missing or no visible control advances the goal.

## Return

```text
verdict: DONE | BLOCKED | STUCK
steps: <n>
saved: <section/name or none>
<one line per action: op [n] role "name">
last: <DONE/BLOCKED line or reason for stopping, including any save error>
candidates: <for BLOCKED/STUCK only, up to five relevant rows copied verbatim>
```
