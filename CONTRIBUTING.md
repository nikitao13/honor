# Contributing

```
npm ci
npm run typecheck
npm test
npm run build
npm run check:package   # packs, installs and runs the package
npm run check:hook      # installs the last commit from git as pre-commit does, and runs it
node scripts/readme-image.mjs   # redraws the picture in the README, when the output changes
npm run bench           # check on 10,000 files must take under a second (three in CI)
```

| Folder | Holds |
|---|---|
| `src/core/` | The engine. It must not contain the name of any tool; a test checks this |
| `src/specs/` | One file per tool: what it looks for, in which order, and with which limits |
| `src/lint/` | The rules behind `honor`. They read compiled results and never load files their own way |
| `src/views/` | Text and JSON output |
| `test/fixtures/` | Small repos as JSON, one file per tool |
| `test/golden/` | Full expected results, written by the tests |
| `conformance/` | Runs the same fixtures through the real tools |

## Commit and pull request titles

Every commit on `main` and every pull request title is `feat|fix|chore|test: <what changed>`, all lower case, for example `fix: correct import offsets`. Pull requests are squash merged with the pull request title, so commit titles on a branch are free.

* `.github/workflows/commit-titles.yml` checks the pull request title (again whenever it is edited) and every commit pushed to `main`.
* `npm install` points git at `.githooks`, whose `pre-push` hook checks the commits you push to `main` and ignores other branches. `git push --no-verify` skips it.
* Both run `scripts/commit-titles.mjs`, which holds the rules.

## Adding a tool

1. **Find out what it really does.** Documentation is often wrong or out of date. Run the tool on a small repo in which each file holds a unique word, and look at the prompt it sends. An isolated home folder, a dummy key and a local server that records the request are enough; no model is needed. Check at least:
   - which names it looks for in one folder, and whether it takes one or all of them
   - how far up it walks, and the order files arrive in
   - whether files below the start folder load, and when
   - what a blank, unreadable, very large or linked file does
   - imports, frontmatter and settings that change any of this

2. **Write the spec** in `src/specs/<tool>.ts` as a `ToolSpec`, and add it to `src/specs/index.ts`. `pi.ts` is the shortest example and `claude.ts` uses the most features. Every behaviour cites a fact:

   ```ts
   'per-dir': {
     claim: 'One file per directory: the first candidate that exists.',
     evidence: 'observed',      // or 'source', 'docs', 'assumed'
     ref: 'name of the fixture that shows it, or a URL',
   },
   ```

   Be honest about `evidence`. `docs` and `assumed` facts can never produce an error, and `assumed` needs an id such as `A-XX-1` that is shown to the user, with a section of that name in `ASSUMPTIONS.md` saying what was checked and why it is still open.

3. **Add fixtures** in `test/fixtures/<tool>.json` and register the file in `test/harness.ts`. `expect` lists each file with its status, reason and, if it matters, the bytes loaded:

   ```json
   "nearest file wins": {
     "files": { "AGENTS.md": "ROOT\n", "pkg/AGENTS.md": "PKG\n" },
     "cwd": "pkg",
     "expect": ["LOADED AGENTS.md on-walk 5", "LOADED pkg/AGENTS.md on-walk 4"]
   }
   ```

   The first test run writes the golden file. Read it before you commit it.

4. **Extend the engine only if data cannot express the behaviour.** Add a field to `ToolSpec`, never a check for a tool's name.

5. **Add a conformance runner** in `conformance/<tool>.ts` and an npm script. It must agree with the real tool on every fixture that can run; mark the others `"offline": true`.
   The runner needs no account or key. Add the tool to `SOURCES` in `conformance/drift.ts` and to the `tool` matrices in `.github/workflows/ci.yml` and `tool-drift.yml`, so every pull request runs the suite and a new release that changes the result fails the daily run. When it fails, read the tool's changelog, fix the spec, then update the README table.

6. **Update the README:** the tool, the version you checked, and the system you checked it on.

## Adding a rule

Add the id to `RULES` in `src/lint/types.ts`, report it from the file of its family in `src/lint/`, and add a repo where it fires and one where it stays silent to the table in `test/lint-rules.test.ts`. The tests fail if either is missing. Say what to do next, not only what is wrong, and list the facts it rests on.
