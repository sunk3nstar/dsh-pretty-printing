const { getProcessor } = require('sh-syntax')
const bashWasm = require('sh-syntax/main.wasm')
const { format: prettierFormat } = require('prettier')
const powershellPlugin = require('prettier-plugin-powershell')
const { createFormatters } = require('./formatters.cjs')

const bashProcessor = getProcessor(bashWasm)
const formatSegment = createFormatters({
  bashProcessor,
  prettierFormat,
  powershellPlugin: powershellPlugin.default ?? powershellPlugin,
})

module.exports = { formatSegment }
