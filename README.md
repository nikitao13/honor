<div align="center">

# honor

**See which agent instructions your coding tools really load,<br>and fail CI when some are silently lost.**

[![ci](https://github.com/nikitao13/honor/actions/workflows/ci.yml/badge.svg)](https://github.com/nikitao13/honor/actions/workflows/ci.yml)
[![licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)
[![node 22+](https://img.shields.io/badge/node-22%2B-339933?logo=nodedotjs&logoColor=white)](package.json)

[Quick start](#quick-start) · [Commands](#commands) · [CI](#run-it-in-ci) · [Rules](#rules) · [Configuration](#configuration) · [Accuracy](#how-accurate-it-is)

<img src=".github/assets/terminal.svg" alt="honor reports that CLAUDE.md imports a file that does not exist and that Claude Code never loads packages/api/AGENTS.md, then shows a table of which tool loads which file" width="100%">

</div>

## Why

`AGENTS.md` and `CLAUDE.md` look simple, but every tool finds, orders, cuts and skips them in its own way, usually without telling you:

- **Codex** stops reading at 32 KB by default, so the rules in your deepest folder go first.
- **Claude Code** skips a nested `AGENTS.md` once the repo has a `CLAUDE.md`.
- **A broken `@import`** disappears without a message.

`honor` works out what each tool does with your files. It is **offline and read-only**: no model, no network, no writes (except the job summary in `--format github`), no dependencies. The same files always give the same answer.

**Covers** Claude Code, Codex, Grok Build (the app, formerly Cursor), OpenCode 2 and Pi.

## Quick start

`honor` is not on npm yet. Until the first release, build it from source with Node 22 or later:

```sh
git clone https://github.com/nikitao13/honor.git
cd honor
npm ci
npm run build
```

Then point it at a repo:

```sh
node dist/honor.mjs --root path/to/your/repo
```

## Commands

| Command | What it shows |
|---|---|
| `honor` | A menu of everything below, in a terminal. In CI, hooks and pipes it runs the check |
| `honor --check` | Lost instructions in every folder, and which files each tool loads |
| `honor --list [target]` | Everything each tool loads, and why the rest is left out |
| `honor --find "some text"` | Which tools get a certain rule |
| `honor --diff claude,codex` | How two tools differ |
| `honor --budget` | How much each tool always loads |
| `honor --explain HN201` | What a finding means and how to fix it |

In the menu, pick a command and press Enter. Check, List and Budget run at once; Compare, Find and Explain walk through what they need (Explain includes a searchable rule picker). Toggle **Personal files** to switch between `--scope all` and `--scope repo`, pick **Help** for all flags, or press Ctrl+C to cancel. Any flag skips the menu, so use `honor --check` in scripts.

<details>
<summary><b>Targets, start folders and personal files</b></summary>

<br>

- **`target`** is the file being worked on, for rules that depend on it. `--list` and `--find` take one.
- **`--cwd <dir>`** is the folder the agent is started in. It matters because Codex and Pi never load files below it.
- **`--scope all`** includes your personal files, such as `~/.claude/CLAUDE.md`. The check leaves them out by default; the menu includes them until you turn them off.

`honor --help` lists every option.

</details>

<details>
<summary><b>Layouts</b></summary>

<br>

`--layout` chooses how the check shows what each tool loads:

| Layout | What it shows |
|---|---|
| `table` | A row for each file and a column for each tool. This is the default; a narrow terminal gets `list` |
| `list` | Files under the tools that load them |
| `tools` | A row for each tool, with a bar for how much it loads |

To keep your choice, put `{ "layout": "tools" }` in `.honorrc.json` in your home folder. The flag wins over your file, and your file over the repo's.

When the tools do not differ, every layout shows one list of files. `+3 copies` after a name means that three other files have the same text.

</details>

## Run it in CI

The action works today, without npm:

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
      - uses: nikitao13/honor@main # better: the full id of a commit
```

It marks problems on the pull request and writes a job summary. Pin it to a commit, because tools change how they load files and `honor` follows them.

The check leaves out home files, `*.local.*` files and anything a `.gitignore` in the repo leaves out, so it gives the same answer on every machine.

<details>
<summary><b>Action inputs</b></summary>

<br>

| Input | Default | What it does |
|---|---|---|
| `strict` | `false` | Fails on warnings too |
| `fail-on-dropped` | `false` | Fails on any loss, even one reported as a warning |
| `tool` | all | Tools to check, separated by commas |
| `root` | `.` | Repo root, relative to the workspace |
| `cwd` | repo root | Folder the agent is started in |
| `scope` | `repo` | `repo` or `all` |
| `format` | `github` | `github`, `sarif`, `json` or `text` |
| `node-version` | `24` | Node.js version that runs `honor` |

The output `exit-code` holds the exit code.

</details>

<details>
<summary><b>Pre-commit hook</b></summary>

<br>

For [pre-commit](https://pre-commit.com). It builds `honor` from this repo and needs Node 22 or later.

```yaml
repos:
  - repo: https://github.com/nikitao13/honor
    rev: <tag or commit>
    hooks:
      - id: honor
```

</details>

<details>
<summary><b>With npx, once it is released</b></summary>

<br>

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 24
- run: npx --yes honor-ctx@0.1 --check
```

The package is a command-line tool only. It has no `main` or `exports`, so there is nothing to `import`.

</details>

<details>
<summary><b>Exit codes and output formats</b></summary>

<br>

| Code | Meaning |
|---|---|
| 0 | Clean, or only info and warnings |
| 1 | An error, or any loss with `--fail-on-dropped` |
| 2 | Warnings but no errors, with `--strict` |
| 3 | `--find` found no match |
| 64 | Bad flags or arguments |
| 66 | A path does not exist, or `.honorrc.json` cannot be used |
| 70 | A bug in `honor` |

`--format` takes `text`, `json`, `github` (workflow annotations) or `sarif` (SARIF 2.1.0, for code scanning).

</details>

## Rules

Errors fail the check, warnings fail it with `--strict`, and info never does. A finding that rests on something not verified against the real tool is at most a warning.

<details>
<summary><b>Size limits</b> · HN101 to HN104</summary>

<br>

| Rule | Severity | Fires when |
|---|---|---|
| HN101 truncated | error | A size limit cuts a file |
| HN102 over-budget | error | A size limit loses a whole file |
| HN103 near-cap | warning | Files use more than 85% of a shared limit |
| HN104 may-be-cut | warning | A file that loads on demand may be too long for some models |

</details>

<details>
<summary><b>Imports</b> · HN201 to HN205</summary>

<br>

| Rule | Severity | Fires when |
|---|---|---|
| HN201 broken-import | error, info | An imported file does not exist; info if `@name` may be a package, an alias or a handle, or is a code file named in a sentence |
| HN202 import-too-deep | error | An import is past the depth limit |
| HN203 import-cycle | info | Files import each other |
| HN204 import-needs-approval | info, warning | An import or a linked rule waits for approval, or a `.gitignore` leaves the file out; a warning if it surely leaves the repo |
| HN205 import-not-expanded | info, warning | `@file` in a file read by a tool without imports; a warning if the tool has imports but not for this type of document, such as `.mdx` |

</details>

<details>
<summary><b>Patterns and frontmatter</b> · HN301 to HN306</summary>

<br>

| Rule | Severity | Fires when |
|---|---|---|
| HN301 dead-glob | warning | A pattern in a rule or in config matches no files, or a file listed in config does not exist |
| HN302 bad-frontmatter | warning | Frontmatter cannot be parsed |
| HN303 unknown-key | warning | A key from another tool, such as `globs`, does not limit the rule |
| HN304 bad-glob | warning | A pattern can never match, such as `./src/**` |
| HN305 rule-never-applies | warning, info | A Cursor rule loads only when someone mentions it; info if the model decides from its description |
| HN306 globs-ignored | info | A Cursor rule has `globs`, but `alwaysApply: true` overrides them |

</details>

<details>
<summary><b>Files that clash or never load</b> · HN401 to HN406</summary>

<br>

| Rule | Severity | Fires when |
|---|---|---|
| HN401 blank-shadow | error | A blank file hides a real one |
| HN402 separate-files | info, warning | `CLAUDE.md` and `AGENTS.md` differ; a warning if they look like copies |
| HN403 broken-symlink | error | An instruction file links to nothing, or git checked the link out as a text file |
| HN404 local-shadow | warning | Your own files change what the repo loads (only with `--scope all`) |
| HN405 unreadable-file | error, warning | An instruction file cannot be read; a warning if it nests too deeply for `honor` to parse |
| HN406 never-loaded | warning | A tool never loads a file, such as `packages/api/AGENTS.md` in Claude Code when the root has a `CLAUDE.md`, or a rule with `paths` that links out of the repo |

Files that are skipped by design, such as an `AGENTS.md` replaced by `AGENTS.override.md`, never fail the check. HN406 is the exception: `--strict` and `--fail-on-dropped` count it.

</details>

<details>
<summary><b>Size, content and safety</b> · HN501 to HN603</summary>

<br>

| Rule | Severity | Fires when |
|---|---|---|
| HN501 large-file | info | A file that always loads is over 16,000 bytes |
| HN502 launch-path-only | info | A file loads only when the tool is started there |
| HN601 html-comment-mismatch | warning | A block HTML comment is in a file read by both Claude Code (strips it) and tools that keep it |
| HN602 remote-instruction-url | warning | Config lists a remote `http(s)://` instruction URL |
| HN603 invisible-unicode | warning | An instruction file contains hidden bidi or zero-width Unicode characters |

</details>

<details>
<summary><b>Config and versions</b> · HN901 and HN902</summary>

<br>

| Rule | Severity | Fires when |
|---|---|---|
| HN901 unreadable-config | warning | A tool's config is broken, so defaults were used, or holds a pattern that is too complex for `honor` |
| HN902 version-drift | info | An installed tool version differs from the verified version (with `--detect-versions`) |

</details>

## Configuration

Optional. Put a `.honorrc.json` in the repo root to choose tools or to silence a finding:

```json
{
  "tools": ["claude", "codex"],
  "ignore": [
    { "rule": "HN301", "path": ".claude/rules/gen.md", "reason": "matches build output" }
  ]
}
```

<details>
<summary><b>Details</b></summary>

<br>

- **`path`** may be a pattern, and folders such as `(shop)` and `[id]` match as they are written. Without it, the whole rule is ignored.
- **`reason`** is required.
- **`layout`** sets the default layout for the repo.
- **Mistakes** in this file stop the check with exit code 66 instead of being skipped.
- **The file in your home folder** can hold only a `layout`, so that a check finds the same on every machine.
- **[`honorrc.schema.json`](honorrc.schema.json)** describes the file for editors.

</details>

## How accurate it is

Every behaviour is written down with its evidence, and the same test repos run through `honor` and through the real tools:

| Tool | Version | Compared with |
|---|---|---|
| Claude Code | 2.1.357 | The real program |
| Codex | 0.180.0 | The real program |
| OpenCode | 2.6.7 | The real program |
| Grok Build app, formerly Cursor | 3.36.4 | The loader it ships |
| Pi | 1.11.0 | The loader it ships |

These comparisons ran on Windows. Each pull request repeats them on the versions above, on Linux, and OpenCode on Windows too. A daily [workflow](.github/workflows/tool-drift.yml) also runs them on the newest release of each tool, and fails when a result changes or differs from `honor`.

**Not covered:** OpenCode 1.x (the npm package `opencode-ai`, still widely used), the `grok` terminal program, and settings that an organisation pushes. `honor --list` names what it cannot see for each tool.

Sizes are exact. Token counts are bytes ÷ 4, an estimate, and never affect the result.

<details>
<summary><b>Grok Build and Cursor</b></summary>

<br>

Cursor was renamed Grok Build on 2026-11-30, and the name now covers two programs that read instruction files differently. `--tool cursor` is the app; the terminal program (`grok`) is not covered.

The app builds its prompts on a server, so what can be checked is which files it collects: `npm run conformance:cursor` runs the loader from an installed app on every fixture. The rest comes from the rules page on docs.grok.com (marked `docs`) or is `assumed` (see [ASSUMPTIONS.md](ASSUMPTIONS.md)). The results are for the default settings, where the app also reads `CLAUDE.md` files.

</details>

<details>
<summary><b>Desktop apps</b></summary>

<br>

Claude Desktop and the ChatGPT desktop app run the same programs, so the results apply to them too.

- **Worktrees:** a scan of the whole repo leaves out its linked worktrees, which are other checkouts of the same files. `--check`, `--list` and `--find` name the ones they skipped. A tool can still read their files when it works in them: run `honor` inside the worktree, or pass it as `--cwd`.
- **Cloud, SSH and WSL sessions:** run `honor` on that machine. It has other files and another home folder.
- **Config folder:** an app may not see `CLAUDE_CONFIG_DIR` or `CODEX_HOME` when only a terminal sets it. `honor` prints a note when either is in use.
- **Versions:** the app and the terminal program update separately and can differ.

</details>

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) explains the setup, the checks and how to add a tool. Report security problems as [SECURITY.md](SECURITY.md) describes.

## Licence

[MIT](LICENSE). The package also contains `dist/THIRD_PARTY_LICENSES.txt`, with the licences of the libraries built into it.
