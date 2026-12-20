'use strict'

function firstLine(text) {
  const newline = text.indexOf('\n')
  return newline < 0 ? text : text.slice(0, newline)
}

function resultText(block) {
  const parts = block.content.map(part => part.type === 'text' ? part.text : JSON.stringify(part, null, 2))
  if (parts.length === 0 && block.error !== undefined) parts.push(`${block.error.name}: ${block.error.code}`)
  return parts.reduce((text, part, index) => text + (index === 0 || text.endsWith('\n') ? '' : '\n') + part, '')
}

function parseCall(block) {
  if (!('kind' in block) && block.phase === 'preparing') return null
  const call = 'kind' in block ? block.call : block
  if (call == null) return null
  try {
    const args = JSON.parse(call.argsRaw)
    if (typeof args !== 'object' || args === null || Array.isArray(args)) return null
    return { name: call.name, args }
  } catch {
    return null
  }
}

function rowModel(block) {
  const done = 'kind' in block
  const argsRaw = done ? block.call?.argsRaw ?? '' : block.phase === 'start' ? block.argsRaw : null
  const parsed = parseCall(block)
  const streamedDescription = block.args?.text?.('description')
  const fallback = parsed?.args.description ?? parsed?.args.command ?? argsRaw ?? block.callId
  const summary = firstLine(streamedDescription || fallback || '')
  const stopped = done && typeof block.meta === 'object' && block.meta !== null && !Array.isArray(block.meta) && block.meta.stopped === true
  const state = !done ? block.phase === 'preparing' ? 'preparing' : 'running'
    : block.error?.code === 'interrupted' ? 'stopped'
      : block.isError || stopped ? 'error' : 'ok'
  const output = done ? resultText(block) || null : null
  return {
    argsRaw,
    bodyRaw: argsRaw === '' ? null : argsRaw,
    output,
    summary,
    state,
    errorSummary: state === 'error' && output !== null ? firstLine(output) : null,
  }
}

function formatBody(raw) {
  if (raw == null) return null
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

function isAbsolute(path) {
  return path.startsWith('/') || /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\')
}

function resolvePath(cwd, path) {
  if (isAbsolute(path) || cwd == null || cwd === '') return path
  const separator = cwd.includes('\\') && !cwd.includes('/') ? '\\' : '/'
  return `${cwd.replace(/[/\\]+$/, '')}${separator}${path.replace(/^(?:\.?[/\\])+/, '')}`
}

function normalizePath(path) {
  if (!/(?:^|[/\\])\.\.?(?:[/\\]|$)/.test(path)) return path
  const separator = path.includes('\\') && !path.includes('/') ? '\\' : '/'
  const rooted = /^[/\\]/.test(path)
  const drive = /^[A-Za-z]:/.exec(path)?.[0] ?? ''
  const kept = []
  for (const segment of path.slice(drive.length).split(/[/\\]/)) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      if (kept.length > 0 && kept.at(-1) !== '..') kept.pop()
      else if (!rooted && drive === '') kept.push(segment)
    } else kept.push(segment)
  }
  const leading = rooted || drive !== '' ? separator : ''
  return `${drive}${leading}${kept.join(separator)}`
}

function singleResultText(block) {
  if (!('kind' in block) || block.content.length !== 1) return undefined
  const part = block.content[0]
  return part?.type === 'text' ? part.text : undefined
}

const OMISSION = /^\((?:Omitted [1-9][0-9]* bytes\.|More bytes were omitted\.)\) Full formatted result stored at: /
function hasSpillNotice(text) {
  return text.endsWith(')') && text.split('\n').some(line => OMISSION.test(line) && line.includes('. '))
}

function shellCall(block) {
  const parsed = parseCall(block)
  if (parsed?.name !== 'bash') return null
  const { command, description, timeoutMs, workdir, run_in_background: background } = parsed.args
  if (typeof command !== 'string' || command.trim() === '') return null
  if (timeoutMs !== undefined && (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0)) return null
  if (workdir !== undefined && typeof workdir !== 'string') return null
  if (background !== undefined && typeof background !== 'boolean') return null
  if (description === undefined) return { command, description, workdir: undefined, persistent: true, background: false }
  if (typeof description !== 'string' || description.trim() === '') return null
  return { command, description, workdir, persistent: false, background: background === true }
}

function parseExitStatus(text) {
  const signal = /\n\[killed by signal: ([^\]\n]+)\]$/.exec(text)
  if (signal?.[1] !== undefined) return { output: text.slice(0, signal.index), signal: signal[1] }
  const exit = /\n\[exit code: (-?\d+|null)\]$/.exec(text)
  if (exit?.[1] !== undefined) return { output: text.slice(0, exit.index), exitCode: exit[1] === 'null' ? null : Number(exit[1]) }
  return { output: text, exitCode: 0 }
}

function terminalModel(block, sessionCwd) {
  const call = shellCall(block)
  if (call === null) return null
  const done = 'kind' in block
  const recordedCwd = done && typeof block.meta === 'object' && block.meta !== null && !Array.isArray(block.meta) && typeof block.meta.cwd === 'string' && isAbsolute(block.meta.cwd)
    ? block.meta.cwd : undefined
  const requestedCwd = call.workdir !== undefined && isAbsolute(call.workdir) ? normalizePath(call.workdir) : undefined
  const cwd = !done ? requestedCwd : recordedCwd ?? (block.parentCallId === undefined
      ? call.workdir ? normalizePath(resolvePath(sessionCwd, call.workdir)) : sessionCwd
      : requestedCwd)
  if (!done) return { ...call, cwd, output: undefined, running: true }
  if (block.isError || call.persistent || (singleResultText(block) !== undefined && hasSpillNotice(singleResultText(block)))) return null
  if (call.background) return { ...call, cwd, output: undefined, running: false }
  const output = singleResultText(block)
  if (output === undefined) return null
  return { ...call, cwd, ...parseExitStatus(output), running: false }
}

function terminalFailed(model) {
  return model !== null && !model.running && !model.background && ((model.exitCode !== undefined && model.exitCode !== 0) || model.signal !== undefined)
}

function genericBodyModel(block, model, terminal) {
  const shell = shellCall(block)
  const settled = 'kind' in block
  return terminal === null && (model.state === 'error' || model.state === 'stopped'
    || settled && (shell?.persistent === true || shell?.background === true || hasSpillNotice(model.output ?? '')))
    && (model.bodyRaw !== null || model.output !== null)
}

module.exports = {
  resultText,
  rowModel,
  formatBody,
  hasSpillNotice,
  terminalModel,
  terminalFailed,
  genericBodyModel,
}
