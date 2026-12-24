# honor

Shows which agent instructions each coding tool really loads, and fails CI when some are silently lost.

`AGENTS.md` and `CLAUDE.md` look simple, but every tool finds, orders, cuts and skips them differently, usually without a message. `honor` works out what happens for Claude Code, Codex, Grok Build (the app, formerly Cursor, and the terminal program), OpenCode and Pi. The Grok Build app is the exception: it was read from documentation and never run, so `honor` can only warn about it.

```
$ honor
acme-api   4 tools   scope: repo

✖ 2 errors  ▲ 1 warning  · 5 info

✖ HN101 truncated      codex   services/billing/AGENTS.md:100
  1,332 B lost when started in services/billing (32,768 B cap, 28,900 B used by AGENTS.md)
  → trim AGENTS.md by 1,332 B, or raise project_doc_max_bytes
✖ HN201 broken-import  claude  CLAUDE.md:14
  @docs/missing.md does not exist, and it is skipped silently
  → create the file or remove the import
...
```

When nothing is wrong, it says so and shows what each tool loads:

```
$ honor --scope all
✔ No problems, but the tools load different files.

                        Claude  Codex  Grok app  Grok CLI  OpenCode  Pi
  AGENTS.md               ●       ●       ●         ●         ●      ●
  ~/.claude/CLAUDE.md     ●       -       -         ●         ●      -
  ~/.codex/AGENTS.md      -       ●       -         -         -      -

  Tokens, about            113    415        98       113       113  98

  ● loads   - does not load
...
```

It is offline and read-only: no model, no network, no writes. The same files always give the same output. It needs Node 22 or later and has no runtime dependencies.

It is not on npm yet. Until the first release, run it from source:

```
git clone https://github.com/nikitao13/honor.git
cd honor
npm ci && npm run build
node dist/honor.mjs --root <your repo>
```

Once it is released, `npx honor-ctx@0.1` runs it without installing. It is a command-line tool only: the package has no `main` or `exports`, so there is nothing to `import`.

## Usage

| Command | What it does |
|---|---|
| `honor` | Looks for lost instructions, from the repo root and from every folder that has instruction files, and shows which files each tool loads |
| `honor --list [target]` | Lists what each tool loads, and why the rest is left out |
| `honor --diff claude,codex` | Compares which files two tools load |
| `honor --find "some text" [target]` | Finds a rule and shows which tools get it |
| `honor --budget` | Shows how much each tool always loads |

`target` is a file being worked on, for rules that depend on it. `--cwd <dir>` is the folder the agent is started in; it matters because Codex and Pi never load files below it. `honor --help` lists every option.

## CI

This works once the package is on npm:

```yaml
name: agent instructions
on: [push, pull_request]
permissions:
  contents: read
jobs:
  honor:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: npx --yes honor-ctx@0.1
```

Pin the version, because tools change how they load files and `honor` follows them. The check ignores home files, `*.local.*` files and folders that a `.gitignore` in the repo leaves out, so it gives the same answer on every machine. `--scope all` includes them, and `--cwd` checks one ignored folder.

| Exit code | Meaning |
|---|---|
| 0 | Clean, or only info and warnings |
| 1 | An error, or any loss with `--fail-on-dropped` |
| 2 | Warnings but no errors, with `--strict` |
| 3 | `--find` found no match |
| 64 | Bad flags or arguments |
| 66 | A path does not exist, or `.honorrc.json` cannot be used |
| 70 | A bug in `honor` |

## Rules

Files that are skipped by design, such as an `AGENTS.md` replaced by `AGENTS.override.md`, never fail the check. A finding that rests on something not verified against the real tool is at most a warning.

