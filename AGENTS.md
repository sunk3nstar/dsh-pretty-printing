# AGENTS.md

DSH (DeepSeek Harness) plugin bundle: replaces the Bash tool card in the Web GUI with syntax-highlighted, optionally formatted commands (Bash / Fish / PowerShell). Presentation only — the copied command must always stay the original, and source text is never executed.

## Layout

- `src/*.cjs` — browser tokenizer, formatters, CST/scanner layout. CommonJS despite root `"type": "module"`. Entry `src/client.js` registers via `window.__ModuleLoader__` and is bundled to `client.js`.
- `typert-workspace/packages/pretty-printing/src/` — Host service (`host.ts`, `contracts.ts`, shared `stdin-format.cjs` core with `fish-format.cjs` / `python-format.cjs` wrappers); cordis plugin exposing `preferences` / `capabilities` / `formatFish` / `formatPython` remote methods. Bundled to `index.js`.
- `typert-workspace/packages/typert-protocol/` — vendored protocol type source, path-mapped in `typert-workspace/tsconfig.host.json`; runtime resolves the npm `@deepseek-ai/dsh-typert-protocol` dependency instead.
- `lib/typert.*` — generated host/remote RPC glue; `src/client.js` requires `../lib/typert.remote-client.js`, so contract changes need `build:typert` before `build:client`.
- `palette.json` — semantic role → CSS color. Every role in `src/palette.cjs` `REQUIRED_ROLES` must have a non-empty color; build and tests fail otherwise.
- `cordis.patch.yml` + the `dsh` field in `package.json` — DSH bundle manifest (host plugin id `pretty-printing`, web client entry). `locale/{en,zh}.json` reference `docs/DETAIL.md`, the GUI plugin detail page — keep it in sync with behavior changes.

## Generated files — never hand-edit

`client.js` (~10 MB bundle), `index.js`, `lib/typert.*`, and `typert-workspace/packages/pretty-printing/lib/` are committed build artifacts. Edit the sources, then rebuild. If you ever restore these artifacts from git (e.g. when splitting commits), delete `typert-workspace/packages/pretty-printing/lib/` first: a restored stale `tsconfig.tsbuildinfo` can make tsc emit stale output even though the sources changed.

## Commands

- Install: `npm ci` (lockfile committed).
- `npm run build` — order matters: `build:typert` (generates `lib/typert.*`) → `build:client` (palette validation + esbuild IIFE with WASM inlined) → `build:host` (tsc, copy `stdin-format.cjs` / `fish-format.cjs` / `python-format.cjs` into `lib/host/`, esbuild ESM).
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
- Client remote namespace access needs a scoped `ctx.inject(['remote:prettyPrinting'], inner => …)` **after** `ctx.remote.$mount(...)` inside `apply`. Never put `'remote:prettyPrinting'` in the top-level `inject`: `$mount` itself provides that service, so a top-level wait deadlocks the plugin ("pending, waiting for service"). Without any declaration, namespace access throws "without inject" that silent catches can hide. Associated service keys use `:` (cordis ≥ 4.3); property access stays dotted (`inner.remote.prettyPrinting`).
- The native `dsh-client-ui-tool` registers the `bash` toolview at priority 0; our registration must use `priority: -1` to shadow it (lowest priority renders; equal key+priority throws and kills the rest of `apply`, including the settings-panel registration).
- The approval card factory `conversation.approval.card` is single-definition: `registerFactory` throws on a second definition and factories have no priority shadowing (only cell slots shadow). To beautify `plugin_manager` escalation approval titles, intercept the `conversation.composer` chain at `priority: 0` with a select matching only `pendingInteraction?.kind === 'approval' && pendingInteraction.toolName === 'plugin_manager'`, then call the native `renderFactorySlot('conversation.approval.card', …)` with a beautified `title` React node (pretty JSON block + wrapped prose via `splitApprovalTitle` in `src/approval-title.cjs`). All other approvals fall through to native and the decision UI stays native. The composer entry uses `locale: 'approval'` and injects `resolveReason` from `ctx.locale.resolveText`; `dsh.client.inject` must list `@deepseek-ai/dsh-client-ui-conversation`.
- To see client or palette changes in the GUI: `npm run build`, then reinstall the local bundle (see `docs/DETAIL.md`).
- Host RPC contract changes (new/changed `@Remote` methods, regenerated typert glue) additionally require **restarting the DSH process**: `dsh-typert-loader` imports each package's `./typert` artifact once per process and caches the manifest forever ("plugin-set changes take effect on restart"). Reinstalling the bundle refreshes the client bundle (after a page refresh) but not the registered host manifest — new remote methods silently fail until restart.
