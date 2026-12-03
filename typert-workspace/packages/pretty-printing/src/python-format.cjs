const { createStdinFormatter } = require('./stdin-format.cjs')

const DEFAULT_LIMITS = { maxInputChars: 200000, maxOutputBytes: 1000000, timeoutMs: 2000 }

// Ruff is a fast standalone binary; Black needs interpreter startup, hence the 2 s budget.
const CANDIDATES = [
  { command: 'ruff', argv: path => [path, 'format', '--no-cache', '-'] },
  { command: 'black', argv: path => [path, '--quiet', '-'] },
]

function createPythonFormatter({ resolveExecutable, spawn, cwd, limits = DEFAULT_LIMITS }) {
  return createStdinFormatter({ candidates: CANDIDATES, resolveExecutable, spawn, cwd, limits })
}

module.exports = { createPythonFormatter, DEFAULT_LIMITS, CANDIDATES }