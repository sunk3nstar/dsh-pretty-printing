function withoutTrailingNewlines(text) {
  return text.replace(/(?:\r?\n)+$/, '')
}

function remoteFormattedText(response) {
  const result = response?.ok === true ? response.value : response
  return result?.status === 'ok' ? withoutTrailingNewlines(result.text) : null
}

function createFormatters({ bashProcessor, prettierFormat, powershellPlugin, babelPlugin, estreePlugin }) {
  return async function formatSegment(segment, formatFish, formatPython, signal, engine) {
    try {
      if (segment.literal || engine === 'tree-sitter') return null
      if (segment.language === 'bash') {
        return withoutTrailingNewlines(await bashProcessor(segment.text, {
          print: true,
          keepComments: true,
          indent: 2,
          binaryNextLine: true,
          switchCaseIndent: true,
          simplify: false,
          minify: false,
        }))
      }
      if (segment.language === 'powershell') {
        return withoutTrailingNewlines(await prettierFormat(segment.text, {
          parser: 'powershell',
          plugins: [powershellPlugin],
          printWidth: 100,
          tabWidth: 2,
          useTabs: false,
          powershellIndentSize: 2,
          powershellIndentStyle: 'spaces',
          powershellKeywordCase: 'preserve',
          powershellPreferSingleQuote: false,
          powershellRewriteAliases: false,
          powershellRewriteWriteHost: false,
          powershellSortHashtableKeys: false,
          powershellTrailingComma: 'none',
          powershellBraceStyle: '1tbs',
        }))
      }
      if (segment.language === 'javascript') {
        return withoutTrailingNewlines(await prettierFormat(segment.text, {
          parser: 'babel',
          plugins: [babelPlugin, estreePlugin],
          printWidth: 100,
          tabWidth: 2,
          useTabs: false,
        }))
      }
      if (segment.language === 'fish') {
        return remoteFormattedText(await formatFish({ text: segment.text }, signal))
      }
      if (segment.language === 'python') {
        return remoteFormattedText(await formatPython({ text: segment.text }, signal))
      }
    } catch {
      return null
    }
    return null
  }
}

module.exports = { createFormatters, withoutTrailingNewlines }