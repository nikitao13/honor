# Assumptions

honor marks a fact `assumed` when no check against the real tool backs it. An assumed fact can never produce an error, only a note. This page explains each one: what honor assumes, what was checked, and why it is still open. Run `npm run conformance:claude` or `npm run conformance:opencode` to repeat the checks.

Checked on 2026-12-24 with Claude Code 2.1.358 and OpenCode 2.6.7 on Linux (ext4).

## A-CC-4

**A file that loads when a nested file is read is cut after 40,000 to 200,000 characters, depending on the model.**

The real cut was seen on four models: `claude-sonnet-5-6`, `claude-haiku-5-5`, `claude-opus-5-6` and `claude-fable-5-2`. All cut a 240,000 character file at 150,000 characters and added a note saying only the start is shown. That fits inside honor's range, but it is one value, not the range. Whether other models cut earlier could not be tested: the older model names (`claude-haiku-4-5`, `claude-sonnet-4-5`) did not run against the mock API. honor shows the whole range and warns when a file is over the low end. Fixture: `large nested file is cut` (offline, since the real cut is 150,000 and honor reports the range).

## No longer assumed

**Rule file order (was A-CC-1).** Claude Code does not sort the files in a rules folder. Eight files created in reverse order loaded as `d, b, e, f, h, a, g, c` on ext4, which is the order `ls -U` shows, and alphabetical on NTFS. The order therefore depends on the disk and honor cannot know it. honor lists the files sorted by name and adds a note when a rules folder holds more than one file. Which files load is not affected. The conformance run compares each run of rule files from one folder in path order for the same reason, and ends with a probe that sends eight rule files to the real tool and checks that they arrive in `ls -U` order.

**Glob matching in OpenCode instructions (was A-OC-1).** OpenCode 2.6.7 is published as `@opencode/cli`, and the conformance run works with it. Fifteen patterns were compared with the real tool: `*`, `**`, `?`, `{a,b}`, number ranges, `@(a|b)`, dotfiles, case, `./` prefixes and nested folders. This found two differences. picomatch reads `[!0-9]` as the characters `!` and `0-9`, so honor now turns `[!` into `[^`. The negated group `!(a)` also matches differently: `docs/!(a).md` skipped `ab.md`, which OpenCode loads. honor cannot match that exactly, so it adds a note when a pattern uses `!(`. That fixture is offline.
