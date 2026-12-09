const test = require('node:test')
const assert = require('node:assert/strict')
const { palette, paletteStyle, REQUIRED_ROLES } = require('../src/palette.cjs')

test('palette supplies every semantic role exactly as a configurable CSS color', () => {
  for (const role of REQUIRED_ROLES) {
    assert.equal(typeof palette[role], 'string', role)
    assert.ok(palette[role].trim() !== '', role)
  }
  assert.equal(Object.keys(palette).length, REQUIRED_ROLES.length)
})

test('palette style exposes one independent CSS variable per role', () => {
  const css = paletteStyle()
  for (const role of REQUIRED_ROLES) assert.ok(css.includes(`--dsh-sh-palette-${role}:`), role)
  assert.ok(css.includes(palette['shell-command']))
})

test('palette variables cover both the tool card and the approval detail surface', () => {
  assert.ok(paletteStyle().startsWith('.dsh-sh-card,.dsh-sh-approval{'))
})

test('invalid palettes fail at build/test time instead of losing a role silently', () => {
  assert.throws(() => paletteStyle({ ...palette, 'shell-path': '' }), /shell-path/)
})

test('every syntax role prefers Shiki and retains an independent DSW fallback', () => {
  for (const role of REQUIRED_ROLES) {
    assert.ok(palette[role].startsWith('var(--shiki-token-'), `${role}: ${palette[role]}`)
    assert.ok(palette[role].includes('var(--dsw-alias-'), `${role}: ${palette[role]}`)
  }
})

test('shell roles use syntax semantics rather than UI status semantics', () => {
  assert.ok(palette['shell-command'].startsWith('var(--shiki-token-function,'))
  assert.ok(palette['shell-subcommand'].startsWith('var(--shiki-token-keyword,'))
  assert.ok(palette['shell-option'].startsWith('var(--shiki-token-parameter,'))
  assert.ok(palette['shell-path'].startsWith('var(--shiki-token-link,'))
  assert.ok(palette['shell-operator'].startsWith('var(--shiki-token-punctuation,'))
})
