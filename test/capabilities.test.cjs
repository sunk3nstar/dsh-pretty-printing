const test = require('node:test')
const assert = require('node:assert/strict')
const { normalizeCapabilities, effectiveEngine, effectiveEnabled, engineAvailable, hasAvailableEngine, pythonTool } = require('../src/capabilities.cjs')

test('capabilities normalize to strict booleans', () => {
  assert.deepEqual(normalizeCapabilities(undefined), { fishIndent: false, ruff: false, black: false })
  assert.deepEqual(normalizeCapabilities({ fishIndent: true, ruff: 'yes', black: 1 }), { fishIndent: true, ruff: false, black: false })
})

test('fish falls back to tree-sitter only when the Host lacks fish_indent', () => {
  const missing = { fishIndent: false, ruff: false, black: false }
  assert.equal(effectiveEngine('fish', 'fish-indent', missing), 'tree-sitter')
  assert.equal(effectiveEngine('fish', 'fish-indent', { fishIndent: true, ruff: false, black: false }), 'fish-indent')
  assert.equal(effectiveEngine('fish', 'fish-indent', null), 'fish-indent')
  assert.equal(effectiveEngine('fish', 'tree-sitter', missing), 'tree-sitter')
  assert.equal(effectiveEngine('bash', 'sh-syntax', missing), 'sh-syntax')
  assert.equal(effectiveEngine('python', 'ruff', missing), 'ruff')
})

test('python tool reflects the resolved candidate chain', () => {
  assert.equal(pythonTool(null), 'ruff')
  assert.equal(pythonTool({ fishIndent: false, ruff: true, black: true }), 'ruff')
  assert.equal(pythonTool({ fishIndent: false, ruff: false, black: true }), 'black')
  assert.equal(pythonTool({ fishIndent: false, ruff: false, black: false }), null)
})

test('engine availability separates host tools from bundled engines', () => {
  const missing = { fishIndent: false, ruff: false, black: false }
  assert.equal(engineAvailable('fish', 'fish-indent', missing), false)
  assert.equal(engineAvailable('fish', 'tree-sitter', missing), true)
  assert.equal(engineAvailable('python', 'ruff', missing), false)
  assert.equal(engineAvailable('python', 'ruff', { fishIndent: false, ruff: false, black: true }), true)
  assert.equal(engineAvailable('bash', 'sh-syntax', missing), true)
  assert.equal(engineAvailable('javascript', 'prettier', missing), true)
  assert.equal(engineAvailable('python', 'ruff', null), true)
})

test('languages without any available engine default to disabled', () => {
  const missing = { fishIndent: false, ruff: false, black: false }
  assert.equal(hasAvailableEngine('python', missing), false)
  assert.equal(hasAvailableEngine('fish', missing), true)
  assert.equal(hasAvailableEngine('bash', missing), true)
  assert.equal(effectiveEnabled('python', true, missing), false)
  assert.equal(effectiveEnabled('python', true, { fishIndent: false, ruff: true, black: false }), true)
  assert.equal(effectiveEnabled('python', false, { fishIndent: false, ruff: true, black: false }), false)
  assert.equal(effectiveEnabled('python', true, null), true)
  assert.equal(effectiveEnabled('fish', true, missing), true)
})