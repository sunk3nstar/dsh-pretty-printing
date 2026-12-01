const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const TreeSitter = require('web-tree-sitter')
const { cstBreaks } = require('../src/cst-core.cjs')
const { tokenizeCommand, flattenTokens } = require('../src/highlight.cjs')
const { splitLayoutTokens } = require('../src/pipeline.cjs')

const Parser = TreeSitter.Parser ?? TreeSitter
const Language = TreeSitter.Language ?? Parser.Language
const parsers = new Map()

test.before(async () => {
  await Parser.init({ wasmBinary: fs.readFileSync(require.resolve('web-tree-sitter/web-tree-sitter.wasm')) })
  const sources = {
    bash: 'tree-sitter-bash/tree-sitter-bash.wasm',
    fish: '@esdmr/tree-sitter-fish',
    powershell: '@lumis-sh/wasm-powershell/tree-sitter-powershell.wasm',
  }
  for (const [name, source] of Object.entries(sources)) {
    const language = await Language.load(new Uint8Array(fs.readFileSync(require.resolve(source))))
    const parser = new Parser()
    parser.setLanguage(language)
    parsers.set(name, parser)
  }
})

function parseBreaks(text, language) {
  const tree = parsers.get(language).parse(text)
  try {
    return cstBreaks(tree, text, language)
  } finally {
    tree.delete()
  }
}

test('Bash CST distinguishes pipeline, conditional and sequence breakpoints', () => {
  const command = 'pnpm install && pnpm test | tee test.log || echo failed; git status'
  const breaks = parseBreaks(command, 'bash')
  assert.deepEqual(breaks.map(item => item.kind), ['control', 'pipeline', 'control', 'sequence'])
  const segment = tokenizeCommand(command)[0]
  const lines = splitLayoutTokens(segment, breaks)
  assert.deepEqual(lines.map(line => line.indent), [0, 1, 2, 1, 0])
  assert.equal(lines.flatMap(line => flattenTokens(line.tokens)).map(token => token.text).join(''), command)
})

test('PowerShell CST excludes script-block pipelines and retains top-level chains', () => {
  const command = 'Get-ChildItem | Where-Object { $_ | Select-Object Name } | Select-Object Name && Write-Output ok; Write-Output done'
  const breaks = parseBreaks(command, 'powershell')
  assert.deepEqual(breaks.map(item => item.operator), ['|', '|', '&&', ';'])
  assert.equal(breaks.filter(item => item.kind === 'pipeline').length, 2)
})

test('Fish CST accepts its harmless EOF semicolon while formatting valid operators', () => {
  const command = 'echo a | string upper && echo b; echo c'
  const breaks = parseBreaks(command, 'fish')
  assert.deepEqual(breaks.map(item => item.kind), ['pipeline', 'control', 'sequence'])
})

test('nested Bash substitutions, groups and case statements do not leak operators', () => {
  assert.deepEqual(parseBreaks('printf $(echo a | cat)', 'bash'), [])
  assert.deepEqual(parseBreaks('{ echo a | cat; }', 'bash'), [])
  assert.deepEqual(parseBreaks('case "$1" in a) echo a | cat ;; esac', 'bash'), [])
})

test('significant parse errors fall back instead of inventing layout', () => {
  assert.equal(parseBreaks('printf ok | cat; printf "unterminated', 'bash'), null)
  assert.equal(parseBreaks('Write-Output ok | Write-Output ok; if ($true) {', 'powershell'), null)
})

test('Tree-sitter JavaScript offsets preserve Unicode command text', () => {
  const command = "printf '你好' | cat && printf '完成'; printf '结束'"
  const breaks = parseBreaks(command, 'bash')
  assert.deepEqual(breaks.map(item => item.offset), [command.indexOf('|'), command.indexOf('&&'), command.indexOf("printf '结束'")])
  const lines = splitLayoutTokens(tokenizeCommand(command)[0], breaks)
  assert.equal(lines.flatMap(line => flattenTokens(line.tokens)).map(token => token.text).join(''), command)
})

test('all three grammars distinguish conditional control connectors', () => {
  for (const [language, command, expected] of [
    ['bash', 'printf a && printf b || printf c', ['&&', '||']],
    ['fish', 'echo a && echo b', ['&&']],
    ['fish', 'echo a || echo b', ['||']],
    ['powershell', 'Write-Output a && Write-Output b || Write-Output c', ['&&', '||']],
  ]) {
    assert.deepEqual(parseBreaks(command, language).map(item => item.operator), expected)
  }
})

test('Fish mixed conditional grammar errors use the conservative fallback', () => {
  assert.equal(parseBreaks('echo a && echo b || echo c', 'fish'), null)
})

test('operators adjacent to manual newlines do not create duplicate display lines', () => {
  const command = 'printf a |\n  cat &&\n  printf b;\nprintf c'
  assert.deepEqual(parseBreaks(command, 'bash'), [])
  assert.deepEqual(parseBreaks('Write-Output a\n  | Write-Output b', 'powershell'), [])
})
