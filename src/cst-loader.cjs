/** Independent, retryable language initialization shared by browser runtime and tests. */
function createCstParser({ wasmSources, initializeRuntime, loadLanguage, createParser }) {
  const loaders = new Map()
  const parsers = new Map()
  let runtime

  async function ensureRuntime() {
    try {
      runtime ??= initializeRuntime()
      await runtime
    } catch (error) {
      runtime = undefined
      throw error
    }
  }

  async function load(name) {
    await ensureRuntime()
    const language = await loadLanguage(wasmSources[name])
    const parser = createParser()
    parser.setLanguage(language)
    parsers.set(name, parser)
  }

  return async function parseCst(text, name) {
    if (wasmSources[name] === undefined) return null
    try {
      let ready = loaders.get(name)
      if (ready === undefined) {
        ready = load(name)
        loaders.set(name, ready)
      }
      await ready
      return parsers.get(name).parse(text)
    } catch {
      loaders.delete(name)
      parsers.delete(name)
      return null
    }
  }
}

module.exports = { createCstParser }
