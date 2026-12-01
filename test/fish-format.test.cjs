const test = require('node:test')
const assert = require('node:assert/strict')
const { createFishFormatter } = require('../typert-workspace/packages/pretty-printing/src/fish-format.cjs')

function fakeHandle(text, exitCode = 0, lossy = false) {
  return {
    done: Promise.resolve({ exitCode }),
    collected: { stdout: { readFrom: () => ({ text, lossy }) } },
  }
}

test('fish formatter uses a direct executable, stdin and bounded collected output', async () => {
  let spec
  const format = createFishFormatter({
    resolveExecutable: async name => `/usr/bin/${name}`,
    spawn: value => { spec = value; return fakeHandle('echo ok\n') },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('echo ok'), { status: 'ok', text: 'echo ok\n' })
  assert.deepEqual(spec.argv, ['/usr/bin/fish_indent'])
  assert.deepEqual(spec.stdio.stdin, { data: 'echo ok' })
  assert.equal(spec.stdio.stdout.maxBytes, 1000000)
  assert.equal(spec.cwd, '/workspace')
  assert.equal(spec.shell, undefined)
})

test('missing fish_indent is optional and never spawns', async () => {
  let spawned = false
  const format = createFishFormatter({
    resolveExecutable: async () => { throw new Error('not found') },
    spawn: () => { spawned = true },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('echo ok'), { status: 'unavailable' })
  assert.equal(spawned, false)
})

test('invalid syntax, oversized input and lossy output have explicit fallback statuses', async () => {
  const format = createFishFormatter({
    resolveExecutable: async () => '/usr/bin/fish_indent',
    spawn: () => fakeHandle('', 1),
    cwd: '/workspace',
  })
  assert.deepEqual(await format('if'), { status: 'invalid', reason: 'syntax' })
  assert.deepEqual(await format(''), { status: 'invalid', reason: 'input' })
  assert.deepEqual(await format('x'.repeat(200001)), { status: 'invalid', reason: 'input' })

  const lossy = createFishFormatter({
    resolveExecutable: async () => '/usr/bin/fish_indent',
    spawn: () => fakeHandle('partial', 0, true),
    cwd: '/workspace',
  })
  assert.deepEqual(await lossy('echo ok'), { status: 'failed', reason: 'output-too-large' })
})

test('an aborted Client effect never spawns after executable discovery', async () => {
  let spawned = false
  const controller = new AbortController()
  controller.abort()
  const format = createFishFormatter({
    resolveExecutable: async () => '/usr/bin/fish_indent',
    spawn: () => { spawned = true; return fakeHandle('') },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('echo ok', controller.signal), { status: 'failed', reason: 'timeout' })
  assert.equal(spawned, false)
})

test('executable discovery is covered by the same timeout', async () => {
  const format = createFishFormatter({
    resolveExecutable: (name, signal) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })),
    spawn: () => { throw new Error('must not spawn') },
    cwd: '/workspace',
    limits: { maxInputChars: 200000, maxOutputBytes: 1000, timeoutMs: 5 },
  })
  assert.deepEqual(await format('echo ok'), { status: 'failed', reason: 'timeout' })
})

test('formatter aborts and reports timeout without executing source', async () => {
  const format = createFishFormatter({
    resolveExecutable: async () => '/usr/bin/fish_indent',
    spawn: spec => ({
      done: new Promise((resolve, reject) => spec.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })),
      collected: {},
    }),
    cwd: '/workspace',
    limits: { maxInputChars: 200000, maxOutputBytes: 1000, timeoutMs: 5 },
  })
  assert.deepEqual(await format('echo ok'), { status: 'failed', reason: 'timeout' })
})
