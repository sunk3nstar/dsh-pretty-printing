import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn as spawnProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { Context } from '@deepseek-ai/cordis'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'
import Service from '../typert-workspace/packages/pretty-printing/lib/host/host.js'

function spawnForTest(spec) {
  const child = spawnProcess(spec.argv[0], spec.argv.slice(1), {
    cwd: spec.cwd,
    env: spec.env,
    shell: false,
    signal: spec.signal,
  })
  let stdout = ''
  let stderr = ''
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  child.stdout.on('data', chunk => { stdout += chunk })
  child.stderr.on('data', chunk => { stderr += chunk })
  const done = new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (exitCode, signal) => resolve({ exitCode, signal }))
  })
  child.stdin.end(spec.stdio.stdin.data)
  return {
    done,
    collected: {
      stdout: { readFrom: () => ({ text: stdout, lossy: Buffer.byteLength(stdout) > spec.stdio.stdout.maxBytes }) },
      stderr: { readFrom: () => ({ text: stderr, lossy: Buffer.byteLength(stderr) > spec.stdio.stderr.maxBytes }) },
    },
  }
}

function serviceContext() {
  const ctx = new Context()
  ctx.provide('subprocess')
  ctx.provide('workingDirectory')
  ctx.set('subprocess', { resolveExecutable: async name => `/usr/bin/${name}`, spawn: spawnForTest })
  ctx.set('workingDirectory', { defaultDirectory: process.cwd() })
  return ctx
}

const DEFAULT_CONFIG = {
  bash: { enabled: true, engine: 'sh-syntax' },
  fish: { enabled: true, engine: 'fish-indent' },
  powershell: { enabled: true, engine: 'prettier' },
  javascript: { enabled: true, engine: 'prettier' },
  python: { enabled: true, engine: 'ruff' },
}

test('Host Remote markers and volatile config sections cover every language', () => {
  const service = new Service(serviceContext(), DEFAULT_CONFIG)
  assert.deepEqual(remoteMethods(service).map(method => method.method), ['preferences', 'capabilities', 'formatFish', 'formatPython'])
  assert.deepEqual(Object.values(Service.Config.dict).map(section => section.meta.volatile), [true, true, true, true, true])
  const configured = Service.Config({ powershell: { enabled: false, engine: 'tree-sitter' }, python: { enabled: false } })
  assert.equal(configured.bash.get().enabled, true)
  assert.equal(configured.fish.get().engine, 'fish-indent')
  assert.deepEqual(configured.powershell.get(), { enabled: false, engine: 'tree-sitter' })
  assert.deepEqual(configured.javascript.get(), { enabled: true, engine: 'prettier' })
  assert.deepEqual(configured.python.get(), { enabled: false, engine: 'ruff' })
  assert.deepEqual(new Service(serviceContext(), configured).preferences(), {
    bash: { enabled: true, engine: 'sh-syntax' },
    fish: { enabled: true, engine: 'fish-indent' },
    powershell: { enabled: false, engine: 'tree-sitter' },
    javascript: { enabled: true, engine: 'prettier' },
    python: { enabled: false, engine: 'ruff' },
  })
})

test('capabilities probe reports which host formatters are installed', async () => {
  const service = new Service(serviceContext(), DEFAULT_CONFIG)
  assert.deepEqual(await service.capabilities(), { fishIndent: true, ruff: true, black: true })
  const ctx = new Context()
  ctx.provide('subprocess')
  ctx.provide('workingDirectory')
  ctx.set('subprocess', {
    resolveExecutable: async name => {
      if (name === 'fish_indent' || name === 'ruff') throw new Error('missing')
      return `/usr/bin/${name}`
    },
    spawn: spawnForTest,
  })
  ctx.set('workingDirectory', { defaultDirectory: process.cwd() })
  const partial = new Service(ctx, DEFAULT_CONFIG)
  assert.deepEqual(await partial.capabilities(), { fishIndent: false, ruff: false, black: true })
})

test('real fish_indent formats without executing source', { skip: !existsSync('/usr/bin/fish_indent') }, async () => {
  const service = new Service(serviceContext(), DEFAULT_CONFIG)
  const result = await service.formatFish({ text: 'if true\necho ok|string upper\nend' })
  assert.equal(result.status, 'ok')
  assert.ok(result.text.includes('if true\n'))
  assert.ok(result.text.includes('echo ok | string upper'))
  assert.ok(result.text.includes('end'))
})

test('real ruff or black formats Python without executing source', { skip: !existsSync('/usr/bin/ruff') && !existsSync('/usr/bin/black') }, async () => {
  const service = new Service(serviceContext(), DEFAULT_CONFIG)
  const result = await service.formatPython({ text: 'x={1:2,3:4}\nprint( x[1] )' })
  assert.equal(result.status, 'ok')
  assert.ok(result.text.includes('print(x[1])'))
})