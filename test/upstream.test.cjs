const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const pkg = require('../package.json')
const { resultText, rowModel, terminalModel, genericBodyModel } = require('../src/tool-model.cjs')

function startedShell(workdir) {
  const args = { command: 'pwd', description: 'Show the working directory' }
  if (workdir !== undefined) args.workdir = workdir
  return { callId: 'c1', name: 'bash', phase: 'start', argsRaw: JSON.stringify(args) }
}

test('manifest pins the rc.2 Typert toolchain and declares compatible DSH runtimes', () => {
  assert.equal(pkg.dependencies['@deepseek-ai/dsh-typert-protocol'], '^0.4.0-rc.2')
  assert.equal(pkg.devDependencies['@deepseek-ai/dsh-typert-generator'], '^0.4.0-rc.2')
  assert.equal(pkg.devDependencies['@deepseek-ai/cordis'], '~4.3.0')
  assert.equal(pkg.engines.dsh, '^0.4.0-rc.2')
})

test('vendored Typert sources match the pinned runtime protocol', () => {
  for (const name of ['index.ts', 'json-value.ts', 'remote-error.ts']) {
    const vendored = fs.readFileSync(path.join(root, 'typert-workspace/packages/typert-protocol/src', name), 'utf8')
    const installed = fs.readFileSync(path.join(root, 'node_modules/@deepseek-ai/dsh-typert-protocol/src', name), 'utf8')
    assert.equal(vendored, installed, `${name} must match @deepseek-ai/dsh-typert-protocol 0.4.0-rc.2`)
  }
})

test('result blocks retain native newline joining', () => {
  assert.equal(resultText({ content: [{ type: 'text', text: 'a\n' }, { type: 'text', text: 'b' }] }), 'a\nb')
  assert.equal(resultText({ content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }), 'a\nb')
})

test('running shells show only an absolute requested cwd until result metadata arrives', () => {
  assert.equal(terminalModel(startedShell(), '/workspace').cwd, undefined)
  assert.equal(terminalModel(startedShell('relative'), '/workspace').cwd, undefined)
  assert.equal(terminalModel(startedShell('/tmp/../var'), '/workspace').cwd, '/var')

  const started = startedShell('relative')
  const result = {
    kind: 'result', callId: started.callId, call: { name: started.name, argsRaw: started.argsRaw },
    content: [{ type: 'text', text: 'done\n[exit code: 0]' }], isError: false, meta: { cwd: '/recorded' },
  }
  assert.equal(terminalModel(result, '/workspace').cwd, '/recorded')
  assert.equal(terminalModel({ ...result, meta: {} }, '/workspace').cwd, '/workspace/relative')
})

test('empty failed or stopped results do not render an expandable empty body', () => {
  const failed = {
    kind: 'result', callId: 'c1', call: { name: 'bash', argsRaw: '' },
    content: [], isError: true, meta: {},
  }
  const model = rowModel(failed)
  assert.equal(model.state, 'error')
  assert.equal(model.bodyRaw, null)
  assert.equal(model.output, null)
  assert.equal(genericBodyModel(failed, model, null), false)
  assert.equal(genericBodyModel(failed, { ...model, state: 'stopped' }, null), false)

  const withInput = { ...failed, call: { ...failed.call, argsRaw: '{"command":"pwd","description":"Show cwd"}' } }
  assert.equal(genericBodyModel(withInput, rowModel(withInput), null), true)
})
