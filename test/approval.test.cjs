const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { approvalRoot, approvalCommandOf, approvalDisplay } = require('../src/approval.cjs')

const source = fs.readFileSync(new URL('../src/client.js', `file://${__filename}`), 'utf8')
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', `file://${__filename}`), 'utf8'))

function snapshot(...roots) {
  return { nodes: new Map(roots.map((root, index) => [`n${index}`, { kind: 'tool-call', data: { root } }])) }
}

test('approvalRoot correlates the started call by callId and skips settled nodes', () => {
  const started = { callId: 'c1', name: 'bash', argsRaw: '{"command":"ls"}', phase: 'start' }
  const settled = { kind: 'result', callId: 'c1', call: { name: 'bash', argsRaw: '{"command":"ls"}' } }
  const other = { callId: 'c2', name: 'bash', argsRaw: '{"command":"pwd"}', phase: 'start' }
  assert.equal(approvalRoot(snapshot(settled, other, started), 'c1'), started)
  assert.equal(approvalRoot(snapshot(settled, other), 'c1'), undefined)
  assert.equal(approvalRoot({ nodes: new Map([['x', { kind: 'text', data: {} }]]) }, 'c1'), undefined)
  assert.equal(approvalRoot({ nodes: new Map() }, 'c1'), undefined)
})

test('approvalCommandOf mirrors the native extraction for bash, terminal_send and other tools', () => {
  assert.deepEqual(approvalCommandOf({ name: 'bash', argsRaw: '{"command":"ls -la"}' }), { name: 'bash', command: 'ls -la' })
  assert.deepEqual(approvalCommandOf({ name: 'terminal_send', argsRaw: '{"text":"vim file\\n"}' }), { name: 'terminal_send', command: 'vim file\n' })
  assert.deepEqual(approvalCommandOf({ name: 'custom_tool', argsRaw: '{"command":"echo hi"}' }), { name: 'custom_tool', command: 'echo hi' })
  assert.equal(approvalCommandOf({ name: 'bash', argsRaw: '{"command":""}' }), null)
  assert.equal(approvalCommandOf({ name: 'bash', argsRaw: '{"command":42}' }), null)
  assert.equal(approvalCommandOf({ name: 'bash', argsRaw: '{}' }), null)
  assert.equal(approvalCommandOf({ name: 'bash', argsRaw: 'not json' }), null)
  assert.equal(approvalCommandOf({ name: 'bash', argsRaw: 'null' }), null)
  assert.equal(approvalCommandOf(undefined), null)
})

test('approvalDisplay routes only bash through the pipeline and never swallows other details', () => {
  assert.equal(approvalDisplay(null), 'none')
  assert.equal(approvalDisplay({ name: 'bash', command: 'ls' }), 'pipeline')
  assert.equal(approvalDisplay({ name: 'terminal_send', command: 'x' }), 'raw')
  assert.equal(approvalDisplay({ name: 'custom_tool', command: 'x' }), 'raw')
})

test('approval detail registration shadows the native renderer at priority -1', () => {
  assert.ok(source.includes("ctx.slots.inject('conversation.approval.detail'"))
  assert.ok(source.includes("name: 'conversation.approval.detail', locale: NS, priority: -1"))
})

test('approval card auto-applies preferences with no format button and no new settings', () => {
  assert.ok(source.includes('const model = React.useMemo(() => ({ command, running: false }), [command])'))
  assert.ok(source.includes("useCopyCommand(model, t, 'copyOriginal')"))
  assert.ok(source.includes("copyOriginal: 'Copy original'"))
  assert.ok(source.includes("copyOriginal: '复制原文'"))
  assert.ok(!source.includes('approvalFormatButton'))
})

test('approval styles reuse the host code axis and the copy button keeps the original command', () => {
  assert.ok(source.includes('.dsh-sh-terminal,.dsh-sh-generic,.dsh-sh-approval{--dsh-sh-code-family'))
  assert.ok(source.includes('.dsh-sh-approval-actions{display:flex;justify-content:flex-end'))
  assert.ok(source.includes('navigator.clipboard.writeText(model.command)'))
})

test('approval command text follows the approval body-text size, not the compact tool-card code size', () => {
  assert.ok(source.includes('.dsh-sh-approval{min-width:0;--dsh-sh-code-size:var(--dsh-content-font-size-secondary,13px);--dsh-sh-code-line-height:calc(20px + var(--dsh-content-font-delta,0px))}'))
})

test('client inject waits for the approval card and the conversation hook it consumes', () => {
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-approval'))
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'))
})

test('plugin_manager approvals intercept the composer chain and beautify the native card title', () => {
  assert.ok(source.includes("ctx.slots.inject('conversation.composer'"))
  assert.ok(source.includes("name: 'conversation.composer', priority: 0"))
  assert.ok(source.includes("pendingInteraction?.kind === 'approval' && pendingInteraction.toolName === 'plugin_manager'"))
  assert.ok(source.includes("renderFactorySlot('conversation.approval.card'"))
  assert.ok(source.includes('splitApprovalTitle(title, argsRaw)'))
})

test('plugin_manager approval title renders a formatted JSON block and wrapped prose', () => {
  assert.ok(source.includes('.dsh-sh-approval-json{margin:0;white-space:pre-wrap'))
  assert.ok(source.includes('.dsh-sh-approval-lead{white-space:pre-wrap;overflow-wrap:anywhere}'))
  assert.ok(source.includes('.dsh-sh-approval-note{white-space:pre-wrap;overflow-wrap:anywhere'))
})

test('approval support never registers a card factory or takes over decisions', () => {
  assert.ok(!source.includes("name: 'conversation.approval.card'"))
})

test('non-Bash approval details use the native text rendering without a pre wrapper', () => {
  assert.ok(source.includes("if (display === 'raw') return command"))
})
