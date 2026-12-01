const { tokenizeSegment } = require('./highlight.cjs')
const { cstBreaks } = require('./cst-core.cjs')

async function breaksFor(text, language) {
  const { parseCst } = require('./cst-parser.cjs')
  const tree = await parseCst(text, language)
  if (tree === null) return null
  try {
    return cstBreaks(tree, text, language)
  } catch {
    return null
  } finally {
    tree.delete()
  }
}

async function resolveSegmentLayout(segment, formatText = null, parseBreaks = breaksFor, enabled = true) {
  if (!enabled) return { segment, breaks: [], formatterApplied: false }
  let resolved = segment
  let formatterApplied = false
  if (!segment.literal && formatText !== null) {
    const formatted = await formatText(segment.text)
    if (formatted !== null && formatted !== segment.text) {
      resolved = {
        ...segment,
        text: formatted,
        tokens: tokenizeSegment(formatted, segment.language, segment),
      }
      formatterApplied = true
    }
  }
  const breaks = segment.literal ? [] : await parseBreaks(resolved.text, resolved.language)
  return { segment: resolved, breaks, formatterApplied }
}

module.exports = { resolveSegmentLayout }
