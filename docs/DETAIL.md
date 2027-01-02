# Pretty Printing

This bundle replaces the Bash tool view in the DeepSeek Harness Web GUI with a syntax-highlighted command card, and brings the same display-only treatment to the command detail inside tool approval cards.

Requires DeepSeek Harness `0.4.0-rc.2` or a compatible `0.4.x` release. For ordinary approvals the integration replaces only the command detail inside the native composer card; `plugin_manager` approvals additionally beautify the card title through the composer chain. The card, its decision actions, and its keyboard handling remain native.

- Assigns distinct semantic roles to Shell commands, nested subcommands, options, paths, variables, assignments, redirections, operators, strings, comments, and numbers. Unknown arguments remain plain instead of receiving invented semantics.
- Highlights recognized heredoc bodies independently as Python, JavaScript, TypeScript, Ruby, Perl, PHP, Lua, Fish, PowerShell, JSON, SQL, HTML, CSS, or Shell.
- Recognizes quoted `python -c`, `node -e`, `ruby -e`, `perl -e`, `php -r`, `lua -e`, `fish -c`, and `pwsh`/`powershell -Command` script bodies. PowerShell cmdlet names, named parameters, comparison operators, and scoped or braced variables receive separate syntax roles.
- Preserves the original command for copying, including an unterminated heredoc while arguments are still being prepared.
- Uses dedicated formatters on completed, expanded commands and on pending approval cards: `sh-syntax` for Bash and Prettier with `prettier-plugin-powershell` for PowerShell. Inline JavaScript uses in-browser Prettier with the babel parser. Fish optionally uses the Host's `fish_indent`; Python optionally uses the Host's `ruff` with a `black` fallback. Formatter output is retokenized and laid out through embedded Tree-sitter WASM grammars. The conservative CST/scanner layout remains available when a formatter is missing, incomplete, or fails.
- Formats top-level pipelines, `&&`/`||` condition chains, and semicolon-separated statements into indented display lines without altering the copied command. Pipelines nested in a condition stage receive one additional indent; semicolons reset to the base indent. A layout button switches between formatted and original views. Quotes, comments, substitutions, groups, compound statements, and PowerShell script blocks remain structurally intact. Each parser initializes independently with retry on failure.
- Retains command output, working directory, exit status, inspection, and keyboard expansion.
- Keeps the native tool card title (`Bash` / `运行命令`). Language detection only styles embedded segments and never relabels the card.

## Approval cards

The command detail inside a tool approval card — the composer prompt shown before a tool runs — receives the same display-only treatment:

- Only `bash` commands enter the highlighting and formatting pipeline. `terminal_send` text and any other tool's command detail stay raw text, exactly like the native renderer; a tool without a command detail keeps showing nothing.
- The same per-language preferences apply automatically, with no new settings: an enabled, available formatter formats the command asynchronously — highlighting appears first, the formatted layout upgrades in place, and a missing or failing formatter falls back to the conservative CST layout. Disabling pretty printing keeps semantic highlighting with the original layout, just like the tool card. The 200,000-character plain-text limit and the 100-character auto-format minimum are inherited.
- A **Copy original** button always copies the original command, even when the display is formatted. Allow/Reject decisions and their keyboard shortcuts are untouched; the Host still executes the original arguments.
- Multi-line Bash commands keep their line breaks (`white-space: pre-wrap`), fixing the native collapse of newlines in the approval detail. Non-Bash details retain the native text rendering instead.
- Command text keeps the monospace code family but follows the approval card's body-text size (13px / 20px line height) instead of the tool card's compact code size, so the detail sits evenly with the surrounding prompt text.

### Plugin manager approvals

A `plugin_manager` escalation approval (requesting wider sandbox permissions) shows a title that mixes natural language with the tool's compact JSON arguments, e.g. `允许本次操作使用 danger-full-access 权限：plugin_manager {"action":…}. Profile changes …`. For these approvals only, the plugin intercepts the `conversation.composer` chain and hands the native approval card a beautified title: the JSON arguments are pretty-printed with two-space indentation on their own code block, and the surrounding natural-language parts wrap as prose.

