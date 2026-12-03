const { getProcessor } = require('sh-syntax')
const bashWasm = require('sh-syntax/main.wasm')
const { format: prettierFormat } = require('prettier')
const powershellPlugin = require('prettier-plugin-powershell')
const babelPlugin = require('prettier/plugins/babel')
const estreePlugin = require('prettier/plugins/estree')
const { createFormatters } = require('./formatters.cjs')

const bashProcessor = getProcessor(bashWasm)
const formatSegment = createFormatters({
  bashProcessor,
  prettierFormat,
  powershellPlugin: powershellPlugin.default ?? powershellPlugin,
  babelPlugin: babelPlugin.default ?? babelPlugin,
  estreePlugin: estreePlugin.default ?? estreePlugin,
})

module.exports = { formatSegment }