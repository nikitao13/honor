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

Cursor was never run. Its rules page (`docs.grok.com/build/agents-window/rules`, where `cursor.com/docs/rules` redirects since Cursor became Grok Build on 2026-11-30) says "project root" and does not define it. honor assumes the repo root, as for Codex. What would settle it: start Cursor in a subfolder of a repo and see whether files above that folder load.

## A-CU-2

**`globs` match like gitignore patterns, from the folder that holds `.cursor`.**

The rules page names `globs` but not their syntax or base folder. A community thread (`forum.cursor.com/t/nested-skills-vs-nested-agents-md-files-vs-nested-rules-mdc-files/176611`, nobody there is labelled as staff) says nested rules use globs relative to their own folder. The matching style is copied from Claude Code. Run Cursor on the fixture `globs match the target` to settle it.

## A-CU-3

**Patterns in `globs` ignore upper and lower case.**

No source. Copied from Claude Code, where it was seen on Windows only.

## A-CU-4

**Rules load in alphabetical order, before `AGENTS.md`.**

The rules page says all applicable rules are merged and gives no order. Claude Code's rule order depends on the disk, so Cursor's may too. honor lists files alphabetically.

## A-CU-5

**Links to one file count as one file, and a link to nothing is skipped.**

No source, for either. Copied from the other tools.

## No longer assumed

**Rule file order (was A-CC-1).** Claude Code does not sort the files in a rules folder. Eight files created in reverse order loaded as `d, b, e, f, h, a, g, c` on ext4, which is the order `ls -U` shows, and alphabetical on NTFS. The order therefore depends on the disk and honor cannot know it. honor lists the files sorted by name and adds a note when a rules folder holds more than one file. Which files load is not affected. The conformance run compares each run of rule files from one folder in path order for the same reason, and ends with a probe that sends eight rule files to the real tool and checks that they arrive in `ls -U` order.