| Id | Severity | Fires when |
|---|---|---|
| HN101 truncated | error | A size limit cuts a file |
| HN102 over-budget | error | A size limit loses a whole file |
| HN103 near-cap | warning | Files use more than 85% of a shared limit |
| HN104 may-be-cut | warning | A file that loads on demand may be too long for some models |
| HN201 broken-import | error, info | An imported file does not exist; info if `@name` may be a package, an alias or a handle |
| HN202 import-too-deep | error | An import is past the depth limit |
| HN203 import-cycle | info | Files import each other |
| HN204 import-needs-approval | info, warning | An import waits for approval; a warning if it surely leaves the repo |
| HN205 import-not-expanded | info | `@file` in a file read by a tool without imports |
| HN301 dead-glob | warning | A pattern in a rule or in config matches no files, or a file listed in config does not exist |
| HN302 bad-frontmatter | warning | Frontmatter cannot be parsed |
| HN303 unknown-key | warning | A key from another tool, such as `globs`, does not limit the rule |
| HN304 bad-glob | warning | A pattern can never match, such as `./src/**` |
| HN305 rule-never-applies | warning, info | A Cursor rule loads only when someone mentions it; info if the model decides from its description |
| HN306 globs-ignored | info | A Cursor rule has `globs`, but `alwaysApply: true` overrides them |
| HN307 scoping-ignored | warning | A rule in `.grok/rules` has a key such as `globs`, which Grok Build CLI removes without using |
| HN401 blank-shadow | error | A blank file hides a real one |
| HN402 separate-files | info, warning | `CLAUDE.md` and `AGENTS.md` differ; a warning if they look like copies |
| HN403 broken-symlink | error | An instruction file links to nothing |
| HN404 local-shadow | warning | Your own files change what the repo loads (only with `--scope all`) |
| HN405 unreadable-file | error | An instruction file cannot be read |
| HN501 large-file | info | A file that always loads is over 16,000 bytes |
| HN502 launch-path-only | info | A file loads only when the tool is started there |
| HN901 unreadable-config | warning | A tool's config is broken, so defaults were used |

## `.honorrc.json`

Optional, at the repo root, read only by the check:

```json
{
  "tools": ["claude", "codex"],
  "ignore": [
    { "rule": "HN301", "path": ".claude/rules/gen.md", "reason": "matches build output" }
  ]
}
```

`path` may be a pattern; without it the whole rule is ignored. `reason` is required. A mistake in this file stops the check with exit code 66 instead of being skipped.

## What it covers

| Tool | Checked against |
|---|---|
| Claude Code | 2.1.357 |
| Codex | 0.180.0 |
| Grok Build app, formerly Cursor (`--tool cursor`) | not run; read from documentation (see below) |
| Grok Build CLI (`--tool grok`) | 1.0.45, built from the public source |
| OpenCode | 2.6.7 |
| Pi | 1.11.0 |

Claude Code, Codex and OpenCode were compared with the real programs, and Pi with its shipped loader, on Windows. `honor` does not detect which version you have. A daily workflow, [tool-drift](.github/workflows/tool-drift.yml), runs the same comparison on the newest release of each tool and fails when a result changes. Some sources cannot be seen from disk, such as settings pushed by an organisation; `honor --list` lists them for each tool.

Cursor was renamed Grok Build on 2026-11-30, and the name now covers two programs that read instruction files differently. `--tool cursor` is the app. It was not run: `honor` follows its rules page on docs.grok.com, where cursor.com/docs/rules redirects. Facts the page states are marked `docs`, the rest `assumed` (see [ASSUMPTIONS.md](ASSUMPTIONS.md)), so `honor` reports app findings as warnings at most. `npm run conformance:cursor` skips every fixture until someone can capture what the app really loads.

`--tool grok` is the open-source terminal program (`grok`). It was compared with `grok inspect --json` from a build of the public source (xai-org/grok-build), in a scratch folder with an empty home folder, no sign-in and no network. It loads every instruction file it finds in each folder from the git root down, plus the `.md` files in `.grok/rules`, `.claude/rules` and `.cursor/rules` with their frontmatter removed, so a `globs:` line there does not scope the rule; `honor` warns about it (HN307) for rules in `.grok/rules`, and stays quiet about the two folders it reads from Claude Code and Cursor. Run `npm run conformance:grok` with `grok` on your PATH. The daily drift workflow does not cover it yet, because `grok` is not published to npm.

Sizes are exact. Token counts are bytes ÷ 4, an estimate, and never affect the result.

### Desktop apps

Claude Desktop and the ChatGPT desktop app run the same programs, so the results apply to them too.

- **Worktrees:** run `honor` inside the worktree, or pass it as `--cwd`.
- **Cloud, SSH and WSL sessions:** run `honor` on that machine. It has other files and another home folder.
- **Config folder:** an app may not see `CLAUDE_CONFIG_DIR` or `CODEX_HOME` when only a terminal sets it. `honor` prints a note when either is in use.
- **Versions:** the app and the terminal program update separately and can differ.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), which also explains how to add a tool.

## Licence

[MIT](LICENSE). The package also contains `dist/THIRD_PARTY_LICENSES.txt`, with the licences of the libraries built into it.
