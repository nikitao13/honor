# honor

- a new `version` in `package.json` publishes to npm when its `v*.*.*` tag is pushed. change it only when the owner asks.
- pull request titles and every commit on `main` are `feat/fix/chore/test: <what changed>`, all lowercase. merge by squash.
- before a pull request: `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package`. `CONTRIBUTING.md` has the rest.
