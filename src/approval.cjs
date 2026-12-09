'use strict'

// Approval-card command correlation, mirroring the native chat ApprovalCommand:
// find the started tool-call root for the approval's callId, then extract the
// command text exactly as the native renderer does. Display-only: the Host
// always executes the original arguments regardless of what is shown here.

function approvalRoot(snapshot, callId) {
  for (const node of snapshot.nodes.values()) {
    const root = node.kind === 'tool-call' ? node.data?.root : undefined
    if (root !== undefined && root.callId === callId && !('kind' in root) && root.phase === 'start') return root
  }
  return undefined
}

function approvalCommandOf(call) {
  if (call == null) return null
  try {
    const args = JSON.parse(call.argsRaw)
    const command = call.name === 'terminal_send' ? args.text : args.command
    return typeof command === 'string' && command.length > 0 ? { name: call.name, command } : null
  } catch {
    return null
  }
}

// Only bash enters the pretty-printing pipeline; terminal_send and any other
// tool keep the native raw-text detail so nothing is swallowed by the shadow.
function approvalDisplay(parsed) {
  if (parsed === null) return 'none'
  return parsed.name === 'bash' ? 'pipeline' : 'raw'
}

module.exports = { approvalRoot, approvalCommandOf, approvalDisplay }