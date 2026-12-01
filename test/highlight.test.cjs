const test = require('node:test')
const assert = require('node:assert/strict')
const { splitCommand, tokenizeCommand, flattenTokens } = require('../src/highlight.cjs')

const EXAMPLES = [
  "git status --short && printf '%s\\n' \"$HOME\"",
  "python3 <<'PY'\nfrom pathlib import Path\n\ndef main():\n    print(Path.cwd())\n\nmain()\nPY\nprintf 'done\\n'",
  "cat <<'JSON'\n{\"enabled\": true, \"count\": 2}\nJSON",
  "python3 -c \"import sys; print(sys.version)\" && node -e 'console.log(\"ok\")'",
  "python <<PY\n# still highlighted while streaming\nprint('partial')\n",
]

for (const [index, command] of EXAMPLES.entries()) {
  test(`example ${index + 1}: highlighting preserves every source character`, () => {
    const segments = tokenizeCommand(command)
    assert.equal(segments.map(segment => segment.text).join(''), command)
    const tokens = segments.flatMap(segment => flattenTokens(segment.tokens))
    assert.equal(tokens.map(token => token.text).join(''), command)
  })
}

test('Python heredoc uses Python grammar while the outer command remains Bash', () => {
  const segments = tokenizeCommand(EXAMPLES[1])
  const python = segments.find(segment => segment.language === 'python')
  assert.ok(python?.embedded)
  const tokens = flattenTokens(python.tokens)
  assert.ok(tokens.some(token => token.text === 'def' && token.types.includes('keyword')))
  assert.ok(tokens.some(token => token.text === 'print' && token.types.includes('keyword')))
  assert.equal(segments.at(-1).language, 'bash')
})

test('quoted delimiter and conventional delimiter both select embedded languages', () => {
  assert.deepEqual(splitCommand(EXAMPLES[1]).map(segment => segment.language), ['bash', 'python', 'bash'])
  assert.deepEqual(splitCommand(EXAMPLES[2]).map(segment => segment.language), ['bash', 'json', 'bash'])
})

test('dash heredoc accepts a tab-indented terminator and strips nothing from display', () => {
  const command = "python <<-PY\n\tif True:\n\t\tprint('ok')\n\tPY\necho done"
  const segments = splitCommand(command)
  assert.equal(segments.map(segment => segment.text).join(''), command)
  assert.equal(segments[1].language, 'python')
  assert.equal(segments[2].text, '\tPY\necho done')
})

test('ordinary heredoc does not accept an indented terminator', () => {
  const command = "python <<PY\nprint('ok')\n  PY"
  const segments = splitCommand(command)
  assert.equal(segments.length, 2)
  assert.equal(segments[1].text, "print('ok')\n  PY")
})

test('here-strings are not mistaken for heredocs', () => {
  const command = "python -c 'print(1)' <<< ignored"
  assert.equal(splitCommand(command).filter(segment => segment.embedded).length, 1)
  assert.equal(splitCommand(command).map(segment => segment.text).join(''), command)
})

test('inline Python and JavaScript receive their own grammars', () => {
  const segments = tokenizeCommand(EXAMPLES[3])
  const python = segments.find(segment => segment.language === 'python')
  const javascript = segments.find(segment => segment.language === 'javascript')
  assert.ok(flattenTokens(python.tokens).some(token => token.text === 'import' && token.types.includes('keyword')))
  assert.ok(flattenTokens(javascript.tokens).some(token => token.text === 'log' && token.types.includes('function')))
})

test('unknown heredoc bodies remain Bash instead of guessing a language', () => {
  const command = "cat <<'EOF'\nnode -e 'this is literal text'\nEOF"
  const segments = splitCommand(command)
  assert.ok(segments.every(segment => segment.language === 'bash'))
  assert.equal(segments.filter(segment => segment.embedded).length, 0)
  assert.equal(segments.map(segment => segment.text).join(''), command)
})

test('heredoc markers inside quoted inline code do not capture following commands', () => {
  const command = "python -c 'print(\"<<PY\")'\necho after\nprintf 'shell after'"
  const segments = splitCommand(command)
  assert.deepEqual(segments.map(segment => segment.language), ['bash', 'python', 'bash'])
  assert.equal(segments.at(-1).text, "'\necho after\nprintf 'shell after'")
  assert.equal(segments.map(segment => segment.text).join(''), command)
})