The approval card factory is single-definition and cannot be priority-shadowed, so the decision UI (Allow/Reject, keyboard shortcuts, countdown, remember) stays entirely native; every other tool's approval falls through to the native renderer unchanged. The split locates the verbatim compact JSON inside the localized title, so it works in every locale; a title that does not embed these arguments renders unchanged. Display-only — the Host still decides on the original arguments.

## Settings

Open **Plugins → Pretty Printing** for independent Bash, Fish, PowerShell, JavaScript, and Python sections directly on the bundle page. Each language can disable display formatting while retaining syntax highlighting. Shell languages can also select their full formatter versus Tree-sitter-only CST layout; JavaScript and Python offer their formatter only. Defaults use `sh-syntax`, `fish-indent`, Prettier, Prettier, and `ruff` respectively. The page probes the Host for `fish_indent`, `ruff`, and `black`: unavailable formatters are marked not installed and cannot be selected, Fish defaults to Tree-sitter structured layout when `fish_indent` is missing, and the Python section names the tool actually resolved (or reports that neither is installed). A language with no available formatter or fallback — Python when neither ruff nor black is installed — defaults to disabled pretty printing, and its enable toggle stays locked until a tool is installed. Configuration is validated and persisted by the Host. Saving sends a new preference snapshot to the Client, so expanded cards recalculate their display layout without a page refresh; copying still returns the original command.

## Optional Fish Host formatter

The Host resolves `fish_indent` through DSH's subprocess provider and invokes the executable directly, never through a Shell. Source text is passed over stdin; stdout and stderr are bounded, and formatting aborts after one second. The source command is never executed and no PTY or interactive configuration is used. Missing Fish, invalid syntax, timeouts, and oversized output return an explicit fallback status. Completed, expanded cards and pending approval cards invoke this backend.

PowerShell formatting preserves keyword casing and disables alias rewriting, quote conversion, hashtable sorting, and other semantic rewrites. Bash formatting disables simplification and minification. JavaScript formatting uses Prettier's default style; Python formatting follows the resolved tool's style. All of it is display-only.

## Optional Python Host formatter

The Host resolves `ruff` first and falls back to `black`, invoking the executable directly, never through a Shell. Source text is passed over stdin (`ruff format --no-cache -` / `black --quiet -`); stdout and stderr are bounded, and formatting aborts after two seconds to cover Black's interpreter startup. The source command is never executed. Missing tools, invalid syntax, timeouts, and oversized output return an explicit fallback status, leaving the segment highlighted but unformatted. Completed, expanded cards and pending approval cards invoke this backend.

## Palette

`palette.json` maps every semantic role to an independent CSS color. Syntax roles prefer DSH's native `--shiki-token-*` colors and retain `--dsw-alias-*` fallbacks, so they work without any third-party theme plugin while allowing installed theme overlays to customize them. Card surfaces, labels, and execution states remain on DSW alias tokens. Code typography reads the native `--ds-font-family-code` stack. Edit the palette to choose another mapping, then run `npm run build` and reinstall the local bundle. The tokenizer does not contain color decisions.

Shell roles use the `shell-*` keys. Other keys style embedded-language tokens. Missing or empty role colors fail validation during tests/build rather than silently losing a role.

Language detection is intentionally conservative: it uses the interpreter on the heredoc opening line or a conventional delimiter such as `PY`, `JS`, and `JSON`. Unknown heredocs stay Shell-colored. This is presentation-only and never changes command execution or reads interactive Shell configuration.

Commands over 200,000 characters are rendered as plain text to avoid expensive tokenization.

## Applying changes

Client and palette changes reach the GUI after `npm run build` and a local-bundle reinstall, followed by a page refresh. Changes to the Host remote contract (new or changed remote methods) additionally require restarting the DSH process: the typert loader imports each package's host manifest once per process and never re-imports it, so reinstalling alone leaves new methods unregistered and their client calls fall back silently.
