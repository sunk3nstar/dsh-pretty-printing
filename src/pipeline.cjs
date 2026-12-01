const SUPPORTED_LANGUAGES = new Set(['bash', 'fish', 'powershell'])

function startsLineComment(text, index, language) {
  if (text[index] !== '#') return false
  if (language === 'powershell' && index > 0 && text[index - 1] === '<') return false
  return index === 0 || /[\s;|&(){}]/.test(text[index - 1])
}

/** Return offsets of single, top-level pipeline operators without changing source text. */
function pipelineBreaks(text, language) {
  if (!SUPPORTED_LANGUAGES.has(language)) return []
  // PowerShell here-strings have line-oriented terminators; leave the whole script untouched.
  if (language === 'powershell' && /@['"]/.test(text)) return []
  const breaks = []
  let quote = null
  let lineComment = false
  let blockComment = false
  let parentheses = 0
  let braces = 0
  let brackets = 0

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]
    if (lineComment) {
      if (char === '\n') lineComment = false
      continue
    }
    if (blockComment) {
      if (char === '#' && next === '>') {
        blockComment = false
        index += 1
      }
      continue
    }
    if (quote !== null) {
      if (language === 'powershell') {
        if (quote === "'" && char === "'" && next === "'") {
          index += 1
          continue
        }
        if (quote === '"' && char === '`') {
          index += 1
          continue
        }
      } else if (char === '\\' && (quote !== "'" || language === 'fish')) {
        index += 1
        continue
      }
      if (char === quote) quote = null
      continue
    }
    if (language === 'powershell' && char === '<' && next === '#') {
      blockComment = true
      index += 1
      continue
    }
    if (startsLineComment(text, index, language)) {
      lineComment = true
      continue
    }
    if (char === "'" || char === '"' || (char === '`' && language !== 'powershell')) {
      quote = char
      continue
    }
    if ((language === 'powershell' && char === '`') || (language !== 'powershell' && char === '\\')) {
      index += 1
      continue
    }
    if (char === '(') parentheses += 1
    else if (char === ')') parentheses = Math.max(0, parentheses - 1)
    else if (char === '{') braces += 1
    else if (char === '}') braces = Math.max(0, braces - 1)
    else if (char === '[') brackets += 1
    else if (char === ']') brackets = Math.max(0, brackets - 1)
    else if (char === '|' && parentheses === 0 && braces === 0 && brackets === 0
      && text[index - 1] !== '|' && next !== '|') breaks.push(index)
  }
  if (quote !== null || blockComment || parentheses !== 0 || braces !== 0 || brackets !== 0) return []
  return breaks
}

function tokenLength(token) {
  if (typeof token === 'string') return token.length
  const content = Array.isArray(token.content) ? token.content : [token.content]
  return content.reduce((length, child) => length + tokenLength(child), 0)
}

/** Slice nested Prism/custom tokens while retaining their original renderer shape. */
function sliceTokens(tokens, start, end, base = 0) {
  const result = []
  let offset = base
  for (const token of tokens) {
    const length = tokenLength(token)
    const tokenStart = offset
    const tokenEnd = offset + length
    offset = tokenEnd
    if (tokenEnd <= start || tokenStart >= end) continue
    if (typeof token === 'string') {
      result.push(token.slice(Math.max(0, start - tokenStart), Math.min(length, end - tokenStart)))
      continue
    }
    const content = Array.isArray(token.content) ? token.content : [token.content]
    const sliced = sliceTokens(content, start, end, tokenStart)
    result.push({ ...token, content: Array.isArray(token.content) ? sliced : sliced[0] })
  }
  return result
}

function splitLayoutTokens(segment, breaks) {
  if (breaks.length === 0) return [{ tokens: segment.tokens, continuation: false, indent: 0 }]
  const lines = []
  let start = 0
  let indent = 0
  let withinControl = false
  for (const breakpoint of breaks) {
    lines.push({ tokens: sliceTokens(segment.tokens, start, breakpoint.offset), continuation: indent > 0, indent })
    start = breakpoint.offset
    if (breakpoint.kind === 'sequence') {
      indent = 0
      withinControl = false
    } else if (breakpoint.kind === 'control') {
      indent = 1
      withinControl = true
    } else {
      indent = withinControl ? 2 : 1
    }
  }
  lines.push({ tokens: sliceTokens(segment.tokens, start, segment.text.length), continuation: indent > 0, indent })
  return lines
}

function splitPipelineTokens(segment) {
  const breaks = segment.literal ? [] : pipelineBreaks(segment.text, segment.language)
    .map(offset => ({ offset, kind: 'pipeline', operator: segment.text[offset] }))
  return splitLayoutTokens(segment, breaks)
}

function segmentLayout(segment, breaks, resolved) {
  if (!resolved) return splitLayoutTokens(segment, [])
  return breaks == null ? splitPipelineTokens(segment) : splitLayoutTokens(segment, breaks)
}

module.exports = { pipelineBreaks, sliceTokens, splitLayoutTokens, splitPipelineTokens, segmentLayout }
