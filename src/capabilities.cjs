const { ENGINES } = require('./preferences.cjs')

function normalizeCapabilities(input) {
  const source = typeof input === 'object' && input !== null ? input : {}
  return {
    fishIndent: source.fishIndent === true,
    ruff: source.ruff === true,
    black: source.black === true,
  }
}

/** In-browser engines and bundled Tree-sitter grammars are always available; host tools depend on the probe. */
function engineAvailable(language, engine, capabilities) {
  if (capabilities === null) return true
  if (engine === 'fish-indent') return capabilities.fishIndent
  if (engine === 'ruff') return capabilities.ruff || capabilities.black
  return true
}

/** Whether any engine of the language can run on this Host; unknown languages keep their configuration. */
function hasAvailableEngine(language, capabilities) {
  const engines = ENGINES[language]
  if (engines === undefined) return true
  return engines.some(engine => engineAvailable(language, engine, capabilities))
}

/** Languages with no available formatter or fallback default to disabled pretty printing. */
function effectiveEnabled(language, enabled, capabilities) {
  return hasAvailableEngine(language, capabilities) ? enabled : false
}

/** The engine actually used on this Host; null capabilities (Host unknown) keep the configured engine. */
function effectiveEngine(language, engine, capabilities) {
  if (language === 'fish' && engine === 'fish-indent' && capabilities !== null && !capabilities.fishIndent) return 'tree-sitter'
  return engine
}

/** The Python tool the Host chain resolves to, or null when neither is installed. Unknown Host shows the default. */
function pythonTool(capabilities) {
  if (capabilities === null) return 'ruff'
  return capabilities.ruff ? 'ruff' : capabilities.black ? 'black' : null
}

module.exports = { normalizeCapabilities, effectiveEngine, effectiveEnabled, engineAvailable, hasAvailableEngine, pythonTool }