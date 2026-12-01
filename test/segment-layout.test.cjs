const test = require('node:test')
const assert = require('node:assert/strict')
const { resolveSegmentLayout } = require('../src/segment-layout.cjs')
const { tokenizeCommand, flattenTokens } = require('../src/highlight.cjs')

test('formatter output is retokenized and parsed as the display source', async () => {
  const original = tokenizeCommand('printf a | cat')[0]
  const formatted = 'printf a\n  | cat'
  const parsed = []
  const result = await resolveSegmentLayout(original, async () => formatted, async text => {
    parsed.push(text)
    return []
  })
  assert.equal(result.segment.text, formatted)
  assert.equal(result.formatterApplied, true)
  assert.deepEqual(parsed, [formatted])
  assert.equal(flattenTokens(result.segment.tokens).map(token => token.text).join(''), formatted)
  assert.notEqual(result.segment.text, original.text)
})

test('formatter failure preserves the original segment and parser fallback status', async () => {
  const original = tokenizeCommand('printf a | cat')[0]
  const result = await resolveSegmentLayout(original, async () => null, async () => null)
  assert.equal(result.segment, original)
  assert.equal(result.breaks, null)
  assert.equal(result.formatterApplied, false)
})

test('running commands can skip formatters while retaining CST layout', async () => {
  const original = tokenizeCommand('printf a | cat')[0]
  let formatterCalled = false
  const result = await resolveSegmentLayout(original, null, async () => [{ offset: 9, kind: 'pipeline' }])
  assert.equal(formatterCalled, false)
  assert.equal(result.breaks.length, 1)
  assert.equal(result.segment, original)
})

test('literal heredoc bodies never reach a formatter', async () => {
  const literal = tokenizeCommand("cat <<'EOF'\na | b\nEOF").find(segment => segment.literal)
  const result = await resolveSegmentLayout(literal, async () => { throw new Error('must not run') })
  assert.equal(result.segment, literal)
  assert.deepEqual(result.breaks, [])
})