test('heredoc markers inside Shell comments are ignored', () => {
  const command = "# python <<PY\necho after"
  assert.deepEqual(splitCommand(command).map(segment => segment.language), ['bash'])
  assert.equal(splitCommand(command)[0].text, command)
})

test('inline interpreter names inside quotes or comments are ignored', () => {
  const command = "printf 'python -c \\\"not code\\\"'\n# node -e 'not code'\nnode -e 'console.log(1)'"
  const segments = splitCommand(command)
  assert.equal(segments.filter(segment => segment.embedded).length, 1)
  assert.equal(segments.find(segment => segment.embedded).language, 'javascript')
  assert.equal(segments.map(segment => segment.text).join(''), command)
})

test('explicit Fish inline scripts highlight fish keywords, builtins, options and variables', () => {
  const command = "fish -c 'set -l names one two; for name in $names; string upper $name; end' && printf done"
  const segments = tokenizeCommand(command)
  assert.deepEqual(segments.map(segment => segment.language), ['bash', 'fish', 'bash'])
  assert.equal(segments.map(segment => segment.text).join(''), command)
  const tokens = flattenTokens(segments[1].tokens)
  assert.ok(tokens.some(token => token.text === 'set' && token.types.includes('builtin')))
  assert.ok(tokens.some(token => token.text === '-l' && token.types.includes('parameter')))
  assert.ok(tokens.some(token => token.text === 'for' && token.types.includes('keyword')))
  assert.ok(tokens.some(token => token.text === 'end' && token.types.includes('keyword')))
  assert.ok(tokens.some(token => token.text === '$names' && token.types.includes('variable')))
})

test('PowerShell inline scripts support pwsh.exe, options and case-insensitive Command', () => {
  const command = "pwsh.exe -NoProfile -Command '$items = Get-ChildItem -Path $HOME | Where-Object { $_.PSIsContainer }; $items | Select-Object -First 3 Name'"
  const segments = tokenizeCommand(command)
  assert.deepEqual(segments.map(segment => segment.language), ['bash', 'powershell', 'bash'])
  assert.equal(segments.map(segment => segment.text).join(''), command)
  const tokens = flattenTokens(segments[1].tokens)
  assert.ok(tokens.some(token => token.text === 'Get-ChildItem' && token.types.includes('function')))
  assert.ok(tokens.some(token => token.text === '-Path' && token.types.includes('parameter')))
  assert.ok(tokens.some(token => token.text === '-First' && token.types.includes('parameter')))
  assert.ok(tokens.some(token => token.text === '$HOME' && token.types.includes('variable')))
  assert.ok(tokens.some(token => token.text === '$_' && token.types.includes('variable')))
})

test('Fish and PowerShell heredocs use explicit interpreters and preserve following Shell', () => {
  const command = "fish <<'FISH'\nset -l who world\necho Hello $who\nFISH\npwsh -NoProfile -Command - <<'PS1'\n$PSVersionTable.PSVersion\nPS1\nprintf done"
  const segments = tokenizeCommand(command)
  assert.deepEqual(segments.map(segment => segment.language), ['bash', 'fish', 'bash', 'powershell', 'bash'])
  assert.equal(segments.map(segment => segment.text).join(''), command)
  assert.ok(flattenTokens(segments[3].tokens).some(token => token.text === '$PSVersionTable' && token.types.includes('variable')))
})

test('PowerShell named parameters do not hide comparison operators', () => {
  const segments = tokenizeCommand("powershell -c 'if ($count -ge 2) { Write-Output -InputObject $count }'")
  const tokens = flattenTokens(segments[1].tokens)
  assert.ok(tokens.some(token => token.text === '-ge' && token.types.includes('operator')))
  assert.ok(tokens.some(token => token.text === '-InputObject' && token.types.includes('parameter')))
})

test('PowerShell text in quotes and comments is not treated as an inline interpreter', () => {
  const command = "printf 'pwsh -c \\\"not code\\\"'\n# powershell -Command 'not code'"
  const segments = splitCommand(command)
  assert.equal(segments.filter(segment => segment.embedded).length, 0)
  assert.equal(segments.map(segment => segment.text).join(''), command)
})
