const { createStdinFormatter } = require('./stdin-format.cjs')

const DEFAULT_LIMITS = { maxInputChars: 200000, maxOutputBytes: 1000000, timeoutMs: 1000 }
const CANDIDATES = [{ command: 'fish_indent', argv: path => [path] }]

function createFishFormatter({ resolveExecutable, spawn, cwd, limits = DEFAULT_LIMITS }) {
  return createStdinFormatter({ candidates: CANDIDATES, resolveExecutable, spawn, cwd, limits })
}

module.exports = { createFishFormatter, DEFAULT_LIMITS }