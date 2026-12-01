const Prism = require('prismjs')
require('prismjs/components/prism-bash')
require('prismjs/components/prism-python')
require('prismjs/components/prism-ruby')
require('prismjs/components/prism-perl')
require('prismjs/components/prism-php')
require('prismjs/components/prism-lua')
require('prismjs/components/prism-typescript')
require('prismjs/components/prism-json')
require('prismjs/components/prism-sql')
require('prismjs/components/prism-powershell')
const { tokenizeShell } = require('./shell.cjs')
const { registerFish } = require('./fish.cjs')
const { customizePowerShell } = require('./powershell.cjs')
registerFish(Prism)
customizePowerShell(Prism)

const INTERPRETERS = {
  python: 'python', py: 'python',
  node: 'javascript', nodejs: 'javascript',
  ruby: 'ruby', perl: 'perl', php: 'php', lua: 'lua',
  bash: 'bash', sh: 'bash', zsh: 'bash', fish: 'fish',
  pwsh: 'powershell', powershell: 'powershell',
}

const DELIMITERS = {
  PY: 'python', PYTHON: 'python',
  JS: 'javascript', JAVASCRIPT: 'javascript', NODE: 'javascript',
  TS: 'typescript', TYPESCRIPT: 'typescript',
  RB: 'ruby', RUBY: 'ruby', PL: 'perl', PERL: 'perl', PHP: 'php', LUA: 'lua',
  SH: 'bash', BASH: 'bash', FISH: 'fish',
  PS: 'powershell', PS1: 'powershell', PWSH: 'powershell', POWERSHELL: 'powershell',
  JSON: 'json', SQL: 'sql', HTML: 'markup', CSS: 'css',
}

const INLINE_SWITCHES = {
  python: new Set(['-c']),
  javascript: new Set(['-e']),
  typescript: new Set(['-e']),
  ruby: new Set(['-e']),
  perl: new Set(['-e']),
  php: new Set(['-r']),
  lua: new Set(['-e']),
  fish: new Set(['-c']),
  powershell: new Set(['-c', '-command']),
}

function inferLanguage(prefix, delimiter) {
  const commands = prefix.match(/(?:^|[^\w])((?:python(?:\d+(?:\.\d+)*)?)|py|nodejs|node|ruby|perl|php|lua|bash|zsh|sh|fish|pwsh|powershell)(?:\.exe)?(?=\s|$)/gi)
  if (commands !== null) {
    const name = commands.at(-1).replace(/^[^\w]/, '').replace(/\.exe$/i, '').replace(/^python(?:\d+(?:\.\d+)*)?$/i, 'python').toLowerCase()
    const language = INTERPRETERS[name]
    if (language !== undefined) return language
  }
  return DELIMITERS[delimiter.toUpperCase()]
}

/** Mark normal Shell code, excluding quotes, escapes, comments and here-doc-like text inside them. */
function shellCodeMask(line) {
  const mask = new Array(line.length).fill(true)
  let quote = null
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (quote !== null) {
      mask[index] = false
      if (char === '\\' && quote !== "'") {
        if (index + 1 < line.length) mask[index + 1] = false
        index += 1
      } else if (char === quote) quote = null
      continue
    }
    if (char === '\\') {
      mask[index] = false
      if (index + 1 < line.length) mask[index + 1] = false
      index += 1
      continue
    }
    if (char === "'" || char === '"' || char === '`') {
      mask[index] = false
      quote = char
      continue
    }
    if (char === '#' && (index === 0 || /[\s;|&()]/.test(line[index - 1]))) {
      let end = index
      while (end < line.length && line[end] !== '\n') {
        mask[end] = false
        end += 1
      }
      index = end - 1
    }
  }
  return mask
}

function heredocOpening(line) {
  const mask = shellCodeMask(line)
  const pattern = /<<(-)?[ \t]*(?:'([^'\r\n]+)'|"([^"\r\n]+)"|\\([A-Za-z_][A-Za-z0-9_]*)|([A-Za-z_][A-Za-z0-9_]*))/g
  let match
  while ((match = pattern.exec(line)) !== null) {
    if (!mask[match.index] || !mask[match.index + 1]) continue
    const delimiter = match[2] ?? match[3] ?? match[4] ?? match[5]
    const prefix = line.slice(0, match.index).split('').map((char, index) => mask[index] ? char : ' ').join('')
    return {
      stripTabs: match[1] === '-',
      delimiter,
      language: inferLanguage(prefix, delimiter),
    }
  }
  return null
}

function closingHeredoc(command, bodyStart, opening) {
  let lineStart = bodyStart
  while (lineStart <= command.length) {
    let lineEnd = command.indexOf('\n', lineStart)
    if (lineEnd < 0) lineEnd = command.length
    let line = command.slice(lineStart, lineEnd)
    if (line.endsWith('\r')) line = line.slice(0, -1)
    const candidate = opening.stripTabs ? line.replace(/^\t*/, '') : line
    if (candidate === opening.delimiter) return { lineStart, nextLineStart: lineEnd < command.length ? lineEnd + 1 : lineEnd }
    if (lineEnd === command.length) break
    lineStart = lineEnd + 1
  }
  return null
}

