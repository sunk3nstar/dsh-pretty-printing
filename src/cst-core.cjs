const OPERATORS = new Set(['|', '|&', '&&', '||', ';'])
const CONTROL_OPERATORS = new Set(['&&', '||'])
const NESTED_SCOPES = new Set([
  // Bash and Fish.
  'command_substitution', 'subshell', 'compound_statement', 'brace_group', 'test_command',
  'if_statement', 'elif_clause', 'else_clause', 'for_statement', 'c_style_for_statement',
  'while_statement', 'until_statement', 'case_statement', 'function_definition',
  // PowerShell.
  'script_block', 'script_block_expression', 'parenthesized_expression', 'sub_expression',
  'array_expression', 'hashtable_expression', 'hashtable_literal', 'foreach_statement',
  'do_statement', 'switch_statement', 'try_statement', 'function_statement', 'class_statement',
])

function significantError(node, language, textBytes) {
  if (node.type === 'ERROR') return true
  if (node.isMissing) {
    // This Fish grammar emits a harmless zero-width EOF semicolon on otherwise valid input.
    if (language === 'fish' && node.type === ';' && node.startIndex === node.endIndex && node.endIndex === textBytes) return false
    return true
  }
  for (let index = 0; index < node.childCount; index += 1) {
    if (significantError(node.child(index), language, textBytes)) return true
  }
  return false
}

function collectOperators(node, breaks, nested = false) {
  const scope = nested || NESTED_SCOPES.has(node.type)
  if (!scope && !node.isNamed && OPERATORS.has(node.type) && node.endIndex > node.startIndex) {
    breaks.push({
      startIndex: node.startIndex,
      endIndex: node.endIndex,
      kind: node.type === ';' ? 'sequence' : CONTROL_OPERATORS.has(node.type) ? 'control' : 'pipeline',
      operator: node.type,
    })
    return
  }
  for (let index = 0; index < node.childCount; index += 1) collectOperators(node.child(index), breaks, scope)
}

function alreadyLineInitial(text, offset) {
  const lineStart = text.lastIndexOf('\n', offset - 1) + 1
  return text.slice(lineStart, offset).trim() === ''
}

function nextContentOffset(text, offset) {
  return offset + text.slice(offset).search(/\S|$/)
}

function afterHorizontalSpace(text, offset) {
  return offset + /^[\t ]*/.exec(text.slice(offset))[0].length
}

/** Extract lossless display breakpoints from a concrete syntax tree. */
function cstBreaks(tree, text, language) {
  const root = tree.rootNode
  // web-tree-sitter's JavaScript string input uses UTF-16 indices, matching slice().
  if (significantError(root, language, text.length)) return null
  const raw = []
  collectOperators(root, raw)
  raw.sort((left, right) => left.startIndex - right.startIndex)
  const breaks = []
  for (const item of raw) {
    const start = item.startIndex
    const end = item.endIndex
    if (item.kind === 'sequence') {
      const offset = afterHorizontalSpace(text, end)
      if (offset >= text.length || text[offset] === '\n' || text[offset] === '\r') continue
      breaks.push({ offset, kind: item.kind, operator: item.operator })
    } else {
      const nextContent = nextContentOffset(text, end)
      if (alreadyLineInitial(text, start) || nextContent >= text.length || /[\r\n]/.test(text.slice(end, nextContent))) continue
      breaks.push({ offset: start, kind: item.kind, operator: item.operator })
    }
  }
  return breaks
}

module.exports = { cstBreaks, significantError }
