<div align="center">

# honor

**see which agent instructions your coding tools really load,<br>and fail CI when some are silently lost.**

try it on your repo, with node 22 or later:

```sh
npx honor-ctx --check
```

[![ci](https://github.com/nikitao13/honor/actions/workflows/ci.yml/badge.svg)](https://github.com/nikitao13/honor/actions/workflows/ci.yml)
[![licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)
[![node 22+](https://img.shields.io/badge/node-22%2B-339933?logo=nodedotjs&logoColor=white)](package.json)

[quick start](#quick-start) · [commands](#commands) · [CI](#run-it-in-ci) · [rules](#rules) · [configuration](#configuration) · [accuracy](#how-accurate-it-is)

<img src=".github/assets/terminal.svg" alt="honor reports that CLAUDE.md imports a file that does not exist and that Claude Code never loads packages/api/AGENTS.md, then shows a table of which tool loads which file" width="100%">

</div>

## why

`AGENTS.md` and `CLAUDE.md` look simple, but every tool finds, orders, cuts and skips them in its own way, usually without telling you:

- **Codex** stops reading at 32 KB by default, so the rules in your deepest folder go first.
- **Claude Code** skips a nested `AGENTS.md` once the repo has a `CLAUDE.md`.
- **a broken `@import`** disappears without a message.
- **Antigravity** drops a rule file that has no `trigger`, and cuts every file at 24,000 bytes.

`honor` works out what each tool does with your files. it is **offline and read-only**: no model, no network, no writes (except the job summary in `--format github`), no dependencies. the same files on the same kind of disk always give the same answer.

**covers** Claude Code, Codex, Grok Build (the app, formerly Cursor), OpenCode 2, Pi and Antigravity (the `agy` program and the desktop app).

## quick start

install globally with Node 22 or later:

```sh
npm install -g honor-ctx
honor
```

or run once without installing:

```sh
npx honor-ctx
```

<details>
<summary><b>build from source</b></summary>

<br>

```sh
git clone https://github.com/nikitao13/honor.git
cd honor
npm ci
npm run build
node dist/honor.mjs --root path/to/your/repo
```

</details>

## commands

| command | what it shows |
|---|---|
| `honor` | a menu of everything below, in a terminal. in CI, hooks and pipes it runs the check |
| `honor --check` | lost instructions in every folder, and which files each tool loads |
| `honor --list [target]` | everything each tool loads, and why the rest is left out |
| `honor --find "some text"` | which tools get a certain rule |
| `honor --diff claude,codex` | how two tools differ |
| `honor --budget` | how much each tool always loads |
| `honor --explain HN201` | what a finding means and how to fix it |

in the menu, pick a command and press enter. check, list and budget run at once; compare, find and explain walk through what they need (explain includes a searchable rule picker). toggle **personal files** to switch between `--scope all` and `--scope repo`, pick **help** for all flags, or press ctrl+c to cancel. any flag skips the menu, so use `honor --check` in scripts.

<details>
<summary><b>targets, start folders and personal files</b></summary>

<br>

- **`target`** is the file being worked on, for rules that depend on it. `--list` and `--find` take one.
- **`--cwd <dir>`** is the folder the agent is started in. it matters because Codex, Pi and Antigravity never load files below it.
- **`--scope all`** includes your personal files, such as `~/.claude/CLAUDE.md`. the check leaves them out by default; the menu includes them until you turn them off.

`honor --help` lists every option.

</details>

<details>
<summary><b>layouts</b></summary>

<br>

`--layout` chooses how the check shows what each tool loads:

| layout | what it shows |
|---|---|
| `table` | a row for each file and a column for each tool. this is the default; a narrow terminal gets `list` |
| `list` | files under the tools that load them |
| `tools` | a row for each tool, with a bar for how much it loads |

to keep your choice, put `{ "layout": "tools" }` in `.honorrc.json` in your home folder. the flag wins over your file, and your file over the repo's.

when the tools do not differ, every layout shows one list of files. `+3 copies` after a name means that three other files have the same text.

</details>

## run it in CI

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
      - uses: nikitao13/honor@v0 # or pin a full commit SHA
```

it marks problems on the pull request and writes a job summary. `@v0` ships pre-built so it runs without an `npm ci` step; pin a full commit SHA if you want immutable runs.

the check leaves out home files, `*.local.*` files and anything a `.gitignore` in the repo leaves out, so it gives the same answer on every machine. one exception: on a disk that ignores case, as on Windows and usually macOS, a tool that asks for `AGENTS.md` also opens `agents.md`, and on Linux it does not. `honor` reports what the disk it runs on does.

<details>
<summary><b>action inputs</b></summary>

<br>

| input | default | what it does |
|---|---|---|
| `strict` | `false` | fails on warnings too |
| `fail-on-dropped` | `false` | fails on any loss, even one reported as a warning |
| `tool` | all | tools to check, separated by commas |
| `root` | `.` | repo root, relative to the workspace |
| `cwd` | repo root | folder the agent is started in |
| `scope` | `repo` | `repo` or `all` |
| `format` | `github` | `github`, `sarif`, `json` or `text` |
| `node-version` | `24` | Node.js version that runs `honor` |

the output `exit-code` holds the exit code.

</details>

<details>
<summary><b>git hooks (pre-commit / pre-push)</b></summary>

<br>

for [pre-commit](https://pre-commit.com) (needs Node 22 or later):

```yaml
repos:
  - repo: https://github.com/nikitao13/honor
    rev: v0.2.1
    hooks:
      - id: honor
        # optional: run on pre-push instead of pre-commit
        # stages: [pre-push]
```

or as a plain git hook (`.git/hooks/pre-commit`, `.git/hooks/pre-push`, Husky, or lefthook):

```sh
#!/bin/sh
exec honor --check
```

use `npx --yes honor-ctx@0.1 --check` if teammates do not have `honor` installed globally, and add `--strict` to fail on warnings too.

</details>

<details>
<summary><b>with npx in CI</b></summary>

<br>

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 24
- run: npx --yes honor-ctx@0.1 --check
```

the package is a command-line tool only. it has no `main` or `exports`, so there is nothing to `import`.

</details>

<details>
<summary><b>exit codes and output formats</b></summary>

<br>

| code | meaning |
|---|---|
| 0 | clean, or only info and warnings |
| 1 | an error, or any loss with `--fail-on-dropped` |
| 2 | warnings but no errors, with `--strict` |
| 3 | `--find` found no match |
| 64 | bad flags or arguments |
| 66 | a path does not exist, or `.honorrc.json` cannot be used |
| 70 | a bug in `honor` |

`--format` takes `text`, `json`, `github` (workflow annotations) or `sarif` (SARIF 2.1.0, for code scanning).

</details>

## rules

errors fail the check, warnings fail it with `--strict`, and info never does. a finding that rests on something not verified against the real tool is at most a warning.

<details>
<summary><b>size limits</b> · HN101 to HN104</summary>

<br>

| rule | severity | fires when |
|---|---|---|
| HN101 truncated | error | a size limit cuts a file |
| HN102 over-budget | error | a size limit loses a whole file; Antigravity then sends only its path |
| HN103 near-cap | warning | files use more than 85% of a shared limit |
| HN104 may-be-cut | warning | a file that loads on demand may be too long for some models |

</details>

<details>
<summary><b>imports</b> · HN201 to HN205</summary>

<br>

| rule | severity | fires when |
|---|---|---|
| HN201 broken-import | error, info | an imported file does not exist, or is outside the repo in Antigravity; info if `@name` may be a package, an alias or a handle, or is a code file named in a sentence |
| HN202 import-too-deep | error | an import is past the depth limit |
| HN203 import-cycle | info | files import each other |
| HN204 import-needs-approval | info, warning | an import or a linked rule waits for approval, or a `.gitignore` leaves the file out; a warning if it surely leaves the repo |
| HN205 import-not-expanded | info, warning | `@file` in a file read by a tool without imports; a warning if the tool has imports but not for this type of document, such as `.mdx` |

</details>

<details>
<summary><b>patterns and frontmatter</b> · HN301 to HN306</summary>

<br>

| rule | severity | fires when |
|---|---|---|
| HN301 dead-glob | warning | a pattern in a rule or in config matches no files, or a file listed in config does not exist |
| HN302 bad-frontmatter | warning | frontmatter cannot be parsed, or holds a list where the tool wants text |
| HN303 unknown-key | warning | a key from another tool, such as `globs`, does not limit the rule, or does not make it load |
| HN304 bad-glob | warning | a pattern can never match, such as `./src/**` |
| HN305 rule-never-applies | warning, info | a Grok Build rule loads only when someone mentions it, or an Antigravity rule has no working `trigger`; info if the model decides |
| HN306 globs-ignored | info | a Grok Build rule has `globs`, but `alwaysApply: true` overrides them |

</details>

<details>
<summary><b>files that clash or never load</b> · HN401 to HN406</summary>

<br>

| rule | severity | fires when |
|---|---|---|
| HN401 blank-shadow | error | a blank file hides a real one |
| HN402 separate-files | info, warning | `CLAUDE.md` and `AGENTS.md` differ; a warning if they look like copies |
| HN403 broken-symlink | error | an instruction file links to nothing, or git checked the link out as a text file |
| HN404 local-shadow | warning | your own files change what the repo loads (only with `--scope all`) |
| HN405 unreadable-file | error, warning | an instruction file cannot be read; a warning if it nests too deeply for `honor` to parse |
| HN406 never-loaded | warning | a tool never loads a file, such as `packages/api/AGENTS.md` in Claude Code when the root has a `CLAUDE.md`, or a rule that links out of the repo (in Claude Code only one with `paths`, in Antigravity any) |

files that are skipped by design, such as an `AGENTS.md` replaced by `AGENTS.override.md`, never fail the check. HN406 is the exception: `--strict` and `--fail-on-dropped` count it.

</details>

<details>
<summary><b>size, content and safety</b> · HN501 to HN603</summary>

<br>

| rule | severity | fires when |
|---|---|---|
| HN501 large-file | info | a file that always loads is over 16,000 bytes |
| HN502 launch-path-only | info | a file loads only when the tool is started there |
| HN601 html-comment-mismatch | warning | a block HTML comment is in a file read by both Claude Code (strips it) and tools that keep it |
| HN602 remote-instruction-url | warning | config lists a remote `http(s)://` instruction URL |
| HN603 invisible-unicode | warning | an instruction file contains hidden bidi or zero-width Unicode characters |

</details>

<details>
<summary><b>config and versions</b> · HN901 and HN902</summary>

<br>

| rule | severity | fires when |
|---|---|---|
| HN901 unreadable-config | warning | a tool's config is broken, so defaults were used, or holds a pattern that is too complex for `honor` |
| HN902 version-drift | info | an installed tool version differs from the verified version (with `--detect-versions`) |

</details>

## configuration

optional. put a `.honorrc.json` in the repo root to choose tools or to silence a finding:

```json
{
  "tools": ["claude", "codex"],
  "ignore": [
    { "rule": "HN301", "path": ".claude/rules/gen.md", "reason": "matches build output" }
  ]
}
```

<details>
<summary><b>details</b></summary>

<br>

- **`path`** may be a pattern, and folders such as `(shop)` and `[id]` match as they are written. without it, the whole rule is ignored.
- **`reason`** is required.
- **`layout`** sets the default layout for the repo.
- **mistakes** in this file stop the check with exit code 66 instead of being skipped.
- **the file in your home folder** can hold only a `layout`, so that a check finds the same on every machine.
- **[`honorrc.schema.json`](honorrc.schema.json)** describes the file for editors.

</details>

## how accurate it is

every behaviour is written down with its evidence, and the same test repos run through `honor` and through the real tools:

| tool | version | compared with |
|---|---|---|
| Claude Code | 2.1.357 | the real program |
| Codex | 0.180.0 | the real program |
| OpenCode | 2.6.7 | the real program |
| Grok Build app, formerly Cursor | 3.36.4 | the loader it ships |
| Pi | 1.11.0 | the loader it ships |
| Antigravity CLI (`agy`) | 1.6.4 | the real program |
| Antigravity desktop app | 2.43.1 | its real engine |

these comparisons ran on Windows, except the Antigravity app's, which runs on Linux only. each pull request repeats them on the versions above, on Linux, and OpenCode on Windows too. a daily [workflow](.github/workflows/tool-drift.yml) also runs them on the newest release of each tool, and fails when a result changes or differs from `honor`.

**not covered:** OpenCode 1.x (the npm package `opencode-ai`, still widely used), the `grok` terminal program, and settings that an organisation pushes. `honor --list` names what it cannot see for each tool.

sizes are exact. token counts are bytes ÷ 4, an estimate, and never affect the result.

<details>
<summary><b>Grok Build, formerly Cursor</b></summary>

<br>

Cursor was renamed Grok Build on 2026-11-30, and the name now covers two programs that read instruction files differently. `--tool grok-build` is the app; the terminal program (`grok`) is not covered.

the app builds its prompts on a server, so what can be checked is which files it collects: `npm run conformance:grok-build` runs the loader from an installed app on every fixture. the rest comes from the rules page on docs.grok.com (marked `docs`) or is `assumed` (see [ASSUMPTIONS.md](ASSUMPTIONS.md)). the results are for the default settings, where the app also reads `CLAUDE.md` files.

</details>

<details>
<summary><b>Antigravity</b></summary>

<br>

`--tool antigravity` stands for the `agy` program and the Antigravity desktop app. every fixture ran through both. the app has its own engine, which was started directly, without the app's window, in the [gateway mode](https://docs.cloud.google.com/gemini/enterprise/docs/ai-developer-tools/deploy-enterprise-gateway) that Google made for companies. no account is involved.

- **over the shared limit of 20,000 tokens** the two differ. when the project files alone are over it, app 2.43.1 drops every file from your home folder, and `agy` 1.6.4 keeps the ones that still fit. `honor` shows what `agy` does.
- **`trigger: glob`** is documented to load a rule when a matching file is used. neither `agy` 1.6.4, run without its terminal interface, nor the app's engine ever did in our runs, so `honor` warns about such rules.
- **`rules.json`**, plugins and `personal_customization_dir` can add or leave out rules. `honor` does not read them yet.
- **the Antigravity IDE, the Gemini app and Gemini CLI** are other programs and are not covered.

</details>

<details>
<summary><b>desktop apps</b></summary>

<br>

Claude Desktop and the ChatGPT desktop app run the same programs, so the results apply to them too.

- **worktrees:** a scan of the whole repo leaves out its linked worktrees, which are other checkouts of the same files. `--check`, `--list` and `--find` name the ones they skipped. a tool can still read their files when it works in them: run `honor` inside the worktree, or pass it as `--cwd`.
- **cloud, SSH and WSL sessions:** run `honor` on that machine. it has other files and another home folder.
- **config folder:** an app may not see `CLAUDE_CONFIG_DIR` or `CODEX_HOME` when only a terminal sets it. `honor` prints a note when either is in use.
- **versions:** the app and the terminal program update separately and can differ.

</details>

## contributing

[CONTRIBUTING.md](CONTRIBUTING.md) explains the setup, the checks and how to add a tool. report security problems as [SECURITY.md](SECURITY.md) describes.

## licence

[MIT](LICENSE). the package also contains `dist/THIRD_PARTY_LICENSES.txt`, with the licences of the libraries built into it.
