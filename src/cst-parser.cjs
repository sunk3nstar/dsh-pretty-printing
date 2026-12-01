const TreeSitter = require('web-tree-sitter')
const runtimeWasm = require('web-tree-sitter/web-tree-sitter.wasm')
const bashWasm = require('tree-sitter-bash/tree-sitter-bash.wasm')
const fishWasm = require('@esdmr/tree-sitter-fish')
const powershellWasm = require('@lumis-sh/wasm-powershell/tree-sitter-powershell.wasm')
const { createCstParser } = require('./cst-loader.cjs')

const Parser = TreeSitter.Parser ?? TreeSitter
const Language = TreeSitter.Language ?? Parser.Language

/** Parse in-browser only; a failed language load preserves that segment's scanner fallback. */
const parseCst = createCstParser({
  wasmSources: { bash: bashWasm, fish: fishWasm, powershell: powershellWasm },
  initializeRuntime: () => Parser.init({ wasmBinary: runtimeWasm }),
  loadLanguage: bytes => Language.load(bytes),
  createParser: () => new Parser(),
})

module.exports = { parseCst }
