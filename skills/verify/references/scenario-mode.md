# Verify a scenario

1. Read the expected outcomes and invariants before acting. Run invariants first.
   Mark each violated invariant as `fail` and flag subsequent results as trust-impaired
   until it holds again. List invariant failures separately in the report.
2. Resolve each symbolic `$var` against the current UI with `agent-view dom --filter "<text>" --depth 3`.
   Confirm at least one expected ID exists before filtering a scene by ID. If identifiers changed,
   resolve by role, report the stale lookup and preserve the original expectation.
3. Execute steps in order. Check each outcome against the UI. For a count or hierarchy mismatch,
   compare bounding boxes and ancestors before attributing extra matches to another panel.
   When reading model data, check field presence and use `Number.isFinite` before arithmetic.
   Missing or invalid operands leave a comparison unverified.
4. After two consecutive failures, pause to distinguish stale locators from a broken invariant.
   Resume with corrected locators when the intended controls are identifiable. Mark dependent
   steps that cannot run as skipped with a reason.
5. For persisted changes, record the structural signature, reload through the app's normal
   command or shortcut, wait for the screen to return and compare the same signature.
   Report drift as a failure. If reload is unavailable, report the persistence check as skipped.
6. Capture screenshots on failure and at the end of an end-to-end run. Account for every planned
   check, including those blocked by earlier failures.
