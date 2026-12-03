# Pretty Printing

This bundle replaces the Bash tool view in the DeepSeek Harness Web GUI with a syntax-highlighted command card.

- Assigns distinct semantic roles to Shell commands, nested subcommands, options, paths, variables, assignments, redirections, operators, strings, comments, and numbers. Unknown arguments remain plain instead of receiving invented semantics.
- Highlights recognized heredoc bodies independently as Python, JavaScript, TypeScript, Ruby, Perl, PHP, Lua, Fish, PowerShell, JSON, SQL, HTML, CSS, or Shell.
- Recognizes quoted `python -c`, `node -e`, `ruby -e`, `perl -e`, `php -r`, `lua -e`, `fish -c`, and `pwsh`/`powershell -Command` script bodies. PowerShell cmdlet names, named parameters, comparison operators, and scoped or braced variables receive separate syntax roles.
- Preserves the original command for copying, including an unterminated heredoc while arguments are still being prepared.
- Uses dedicated formatters on completed, expanded commands: `sh-syntax` for Bash and Prettier with `prettier-plugin-powershell` for PowerShell. Fish optionally uses the Host's `fish_indent`. Formatter output is retokenized and laid out through embedded Tree-sitter WASM grammars. The conservative CST/scanner layout remains available when a formatter is missing, incomplete, or fails.
- Formats top-level pipelines, `&&`/`||` condition chains, and semicolon-separated statements into indented display lines without altering the copied command. Pipelines nested in a condition stage receive one additional indent; semicolons reset to the base indent. A layout button switches between formatted and original views. Quotes, comments, substitutions, groups, compound statements, and PowerShell script blocks remain structurally intact. Each parser initializes independently with retry on failure.
- Retains command output, working directory, exit status, inspection, and keyboard expansion.
- Keeps the native tool card title (`Bash` / `运行命令`). Language detection only styles embedded segments and never relabels the card.

## Settings

Open **Plugins → Pretty Printing** for independent Bash, Fish, and PowerShell sections directly on the bundle page. Each language can disable display formatting while retaining syntax highlighting, or select its full formatter versus Tree-sitter-only CST layout. Defaults use `sh-syntax`, `fish-indent`, and Prettier respectively. Configuration is validated and persisted by the Host. Saving sends a new preference snapshot to the Client, so expanded cards recalculate their display layout without a page refresh; copying still returns the original command.

## Optional Fish Host formatter

The Host resolves `fish_indent` through DSH's subprocess provider and invokes the executable directly, never through a Shell. Source text is passed over stdin; stdout and stderr are bounded, and formatting aborts after one second. The source command is never executed and no PTY or interactive configuration is used. Missing Fish, invalid syntax, timeouts, and oversized output return an explicit fallback status. Only completed, expanded cards invoke this backend.

PowerShell formatting preserves keyword casing and disables alias rewriting, quote conversion, hashtable sorting, and other semantic rewrites. Bash formatting disables simplification and minification.

## Palette

`palette.json` maps every semantic role to an independent CSS color. Syntax roles prefer DSH's native `--shiki-token-*` colors and retain `--dsw-alias-*` fallbacks, so they work without any third-party theme plugin while allowing installed theme overlays to customize them. Card surfaces, labels, and execution states remain on DSW alias tokens. Code typography reads the native `--ds-font-family-code` stack. Edit the palette to choose another mapping, then run `npm run build` and reinstall the local bundle. The tokenizer does not contain color decisions.

Shell roles use the `shell-*` keys. Other keys style embedded-language tokens. Missing or empty role colors fail validation during tests/build rather than silently losing a role.

Language detection is intentionally conservative: it uses the interpreter on the heredoc opening line or a conventional delimiter such as `PY`, `JS`, and `JSON`. Unknown heredocs stay Shell-colored. This is presentation-only and never changes command execution or reads interactive Shell configuration.

Commands over 200,000 characters are rendered as plain text to avoid expensive tokenization.
