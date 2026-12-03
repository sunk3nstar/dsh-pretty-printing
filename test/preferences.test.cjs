const test = require('node:test')
const assert = require('node:assert/strict')
const { DEFAULT_PREFERENCES, normalizePreferences } = require('../src/preferences.cjs')
const { createFormatters } = require('../src/formatters.cjs')
const { resolveSegmentLayout } = require('../src/segment-layout.cjs')
const { tokenizeCommand } = require('../src/highlight.cjs')

test('preferences default to every supported language and its full formatter', () => {
  assert.deepEqual(normalizePreferences(undefined), DEFAULT_PREFERENCES)
})

test('partial preferences preserve other defaults and reject unknown engines', () => {
  assert.deepEqual(normalizePreferences({
    bash: { enabled: false, engine: 'tree-sitter' },
    fish: { engine: 'not-a-formatter' },
    powershell: { enabled: false },
    javascript: { engine: 'tree-sitter' },
    python: { enabled: false, engine: 'black' },
  }), {
    bash: { enabled: false, engine: 'tree-sitter' },
    fish: { enabled: true, engine: 'fish-indent' },
    powershell: { enabled: false, engine: 'prettier' },
    javascript: { enabled: true, engine: 'prettier' },
    python: { enabled: false, engine: 'ruff' },
  })
})

test('Tree-sitter engine bypasses dedicated formatters', async () => {
  let called = false
  const format = createFormatters({
    bashProcessor: async () => { called = true },
    prettierFormat: async () => { called = true },
    powershellPlugin: {},
  })
  assert.equal(await format({ language: 'bash', text: 'echo ok' }, null, null, undefined, 'tree-sitter'), null)
  assert.equal(await format({ language: 'powershell', text: 'Write-Output ok' }, null, null, undefined, 'tree-sitter'), null)
  assert.equal(await format({ language: 'fish', text: 'echo ok' }, async () => { called = true }, null, undefined, 'tree-sitter'), null)
  assert.equal(called, false)
})

test('disabled languages retain original tokens without formatting or parsing', async () => {
  const segment = tokenizeCommand('printf a | cat')[0]
  const result = await resolveSegmentLayout(segment,
    async () => { throw new Error('formatter must not run') },
    async () => { throw new Error('parser must not run') },
    false)
  assert.equal(result.segment, segment)
  assert.deepEqual(result.breaks, [])
  assert.equal(result.formatterApplied, false)
})