/** Split only recognized heredocs; unknown bodies remain ordinary Shell text. */
function splitHeredocs(command) {
  const segments = []
  let cursor = 0
  let lineStart = 0
  let pendingTerminator
  const pushShell = end => {
    const segment = { text: command.slice(cursor, end), language: 'bash' }
    if (pendingTerminator !== undefined) segment.heredocDelimiter = pendingTerminator
    pendingTerminator = undefined
    segments.push(segment)
  }
  while (lineStart < command.length) {
    let lineEnd = command.indexOf('\n', lineStart)
    if (lineEnd < 0) lineEnd = command.length
    const opening = heredocOpening(command.slice(lineStart, lineEnd))
    if (opening === null || lineEnd === command.length) {
      if (lineEnd === command.length) break
      lineStart = lineEnd + 1
      continue
    }
    const bodyStart = lineEnd + 1
    const closing = closingHeredoc(command, bodyStart, opening)
    pushShell(bodyStart)
    const bodyEnd = closing?.lineStart ?? command.length
    segments.push({
      text: command.slice(bodyStart, bodyEnd),
      language: opening.language ?? 'bash',
      embedded: opening.language !== undefined,
      literal: opening.language === undefined,
    })
    cursor = bodyEnd
    if (closing === null) break
    pendingTerminator = opening.delimiter
    lineStart = closing.nextLineStart
  }
  if (cursor < command.length) pushShell(command.length)
  return segments.filter(segment => segment.text !== '')
}

function inlineOpening(segment, mask, start) {
  const pattern = /\b(python(?:\d+(?:\.\d+)*)?|py|nodejs|node|ruby|perl|php|lua|fish|pwsh|powershell)(?:\.exe)?\b[^\r\n|;&]*?\s(-c|-e|-r|-command)\s*(['"])/gi
  pattern.lastIndex = start
  let match
  while ((match = pattern.exec(segment)) !== null) {
    if (!mask[match.index]) continue
    const rawName = match[1].toLowerCase()
    const name = rawName.startsWith('python') || rawName === 'py' ? 'python' : rawName === 'nodejs' ? 'node' : rawName
    const language = INTERPRETERS[name]
    if (INLINE_SWITCHES[language]?.has(match[2].toLowerCase())) {
      return { language, quote: match[3], quoteIndex: match.index + match[0].length - 1 }
    }
  }
  return null
}

function closingQuote(text, start, quote) {
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === '\\' && quote === '"') {
      index += 1
      continue
    }
    if (text[index] === quote) return index
  }
  return -1
}

/** Recognize python -c, node -e and similar quoted one-command scripts. */
function splitInline(segment) {
  const result = []
  const mask = shellCodeMask(segment)
  let cursor = 0
  let searchFrom = 0
  let leadingQuote
  const pushShell = end => {
    const part = { text: segment.slice(cursor, end), language: 'bash' }
    if (leadingQuote !== undefined) part.leadingQuote = leadingQuote
    leadingQuote = undefined
    result.push(part)
  }
  while (searchFrom < segment.length) {
    const opening = inlineOpening(segment, mask, searchFrom)
    if (opening === null) break
    const bodyStart = opening.quoteIndex + 1
    const close = closingQuote(segment, bodyStart, opening.quote)
    const bodyEnd = close < 0 ? segment.length : close
    pushShell(bodyStart)
    result.push({ text: segment.slice(bodyStart, bodyEnd), language: opening.language, embedded: true })
    cursor = bodyEnd
    if (close < 0) break
    leadingQuote = opening.quote
    searchFrom = close + 1
  }
  if (cursor < segment.length) pushShell(segment.length)
  return result.filter(part => part.text !== '')
}

function splitCommand(command) {
  return splitHeredocs(command).flatMap(segment => {
    if (segment.embedded || segment.literal) return [segment]
    const parts = splitInline(segment.text)
    if (segment.heredocDelimiter !== undefined && parts.length > 0) parts[0].heredocDelimiter = segment.heredocDelimiter
    return parts
  })
}

function tokenizeSegment(text, language, options = {}) {
  return language === 'bash' && !options.literal
    ? tokenizeShell(text, options)
    : Prism.tokenize(text, Prism.languages[language] ?? Prism.languages.bash)
}

function tokenizeCommand(command) {
  return splitCommand(command).map(segment => ({
    ...segment,
    tokens: tokenizeSegment(segment.text, segment.language, segment),
  }))
}

/** Stable, renderer-independent representation used by behavioral tests. */
function flattenTokens(tokens, types = []) {
  return tokens.flatMap(token => {
    if (typeof token === 'string') return [{ text: token, types }]
    const aliases = token.alias === undefined ? [] : Array.isArray(token.alias) ? token.alias : [token.alias]
    const nextTypes = [...types, token.type, ...aliases]
    const content = Array.isArray(token.content) ? token.content : [token.content]
    return flattenTokens(content, nextTypes)
  })
}

module.exports = { Prism, splitCommand, tokenizeSegment, tokenizeCommand, flattenTokens }
