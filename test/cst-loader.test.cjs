const test = require('node:test')
const assert = require('node:assert/strict')
const { createCstParser } = require('../src/cst-loader.cjs')
const { segmentLayout } = require('../src/pipeline.cjs')
const { tokenizeCommand } = require('../src/highlight.cjs')

test('language initialization failures are independent and retryable', async () => {
  const sources = { bash: { name: 'bash' }, fish: { name: 'fish' }, powershell: { name: 'powershell' } }
  let fishAttempts = 0
  const parse = createCstParser({
    wasmSources: sources,
    initializeRuntime: async () => {},
    loadLanguage: async source => {
      if (source === sources.fish && fishAttempts++ === 0) throw new Error('fish failed once')
      return source
    },
    createParser: () => {
      let language
      return {
        setLanguage(value) { language = value },
        parse(text) { return { language: language.name, text } },
      }
    },
  })

  assert.equal(await parse('echo a', 'fish'), null)
  assert.deepEqual(await parse('echo a', 'bash'), { language: 'bash', text: 'echo a' })
  assert.deepEqual(await parse('Write-Output a', 'powershell'), { language: 'powershell', text: 'Write-Output a' })
  assert.deepEqual(await parse('echo a', 'fish'), { language: 'fish', text: 'echo a' })
  assert.equal(fishAttempts, 2)
})

test('runtime initialization failure can be retried', async () => {
  let attempts = 0
  const source = {}
  const parse = createCstParser({
    wasmSources: { bash: source },
    initializeRuntime: async () => { if (attempts++ === 0) throw new Error('runtime failed once') },
    loadLanguage: async value => value,
    createParser: () => ({ setLanguage() {}, parse: text => ({ text }) }),
  })
  assert.equal(await parse('echo a', 'bash'), null)
  assert.deepEqual(await parse('echo a', 'bash'), { text: 'echo a' })
  assert.equal(attempts, 2)
})

test('layout waits for CST resolution and uses scanner only as an explicit failure fallback', () => {
  const segment = tokenizeCommand('printf a | cat && printf b')[0]
  assert.equal(segmentLayout(segment, undefined, false).length, 1)
  assert.equal(segmentLayout(segment, null, true).length, 2)
  assert.equal(segmentLayout(segment, [], true).length, 1)
  assert.equal(segmentLayout(segment, [
    { offset: 9, kind: 'pipeline' },
    { offset: 15, kind: 'control' },
  ], true).length, 3)
})
