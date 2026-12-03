# AGENTS.md

DSH (DeepSeek Harness) plugin bundle: replaces the Bash tool card in the Web GUI with syntax-highlighted, optionally formatted commands (Bash / Fish / PowerShell). Presentation only — the copied command must always stay the original, and source text is never executed.

## Layout

- `src/*.cjs` — browser tokenizer, formatters, CST/scanner layout. CommonJS despite root `"type": "module"`. Entry `src/client.js` registers via `window.__ModuleLoader__` and is bundled to `client.js`.
- `typert-workspace/packages/pretty-printing/src/` — Host service (`host.ts`, `contracts.ts`, `fish-format.cjs`, `python-format.cjs`); cordis plugin exposing `preferences` / `formatFish` / `formatPython` remote methods. Bundled to `index.js`.
- `typert-workspace/packages/typert-protocol/` — vendored protocol type source, path-mapped in `typert-workspace/tsconfig.host.json`; runtime resolves the npm `@deepseek-ai/dsh-typert-protocol` dependency instead.
- `lib/typert.*` — generated host/remote RPC glue; `src/client.js` requires `../lib/typert.remote-client.js`, so contract changes need `build:typert` before `build:client`.
- `palette.json` — semantic role → CSS color. Every role in `src/palette.cjs` `REQUIRED_ROLES` must have a non-empty color; build and tests fail otherwise.
- `cordis.patch.yml` + the `dsh` field in `package.json` — DSH bundle manifest (host plugin id `pretty-printing`, web client entry). `locale/{en,zh}.json` reference `docs/DETAIL.md`, the GUI plugin detail page — keep it in sync with behavior changes.

## Generated files — never hand-edit

`client.js` (~10 MB bundle), `index.js`, `lib/typert.*`, and `typert-workspace/packages/pretty-printing/lib/` are committed build artifacts. Edit the sources, then rebuild. If you ever restore these artifacts from git (e.g. when splitting commits), delete `typert-workspace/packages/pretty-printing/lib/` first: a restored stale `tsconfig.tsbuildinfo` can make tsc emit stale output even though the sources changed.

## Commands

- Install: `npm ci` (lockfile committed).
- `npm run build` — order matters: `build:typert` (generates `lib/typert.*`) → `build:client` (palette validation + esbuild IIFE with WASM inlined) → `build:host` (tsc, copy `fish-format.cjs` and `python-format.cjs` into `lib/host/`, esbuild ESM).
- `npm test` — `pretest` rebuilds **only the host**, then runs `node --test test/*.test.cjs test/*.test.mjs`.
- Single test: `node --test test/pipeline.test.cjs`. For `test/host.test.mjs`, run `npm run build:host` first — it imports the compiled `typert-workspace/packages/pretty-printing/lib/host/host.js`.
- No lint, formatter, or CI config; typechecking is the tsc step inside `build:host`.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`, …).
- Versioning follows [SemVer](https://semver.org/); `package.json` `version` is the source of truth.
- `CHANGELOG.md` (Keep a Changelog) records user-facing changes; `TODO.md` tracks tasks in three sections (当前冲刺 / 待办池 / 已完成). No README yet — deferred until the project stabilizes.

## Testing quirks

- Most `.cjs` tests require `src/` directly and need no build.
- `test/typography.test.cjs` asserts exact CSS strings inside the `src/client.js` source text — change both together.
- `test/host.test.mjs` always asserts Remote markers and config sections; its real-tool formatting tests skip unless `/usr/bin/fish_indent` or `/usr/bin/ruff`/`/usr/bin/black` exist. `test/fish-format.test.cjs` and `test/python-format.test.cjs` fake spawn and need no tools installed.

## Invariants

- Formatting is display-only; formatter output is retokenized, and a conservative CST/scanner fallback applies when a formatter is missing or fails.
- `fish_indent` is invoked as a direct executable (never through a shell), source over stdin, 1 s timeout, bounded stdout/stderr.
- Python formatting resolves `ruff` first, then `black`, as direct executables (`ruff format --no-cache -` / `black --quiet -`), source over stdin, 2 s timeout, bounded stdout/stderr.
- Commands over 200,000 characters render as plain text (`MAX_HIGHLIGHT_CHARS` in `src/client.js`).
- To see client or palette changes in the GUI: `npm run build`, then reinstall the local bundle (see `docs/DETAIL.md`).