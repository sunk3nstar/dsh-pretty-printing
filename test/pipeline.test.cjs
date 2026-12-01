const test = require('node:test')
const assert = require('node:assert/strict')
const { tokenizeCommand, flattenTokens } = require('../src/highlight.cjs')
const { pipelineBreaks, splitPipelineTokens } = require('../src/pipeline.cjs')

function textOf(lines) {
  return lines.flatMap(line => flattenTokens(line.tokens)).map(token => token.text).join('')
}

test('top-level Bash pipelines split before pipes and preserve every source character', () => {
  const segment = tokenizeCommand("find . -name '*.js' | xargs grep TODO | sort | head -20")[0]
  const lines = splitPipelineTokens(segment)
  assert.equal(lines.length, 4)
  assert.equal(textOf(lines), segment.text)
  assert.ok(lines[0].tokens.length > 0)
  assert.deepEqual(lines.map(line => line.continuation), [false, true, true, true])
  assert.equal(flattenTokens(lines[1].tokens)[0].text, '|')
})

test('pipes inside quotes, substitutions and groups are not top-level breakpoints', () => {
  const command = 'printf "a|b" | tee >(grep x) | cat # ignored | pipe'
  assert.deepEqual(pipelineBreaks(command, 'bash'), [command.indexOf('| tee'), command.indexOf('| cat')])
  assert.equal(pipelineBreaks('printf "unterminated | pipe', 'bash').length, 0)
  assert.equal(pipelineBreaks('printf $(printf a | cat)', 'bash').length, 0)
  assert.equal(pipelineBreaks('{ printf a | cat; }', 'bash').length, 0)
})

test('logical OR is retained while Bash pipe-stderr is formatted', () => {
  assert.deepEqual(pipelineBreaks('false || printf fallback', 'bash'), [])
  assert.deepEqual(pipelineBreaks('command |& tee log', 'bash'), [8])
})

test('PowerShell script blocks and double-pipe control flow stay intact', () => {
  const command = "pwsh -NoProfile -Command 'Get-ChildItem | Where-Object { $_.Name | Select-Object -First 1 } | Select-Object Name'"
  const powershell = tokenizeCommand(command).find(segment => segment.language === 'powershell')
  const lines = splitPipelineTokens(powershell)
  assert.equal(lines.length, 3)
  assert.equal(textOf(lines), powershell.text)
  assert.equal(pipelineBreaks('Get-Item missing || Write-Output fallback', 'powershell').length, 0)
  assert.equal(pipelineBreaks('Write-Output "a|b"', 'powershell').length, 0)
})

test('PowerShell quoted escapes and block comments do not expose pipes', () => {
  assert.equal(pipelineBreaks('Write-Output "a`|b" | Write-Output c', 'powershell').length, 1)
  assert.equal(pipelineBreaks("Write-Output 'a''|b' | Write-Output c", 'powershell').length, 1)
  assert.equal(pipelineBreaks('<# a | b #> Write-Output a | Write-Output b', 'powershell').length, 1)
})

test('Fish pipelines split without breaking command substitutions', () => {
  const fish = tokenizeCommand("fish -c 'set items (printf a | string split x); printf %s $items | string upper | read result'")
    .find(segment => segment.language === 'fish')
  const lines = splitPipelineTokens(fish)
  assert.equal(lines.length, 3)
  assert.equal(textOf(lines), fish.text)
})

test('unknown heredoc bodies retain literal layout', () => {
  const literal = tokenizeCommand("cat <<'EOF'\na | b | c\nEOF").find(segment => segment.literal)
  assert.equal(splitPipelineTokens(literal).length, 1)
})

test('unclosed structures and PowerShell here-strings fall back to original layout', () => {
  assert.equal(pipelineBreaks('printf ok | cat; printf "unterminated', 'bash').length, 0)
  assert.equal(pipelineBreaks('printf ok | cat; printf $(unclosed', 'bash').length, 0)
  assert.equal(pipelineBreaks('Write-Output ok | Write-Output ok; $text = @"\na | b\n"@', 'powershell').length, 0)
})

test('logical AND, OR and semicolon never create pipeline lines', () => {
  assert.equal(pipelineBreaks('printf a && printf b || printf c; printf d', 'bash').length, 0)
})
