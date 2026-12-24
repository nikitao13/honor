# Proposal: warn in `honor` when the installed tool differs from the verified one

Not built. This describes what it would take and where it can go wrong.

## Problem

`honor` is verified against one version of each tool (`spec.verified.version`, shown in the README). It never
looks at which version the user runs, so after an update its answer may be wrong with nothing to say so.
The scheduled `tool-drift` workflow finds out when a release changes the result; this proposal would carry
that knowledge to the person running `honor`.

## Behaviour

- The check asks each tool in the run for its version, once, with `<program> --version` and a short timeout.
- If it differs from `verified.version`, print one line per tool on stderr and add an info diagnostic:
  `Claude Code 2.1.360 is installed; honor was verified against 2.1.357. Results may differ. Run honor with --no-version-check to hide this.`
- If the tool is not installed or does not answer, say nothing. Most CI runners have none of the tools.
- A mismatch never changes the exit code, even with `--strict`. A new rule id (for example `HN902`) keeps it
  filterable in `.honorrc.json`.
- `honor --list` and `honor --find` show the installed version beside the verified one.

## The conflict with "offline and read-only"

Running a program is neither. Three ways to keep the promise, from safest:

1. **Opt-in**: `--detect-versions` (or `"detectVersions": true` in `.honorrc.json`). Default stays offline and
   spawns nothing. Recommended first step.
2. **Read a manifest, spawn nothing**: for npm installs read `package.json` next to the binary found on
   `PATH`. This is read-only, but fails for native binaries, Homebrew and desktop apps, which README already
   says carry their own copy.
3. **Spawn by default**: `--version` can start an auto-updater or phone home on some tools. Not recommended.

## Which versions count as different

- Compare exact strings first; offer a `verifiedRange` per spec only once the drift workflow has shown that a
  range is safe. Until then a patch release that changes nothing would warn for no reason.
- Better: let the drift workflow write the versions it has seen unchanged (for example `confirmed: ['2.1.358']`
  next to `verified`), so the warning fires only for versions nobody has tested.
- Parse output per tool: Claude Code `2.1.358 (Claude Code)`, Codex `codex-cli 0.180.0`, OpenCode `v2.6.7`,
  Pi has no program, only a release folder (see `conformance/pi.ts`). The conformance runners already do
  this parsing and can be reused.

## Open questions

- Is spawning ever acceptable in CI, where the output is read by many people? Only option 1 avoids the question.
- Should a newer version warn more loudly than an older one? Only newer ones are the ones honor cannot know.
- Desktop apps (README): the terminal program and the app can differ; detection would report the former.
