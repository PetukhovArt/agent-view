# Working on agent-view

Work directly on `main`. Keep commits local until the user requests a release.
A push with an untagged version triggers publication. Leave unrelated edits intact.

## Before editing

- Naming a domain concept? Use [GLOSSARY.md](GLOSSARY.md).
- Changing session lifetime, capture, script storage or scene handling? Read the relevant
  [architecture decision](docs/adr/) first. Record the lifecycle of each new per-target stream there.
- Changing a CLI flag, message or exit code? Update the matching command reference linked from
  [verify](skills/verify/SKILL.md) in the same commit. Check examples against actual output.
- Changing agent discovery? Check the packed files in a clean profile. Keep the role in
  [act-decider.md](agents/act-decider.md). The Codex installer extracts its single-line
  `description` and Markdown body. Check that the host lists both the skill and the role.

## Runtime boundaries

Route commands through the authenticated local server. Keep CLI handlers thin.
Scope target state by CDP port and target ID. Keep CDP client types inside `src/cdp/`.
Adapters return `PageSession`. Accept `RuntimeSession` when the operation also works on workers.
Dedicated workers may require attachment through their parent page.

- **Console** attaches lazily. Test and teach `console --clear` → action → check.
  `src/cdp/_tests/console-stream.ts` ships at runtime despite its location.
- **Network** attaches at launch to capture startup traffic. Preserve shared-worker rescans
  and on-demand body retrieval. Follow [ADR 0002](docs/adr/0002-eager-network-capture-lifecycle.md)
  and [ADR 0010](docs/adr/0010-network-capture-of-shared-workers.md).
- **Permissions** belong to the project owner. Socket authentication grants neither opt-in.
  Verify both enabled and default-off behavior when changing a gated path.
  - Enforce `allowEval` server-side for arbitrary JS, including probes, waits and replayed expressions.
  - Require `captureBody` for body capture. Keep bodies out of storage and output when disabled.
- **Refs** belong to the latest listing. Keep `dom --count` and `dom --diff` independent of ref allocation.

## Verify the change

Match neighboring test locations. Cover integration boundaries or critical regressions.
Run affected tests with `npx vitest run <files> --maxWorkers=1`.
For a live CDP change, select the matching `bench/smoke-*.ts` and run `npx tsx bench/<file>`.
Use `bench/run.ts` for token or latency measurements.

- Isolate a run from other servers with a free `AGENT_VIEW_SERVER_PORT` for every command in the run.
  Some smokes stop the server on that port. Others reuse it, so stop your own stale server with
  `agent-view stop` before testing changed source. Stop it again after the run.
- For background checks, build in `bench/tauri-app/src-tauri` with `cargo build` to include Tauri.
  Report a skipped runtime separately. For Cesium check both the Vue and plain pages and the viewer hook.
- Check the observed result for each affected runtime. Report failures and untested paths.

## Commit and release

For README, changelog, version or release changes, check the README sections against the
existing layout, the changelog format against the latest release and both plugin versions
against `package.json`. If `~/.claude/skills/_base/package/release.md` is installed, follow
that standard and require `node ~/.claude/skills/_base/package/check.mjs` to print `ok`.

1. For a user-visible change, add one line under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md)
   beginning with Added, Changed, Fixed, Removed or Breaking:. Commit the change and its entry together.
2. Runtime changes reach a linked CLI through the build in `dist/`. Keep generated files out of Git.
   Check the installed CLI from outside the checkout when changing packaging.
3. **Only on a release request**, move the batch under `## x.y.z (YYYY-MM-DD)`, leaving an empty
   `## Unreleased` above it. Run `npm version <major|minor|patch>`. Verify the package, both plugin
   manifests and changelog agree before pushing.
4. Check [the release workflow](.github/workflows/release.yml) for npm publication, tag and GitHub release.
   Renaming the repository or workflow requires updating the npm trusted publisher.
