const DEFAULT_LIMITS = { maxInputChars: 200000, maxOutputBytes: 1000000, timeoutMs: 1000 }

function createFishFormatter({ resolveExecutable, spawn, cwd, limits = DEFAULT_LIMITS }) {
  let executable

  async function executablePath(signal) {
    if (executable !== undefined) return executable
    try {
      const resolved = await resolveExecutable('fish_indent', signal)
      executable = resolved
      return resolved
    } catch {
      return null
    }
  }

  return async function formatFish(text, signal) {
    if (typeof text !== 'string' || text.trim() === '' || text.length > limits.maxInputChars) {
      return { status: 'invalid', reason: 'input' }
    }
    const controller = new AbortController()
    const abort = () => controller.abort()
    const timer = setTimeout(abort, limits.timeoutMs)
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) controller.abort()
    try {
      const path = await executablePath(controller.signal)
      if (path === null) return controller.signal.aborted ? { status: 'failed', reason: 'timeout' } : { status: 'unavailable' }
      if (controller.signal.aborted) return { status: 'failed', reason: 'timeout' }
      const handle = spawn({
        argv: [path],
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

module.exports = { createFishFormatter, DEFAULT_LIMITS }
