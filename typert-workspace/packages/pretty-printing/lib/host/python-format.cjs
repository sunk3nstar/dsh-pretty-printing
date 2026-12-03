const DEFAULT_LIMITS = { maxInputChars: 200000, maxOutputBytes: 1000000, timeoutMs: 2000 }

// Ruff is a fast standalone binary; Black needs interpreter startup, hence the 2 s budget.
const CANDIDATES = [
  { command: 'ruff', argv: path => [path, 'format', '--no-cache', '-'] },
  { command: 'black', argv: path => [path, '--quiet', '-'] },
]

function createPythonFormatter({ resolveExecutable, spawn, cwd, limits = DEFAULT_LIMITS }) {
  let resolved

  async function resolveCandidate(signal) {
    if (resolved !== undefined) return resolved
    for (const candidate of CANDIDATES) {
      // An already-aborted signal never fires again; stop the chain instead of waiting.
      if (signal?.aborted) return null
      try {
        const path = await resolveExecutable(candidate.command, signal)
        resolved = { candidate, path }
        return resolved
      } catch {
        // Candidate missing on this Host; try the next one.
      }
    }
    return null
  }

  return async function formatPython(text, signal) {
    if (typeof text !== 'string' || text.trim() === '' || text.length > limits.maxInputChars) {
      return { status: 'invalid', reason: 'input' }
    }
    const controller = new AbortController()
    const abort = () => controller.abort()
    const timer = setTimeout(abort, limits.timeoutMs)
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) controller.abort()
    try {
      const found = await resolveCandidate(controller.signal)
      if (found === null) return controller.signal.aborted ? { status: 'failed', reason: 'timeout' } : { status: 'unavailable' }
      if (controller.signal.aborted) return { status: 'failed', reason: 'timeout' }
      const handle = spawn({
        argv: found.candidate.argv(found.path),
        cwd,
        env: { LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8', TERM: 'dumb' },
        stdio: {
          stdin: { data: text },
          stdout: { maxBytes: limits.maxOutputBytes },
          stderr: { maxBytes: 16000 },
        },
        graceMs: 100,
        signal: controller.signal,
      })
      const outcome = await handle.done
      const stdout = handle.collected.stdout?.readFrom(0)
      if (stdout?.lossy) return { status: 'failed', reason: 'output-too-large' }
      if (controller.signal.aborted) return { status: 'failed', reason: 'timeout' }
      if (outcome.exitCode !== 0) return { status: 'invalid', reason: 'syntax' }
      if (stdout === undefined) return { status: 'failed', reason: 'no-output' }
      return { status: 'ok', text: stdout.text }
    } catch {
      return { status: 'failed', reason: controller.signal.aborted ? 'timeout' : 'spawn' }
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
    }
  }
}

module.exports = { createPythonFormatter, DEFAULT_LIMITS, CANDIDATES }