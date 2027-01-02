'use strict'

// Plugin-manager escalation approval titles embed the tool's compact JSON args
// between localized natural-language parts, e.g. (zh)
//   允许本次操作使用 danger-full-access 权限：plugin_manager {"action":…}. Profile changes …
// The native card shows that whole string as one headline. These helpers split
// it so the JSON can be pretty-printed on its own block and the natural-language
// parts wrap as prose. Display-only: the Host always decides on the original args.

// Pretty-print tool args JSON with a two-space indent; null when unparseable.
function formatApprovalJson(argsRaw) {
  if (typeof argsRaw !== 'string') return null
  try {
    return JSON.stringify(JSON.parse(argsRaw), null, 2)
  } catch {
    return null
  }
}

// Split an approval title around the verbatim compact JSON of its tool args.
// The compact form JSON.stringify(args) appears unchanged inside the title
// (the escalation justification preserves it verbatim across every locale), so
// locating it is locale-independent. Returns { prefix, json, suffix } with the
// natural-language parts trimmed for prose display, or null when the title does
// not embed these args (malformed args, or a title without the JSON) so the
// caller falls back to the native plain headline.
function splitApprovalTitle(title, argsRaw) {
  if (typeof title !== 'string' || typeof argsRaw !== 'string') return null
  let args
  try {
    args = JSON.parse(argsRaw)
  } catch {
    return null
  }
  const compact = JSON.stringify(args)
  const index = title.indexOf(compact)
  if (index < 0) return null
  const prefix = title.slice(0, index).trimEnd()
  const suffix = title.slice(index + compact.length).replace(/^\s*\.\s*/, '').trim()
  return { prefix, json: JSON.stringify(args, null, 2), suffix }
}

module.exports = { formatApprovalJson, splitApprovalTitle }