const test = require('node:test')
const assert = require('node:assert/strict')
const { formatApprovalJson, splitApprovalTitle } = require('../src/approval-title.cjs')

const ARGS = { action: 'install_bundle', target: 'link:/home/admin/demo', enabled: true }
const ARGS_RAW = JSON.stringify(ARGS)
const JUSTIFICATION = `plugin_manager ${ARGS_RAW}. Profile changes persist across sessions; installed Host code runs outside the workspace sandbox.`
const ZH_TITLE = `允许本次操作使用 danger-full-access 权限：${JUSTIFICATION}`
const EN_TITLE = `Allow this operation with danger-full-access permissions: ${JUSTIFICATION}`

test('formatApprovalJson pretty-prints args with a two-space indent', () => {
  assert.equal(formatApprovalJson(ARGS_RAW), JSON.stringify(ARGS, null, 2))
  assert.ok(formatApprovalJson(ARGS_RAW).includes('\n  "action": "install_bundle"'))
})

test('formatApprovalJson returns null for malformed or non-string args', () => {
  assert.equal(formatApprovalJson('not json'), null)
  assert.equal(formatApprovalJson(undefined), null)
  assert.equal(formatApprovalJson(42), null)
})

test('splitApprovalTitle separates the natural-language parts from the JSON in any locale', () => {
  for (const title of [ZH_TITLE, EN_TITLE]) {
    const parts = splitApprovalTitle(title, ARGS_RAW)
    assert.equal(parts.json, JSON.stringify(ARGS, null, 2))
    assert.ok(parts.prefix.endsWith('plugin_manager'))
    assert.equal(parts.suffix, 'Profile changes persist across sessions; installed Host code runs outside the workspace sandbox.')
    assert.ok(!parts.suffix.startsWith('.'))
  }
  assert.equal(splitApprovalTitle(ZH_TITLE, ARGS_RAW).prefix, '允许本次操作使用 danger-full-access 权限：plugin_manager')
  assert.equal(splitApprovalTitle(EN_TITLE, ARGS_RAW).prefix, 'Allow this operation with danger-full-access permissions: plugin_manager')
})

test('splitApprovalTitle returns null when the title does not embed these args', () => {
  assert.equal(splitApprovalTitle('允许本次操作使用 danger-full-access 权限：something else', ARGS_RAW), null)
  assert.equal(splitApprovalTitle(ZH_TITLE, 'not json'), null)
  assert.equal(splitApprovalTitle(ZH_TITLE, '{"action":"remove_bundle"}'), null)
  assert.equal(splitApprovalTitle(undefined, ARGS_RAW), null)
  assert.equal(splitApprovalTitle(ZH_TITLE, undefined), null)
})

test('splitApprovalTitle tolerates an empty natural-language suffix', () => {
  const title = `prefix plugin_manager ${ARGS_RAW}`
  const parts = splitApprovalTitle(title, ARGS_RAW)
  assert.equal(parts.prefix, 'prefix plugin_manager')
  assert.equal(parts.suffix, '')
})