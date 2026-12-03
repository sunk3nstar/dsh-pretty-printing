const DEFAULT_PREFERENCES = Object.freeze({
  bash: { enabled: true, engine: 'sh-syntax' },
  fish: { enabled: true, engine: 'fish-indent' },
  powershell: { enabled: true, engine: 'prettier' },
  javascript: { enabled: true, engine: 'prettier' },
  python: { enabled: true, engine: 'ruff' },
})

const ENGINES = {
  bash: ['sh-syntax', 'tree-sitter'],
  fish: ['fish-indent', 'tree-sitter'],
  powershell: ['prettier', 'tree-sitter'],
  javascript: ['prettier'],
  python: ['ruff'],
}

function normalizePreferences(input) {
  const source = typeof input === 'object' && input !== null ? input : {}
  return Object.fromEntries(Object.entries(DEFAULT_PREFERENCES).map(([language, defaults]) => {
    const value = typeof source[language] === 'object' && source[language] !== null ? source[language] : {}
    return [language, {
      enabled: typeof value.enabled === 'boolean' ? value.enabled : defaults.enabled,
      engine: ENGINES[language].includes(value.engine) ? value.engine : defaults.engine,
    }]
  }))
}

module.exports = { DEFAULT_PREFERENCES, ENGINES, normalizePreferences }
