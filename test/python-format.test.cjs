const test = require('node:test')
const assert = require('node:assert/strict')
const { createPythonFormatter } = require('../typert-workspace/packages/pretty-printing/src/python-format.cjs')

function fakeHandle(text, exitCode = 0, lossy = false) {
  return {
    done: Promise.resolve({ exitCode }),
    collected: { stdout: { readFrom: () => ({ text, lossy }) } },
  }
}

test('ruff is preferred and invoked directly with stdin and bounded collected output', async () => {
  let spec
  const format = createPythonFormatter({
    resolveExecutable: async name => `/usr/bin/${name}`,
    spawn: value => { spec = value; return fakeHandle('print(1)\n') },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('print(1)'), { status: 'ok', text: 'print(1)\n' })
  assert.deepEqual(spec.argv, ['/usr/bin/ruff', 'format', '--no-cache', '-'])
  assert.deepEqual(spec.stdio.stdin, { data: 'print(1)' })
  assert.equal(spec.stdio.stdout.maxBytes, 1000000)
  assert.equal(spec.cwd, '/workspace')
  assert.equal(spec.shell, undefined)
})

test('black is the fallback when ruff is missing', async () => {
  let spec
  const format = createPythonFormatter({
    resolveExecutable: async name => {
      if (name === 'ruff') throw new Error('not found')
      return `/usr/bin/${name}`
    },
    spawn: value => { spec = value; return fakeHandle('print(1)\n') },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('print(1)'), { status: 'ok', text: 'print(1)\n' })
  assert.deepEqual(spec.argv, ['/usr/bin/black', '--quiet', '-'])
})

test('the first resolved candidate is cached across calls', async () => {
  let resolutions = 0
  const format = createPythonFormatter({
    resolveExecutable: async name => { resolutions += 1; return `/usr/bin/${name}` },
    spawn: () => fakeHandle('print(1)\n'),
    cwd: '/workspace',
  })
  await format('print(1)')
  await format('print(2)')
  assert.equal(resolutions, 1)
})

test('missing ruff and black are optional and never spawn', async () => {
  let spawned = false
  const format = createPythonFormatter({
    resolveExecutable: async () => { throw new Error('not found') },
    spawn: () => { spawned = true },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('print(1)'), { status: 'unavailable' })
  assert.equal(spawned, false)
})

test('invalid syntax, oversized input and lossy output have explicit fallback statuses', async () => {
  const format = createPythonFormatter({
    resolveExecutable: async () => '/usr/bin/ruff',
    spawn: () => fakeHandle('', 2),
    cwd: '/workspace',
  })
  assert.deepEqual(await format('def'), { status: 'invalid', reason: 'syntax' })
  assert.deepEqual(await format(''), { status: 'invalid', reason: 'input' })
  assert.deepEqual(await format('x'.repeat(200001)), { status: 'invalid', reason: 'input' })

  const lossy = createPythonFormatter({
    resolveExecutable: async () => '/usr/bin/ruff',
    spawn: () => fakeHandle('partial', 0, true),
    cwd: '/workspace',
  })
  assert.deepEqual(await lossy('print(1)'), { status: 'failed', reason: 'output-too-large' })
})

test('an aborted Client effect never spawns after executable discovery', async () => {
  let spawned = false
  const controller = new AbortController()
  controller.abort()
  const format = createPythonFormatter({
    resolveExecutable: async () => '/usr/bin/ruff',
    spawn: () => { spawned = true; return fakeHandle('') },
    cwd: '/workspace',
  })
  assert.deepEqual(await format('print(1)', controller.signal), { status: 'failed', reason: 'timeout' })
  assert.equal(spawned, false)
})

test('executable discovery is covered by the same timeout', async () => {
  const format = createPythonFormatter({
    resolveExecutable: (name, signal) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })),
    spawn: () => { throw new Error('must not spawn') },
    cwd: '/workspace',
    limits: { maxInputChars: 200000, maxOutputBytes: 1000, timeoutMs: 5 },
  })
  assert.deepEqual(await format('print(1)'), { status: 'failed', reason: 'timeout' })
})

test('an aborted discovery stops the candidate chain instead of querying black', async () => {
  const queried = []
  const format = createPythonFormatter({
    resolveExecutable: (name, signal) => {
      queried.push(name)
      return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }))
    },
    spawn: () => { throw new Error('must not spawn') },
    cwd: '/workspace',
    limits: { maxInputChars: 200000, maxOutputBytes: 1000, timeoutMs: 5 },
  })
  assert.deepEqual(await format('print(1)'), { status: 'failed', reason: 'timeout' })
  assert.deepEqual(queried, ['ruff'])
})

test('formatter aborts and reports timeout without executing source', async () => {
  const format = createPythonFormatter({
    resolveExecutable: async () => '/usr/bin/ruff',
    spawn: spec => ({
      done: new Promise((resolve, reject) => spec.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })),
      collected: {},
    }),
    cwd: '/workspace',
    limits: { maxInputChars: 200000, maxOutputBytes: 1000, timeoutMs: 5 },
  })
  assert.deepEqual(await format('print(1)'), { status: 'failed', reason: 'timeout' })
})