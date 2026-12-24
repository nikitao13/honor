# Assumptions

honor marks a fact `assumed` when no check against the real tool backs it. An assumed fact can never produce an error, only a note. This page explains each one: what honor assumes, what was checked, and why it is still open.

Checked on 2026-12-24 with Claude Code 2.1.358 on Linux (ext4). Run `npm run conformance:claude` to repeat it.

## A-CC-4

**A file that loads when a nested file is read is cut after 40,000 to 200,000 characters, depending on the model.**

The real cut was seen on four models: `claude-sonnet-5-6`, `claude-haiku-5-5`, `claude-opus-5-6` and `claude-fable-5-2`. All cut a 240,000 character file at 150,000 characters and added a note saying only the start is shown. That fits inside honor's range, but it is one value, not the range. Whether other models cut earlier could not be tested: the older model names (`claude-haiku-4-5`, `claude-sonnet-4-5`) did not run against the mock API. honor shows the whole range and warns when a file is over the low end. Fixture: `large nested file is cut` (offline, since the real cut is 150,000 and honor reports the range).

## A-OC-1

**`instructions` globs in `opencode.json` match the same files as the `glob` package, using picomatch.**

OpenCode 2.6.7, the version honor was written against, is not on npm, so the real tool could not be run. The newest published `opencode-ai` is 1.19.6, which does not accept the flags the conformance run uses. The fixtures `recursive instructions glob` and `instructions glob reaches dependencies` cover ordinary patterns such as `docs/**/*.{md,txt}` against honor's own matcher only. Unusual patterns, such as extglobs or character classes, may match differently.

## A-CU-1

**Files load from the nearest folder with `.git`, down to the launch directory.**

Source for all of A-CU-1 to A-CU-7: the rules page that `cursor.com/docs/rules`, `cursor.com/docs/rules.md`, `cursor.com/help/customization/rules` and `docs.cursor.com/context/rules` all redirect to (`docs.grok.com/build/agents-window/rules`), read on 2026-12-24. It is titled "Grok Build" and describes an "Agents Window", and honor could not confirm that it documents the Cursor editor. Cursor was never run, so nothing below was observed. The page says "project root" and does not define it. honor assumes the repo root, as for Codex. What would settle it: start Cursor in a subfolder of a repo and see whether files above the folder load.

## A-CU-2

**`AGENTS.md` is read in the project root and combined with the files of folders below it.**

From the same page: nested files "apply when working in that directory or its children" and more specific ones take precedence. The order they reach the model, and whether a blank file is skipped, are not documented. Fixtures are offline.

## A-CU-3

**`AGENTS.md` files and `.cursor/rules` folders below the launch directory apply when work happens in that folder.**

The page and a community forum thread (`forum.cursor.com/t/nested-skills-vs-nested-agents-md-files-vs-nested-rules-mdc-files/176611`, not written by Cursor staff as far as honor could tell) agree. honor models it as "loads when a file in or below that folder is read", which may be later than what Cursor does.

## A-CU-4

**`alwaysApply: true` loads a rule always; otherwise `globs` attach it, a `description` alone leaves it to the model, and with none of the three only an @-mention adds it.**

Source for all of A-CU-1 to A-CU-7: the rules page that `cursor.com/docs/rules`, `cursor.com/docs/rules.md`, `cursor.com/help/customization/rules` and `docs.cursor.com/context/rules` all redirect to (`docs.grok.com/build/agents-window/rules`), read on 2026-12-24. It is titled "Grok Build" and describes an "Agents Window", and honor could not confirm that it documents the Cursor editor. Cursor was never run, so nothing below was observed. Only `.mdc` files are read. The page says a plain `.md` file in `.cursor/rules` is ignored in the Agents Window but read by the terminal UI, so honor could not pick one behaviour and ignores `.md` files. What would settle it: run Cursor on the `rule switches` fixture and look at the prompt.

## A-CU-5

**`globs` match like gitignore patterns, from the folder that holds `.cursor`.**

The page names `globs` but not their syntax or base folder. The forum thread says nested rules use globs relative to their own folder. Everything else is copied from the other tools.

## A-CU-6

**Patterns in `globs` ignore upper and lower case.**

No source. Copied from Claude Code's behaviour, which was seen on Windows only.

## A-CU-7

**Rules load in alphabetical order, before `AGENTS.md`.**

The page says all applicable rules are merged and gives no order. As Claude Code's rule order depends on the disk, Cursor's may too; honor lists files alphabetically.

## A-CU-8

**Links to one file count as one file, and a link to nothing is skipped.**

No source, for either. Copied from the other tools.

## No longer assumed

**Rule file order (was A-CC-1).** Claude Code does not sort the files in a rules folder. Eight files created in reverse order loaded as `d, b, e, f, h, a, g, c` on ext4, which is the order `ls -U` shows, and alphabetical on NTFS. The order therefore depends on the disk and honor cannot know it. honor lists the files sorted by name and adds a note when a rules folder holds more than one file. Which files load is not affected. The conformance run compares each run of rule files from one folder in path order for the same reason, and ends with a probe that sends eight rule files to the real tool and checks that they arrive in `ls -U` order.
