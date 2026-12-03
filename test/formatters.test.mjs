import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { getProcessor } from 'sh-syntax'
import { format as prettierFormat } from 'prettier'
import powershellPlugin from 'prettier-plugin-powershell'
import babelPlugin from 'prettier/plugins/babel'
import estreePlugin from 'prettier/plugins/estree'

const require = createRequire(import.meta.url)
const { createFormatters, withoutTrailingNewlines } = require('../src/formatters.cjs')
const bashProcessor = getProcessor(fs.readFileSync(require.resolve('sh-syntax/main.wasm')))
const formatSegment = createFormatters({ bashProcessor, prettierFormat, powershellPlugin, babelPlugin, estreePlugin })

test('Bash formatter preserves comments and formats compound syntax without simplifying commands', async () => {
  const source = 'if true; then\necho ok|cat\nfi # comment'
  const formatted = await formatSegment({ language: 'bash', text: source })
  assert.ok(formatted.includes('then\n'))
  assert.ok(formatted.includes('# comment'))
  const twice = await formatSegment({ language: 'bash', text: formatted })
  assert.equal(twice, formatted)
})

test('Bash parse errors return null for CST fallback', async () => {
  assert.equal(await formatSegment({ language: 'bash', text: 'if true; then echo "unterminated' }), null)
})

test('PowerShell formatter wraps pipelines and preserves token casing and aliases', async () => {
  const source = '$items=Get-Item |Where-Object { $_.Name -eq $Name}| Select-Object Name,Length; If ($True) { ls }'
  const formatted = await formatSegment({ language: 'powershell', text: source })
  assert.ok(formatted.includes('| Where-Object'))
  assert.ok(formatted.includes('If ($True)'))
  assert.ok(formatted.includes('ls'))
  assert.ok(!formatted.includes('Get-ChildItem'))
  const twice = await formatSegment({ language: 'powershell', text: formatted })
  assert.equal(twice, formatted)
})

test('Fish Remote success is normalized and unavailable or failed responses fall back', async () => {
  const segment = { language: 'fish', text: 'echo ok' }
  const ok = await formatSegment(segment, async () => ({ ok: true, value: { status: 'ok', text: 'echo ok\n\n' } }))
  assert.equal(ok, 'echo ok')
  assert.equal(await formatSegment(segment, async () => ({ ok: true, value: { status: 'unavailable' } })), null)
  assert.equal(await formatSegment(segment, async () => { throw new Error('offline') }), null)
})

test('Fish formatter receives the React effect AbortSignal', async () => {
  const controller = new AbortController()
  let received
  await formatSegment({ language: 'fish', text: 'echo ok' }, async (request, signal) => {
    received = signal
    return { ok: true, value: { status: 'unavailable' } }
  }, undefined, controller.signal)
  assert.equal(received, controller.signal)
})

test('JavaScript formatter pretty-prints inline node scripts idempotently', async () => {
  const source = 'const x={a:1,b:2};if(x.a){console.log(x.b)}'
  const formatted = await formatSegment({ language: 'javascript', text: source })
  assert.ok(formatted.includes('const x = {'))
  assert.ok(formatted.includes('\n'))
  const twice = await formatSegment({ language: 'javascript', text: formatted })
  assert.equal(twice, formatted)
})

test('JavaScript parse errors return null for scanner fallback', async () => {
  assert.equal(await formatSegment({ language: 'javascript', text: 'const x = {' }), null)
})

test('Python Remote success is normalized and unavailable or failed responses fall back', async () => {
  const segment = { language: 'python', text: 'print(1)' }
  const ok = await formatSegment(segment, undefined, async () => ({ ok: true, value: { status: 'ok', text: 'print(1)\n\n' } }))
  assert.equal(ok, 'print(1)')
  assert.equal(await formatSegment(segment, undefined, async () => ({ ok: true, value: { status: 'unavailable' } })), null)
  assert.equal(await formatSegment(segment, undefined, async () => { throw new Error('offline') }), null)
})

test('Python formatter receives the React effect AbortSignal', async () => {
  const controller = new AbortController()
  let received
  await formatSegment({ language: 'python', text: 'print(1)' }, undefined, async (request, signal) => {
    received = signal
    return { ok: true, value: { status: 'unavailable' } }
  }, controller.signal)
  assert.equal(received, controller.signal)
})

test('formatter strips only trailing formatter newlines', () => {
  assert.equal(withoutTrailingNewlines('echo ok\r\n'), 'echo ok')
  assert.equal(withoutTrailingNewlines('echo ok\n\n'), 'echo ok')
  assert.equal(withoutTrailingNewlines('echo ok\nprintf done'), 'echo ok\nprintf done')
})
