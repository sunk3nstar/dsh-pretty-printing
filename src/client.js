const { tokenizeCommand } = require('./highlight.cjs')
const { formatSegment } = require('./format.cjs')
const { resolveSegmentLayout } = require('./segment-layout.cjs')
const { segmentLayout } = require('./pipeline.cjs')
const { normalizePreferences } = require('./preferences.cjs')
const { normalizeCapabilities, effectiveEngine, effectiveEnabled, engineAvailable, hasAvailableEngine, pythonTool } = require('./capabilities.cjs')
const { paletteStyle } = require('./palette.cjs')
const { approvalRoot, approvalCommandOf, approvalDisplay } = require('./approval.cjs')
const { splitApprovalTitle } = require('./approval-title.cjs')
const remoteContribution = require('../lib/typert.remote-client.js').default

window.__ModuleLoader__.load({
  id: 'dsh-pretty-printing',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'pretty-printing'
    const MAX_HIGHLIGHT_CHARS = 200000
    const AUTO_FORMAT_MIN_CHARS = 100
    let formatFish = async () => null
    let formatPython = async () => null
    let preferences = normalizePreferences(globalThis.__DSH_PRETTY_PRINTING_CONFIG__)
    const preferenceListeners = new Set()
    const subscribePreferences = listener => {
      preferenceListeners.add(listener)
      return () => preferenceListeners.delete(listener)
    }
    const getPreferences = () => preferences
    const updatePreferences = value => {
      preferences = normalizePreferences(value)
      for (const listener of preferenceListeners) listener()
    }
    let capabilities = null
    const capabilityListeners = new Set()
    const subscribeCapabilities = listener => {
      capabilityListeners.add(listener)
      return () => capabilityListeners.delete(listener)
    }
    const getCapabilities = () => capabilities
    const updateCapabilities = value => {
      capabilities = value === null ? null : normalizeCapabilities(value)
      for (const listener of capabilityListeners) listener()
    }

    function firstLine(text) {
      const newline = text.indexOf('\n')
      return newline < 0 ? text : text.slice(0, newline)
    }

    function resultText(block) {
      const parts = block.content.map(part => part.type === 'text' ? part.text : JSON.stringify(part, null, 2))
      if (parts.length === 0 && block.error !== undefined) parts.push(`${block.error.name}: ${block.error.code}`)
      return parts.join('\n')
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
      const recordedCwd = done && typeof block.meta === 'object' && block.meta !== null && typeof block.meta.cwd === 'string' && isAbsolute(block.meta.cwd)
        ? block.meta.cwd : undefined
      const requestedCwd = call.workdir !== undefined && isAbsolute(call.workdir) ? normalizePath(call.workdir) : undefined
      const cwd = recordedCwd ?? (block.parentCallId === undefined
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

    function Icon({ path, size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, ...path.map((d, index) => h('path', { d, key: index })))
    }

    const ICONS = {
      terminal: ['M4 5h16v14H4z', 'm7 9 3 3-3 3', 'M13 15h4'],
      down: ['m7 10 5 5 5-5'],
      up: ['m7 14 5-5 5 5'],
      copy: ['M8 8h11v11H8z', 'M5 16H4V4h12v1'],
      inspect: ['M10 4H5v5', 'M14 4h5v5', 'M20 14v5h-5', 'M10 20H5v-5', 'M9 12h6'],
    }

    function tokenClass(token) {
      const aliases = token.alias === undefined ? [] : Array.isArray(token.alias) ? token.alias : [token.alias]
      return ['dsh-sh-token', `dsh-sh-${token.type}`, ...aliases.map(alias => `dsh-sh-${alias}`)]
        .map(name => name.replace(/[^A-Za-z0-9_-]/g, '-')).join(' ')
    }

    function renderTokens(tokens, prefix = 't') {
      return tokens.map((token, index) => {
        const key = `${prefix}-${index}`
        if (typeof token === 'string') return token
        const content = Array.isArray(token.content) ? token.content : [token.content]
        return h('span', { className: tokenClass(token), key }, ...renderTokens(content, key))
      })
    }

    function HighlightedCommand({ command, label, segments, layoutGroups, formatted }) {
      if (segments === null) return h('pre', { className: 'dsh-sh-command' }, h('code', { 'aria-label': label }, command))
      return h('pre', { className: `dsh-sh-command${formatted ? ' dsh-sh-formatted' : ''}` },
        h('code', { 'aria-label': label }, ...segments.map((segment, index) => {
          const lines = formatted ? layoutGroups[index] : [{ tokens: segment.tokens, indent: 0 }]
          const children = lines.map((line, lineIndex) => {
            const content = renderTokens(line.tokens, `s${index}-l${lineIndex}`)
            return formatted
              ? h('span', { className: 'dsh-sh-pipeline-line', 'data-indent': line.indent, key: `l${lineIndex}` }, ...content)
              : h(React.Fragment, { key: `l${lineIndex}` }, ...content)
          })
          return segment.embedded
            ? h('span', { className: 'dsh-sh-embedded', 'data-language': segment.language, key: `s${index}` }, ...children)
            : h(React.Fragment, { key: `s${index}` }, ...children)
        })))
    }

    function exitStatusText(model, t) {
      if (model.signal !== undefined) return t('signal', { signal: model.signal })
      if (model.exitCode == null) return t('noExitCode')
      return model.exitCode === 0 ? t('done') : t('exitCode', { code: model.exitCode })
    }

    function useSegmentLayouts(model, segments, preferences, capabilities) {
      const [cstLayout, setCstLayout] = React.useState(null)
      React.useEffect(() => {
        setCstLayout(null)
        if (segments === null) return undefined
        let active = true
        const controller = new AbortController()
        Promise.all(segments.map(segment => {
          const setting = preferences[segment.language]
          const engine = effectiveEngine(segment.language, setting?.engine, capabilities)
          const printingEnabled = effectiveEnabled(segment.language, setting?.enabled !== false, capabilities)
          return resolveSegmentLayout(segment,
            model.running || !printingEnabled ? null : text => formatSegment(segment, formatFish, formatPython, controller.signal, engine),
            undefined,
            printingEnabled)
        })).then(entries => { if (active) setCstLayout({ command: model.command, entries }) })
        return () => { active = false; controller.abort() }
      }, [segments, model.command, model.running, preferences, capabilities])
      const activeCst = cstLayout?.command === model.command ? cstLayout : null
      const layoutGroups = React.useMemo(() => segments?.map((segment, index) =>
        segmentLayout(activeCst?.entries[index].segment ?? segment, activeCst?.entries[index].breaks, activeCst !== null)
      ) ?? null, [segments, activeCst])
      const formattedSegments = activeCst?.entries.map(entry => entry.segment) ?? segments
      const hasLayout = layoutGroups?.some((lines, index) => lines.length > 1 || activeCst?.entries[index].formatterApplied === true) ?? false
      return { layoutGroups, formattedSegments, hasLayout }
    }

    function useCopyCommand(model, t, idleKey = 'copy') {
      const [copyState, setCopyState] = React.useState('idle')
      const timer = React.useRef(null)
      React.useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current) }, [])
      const showCopyState = state => {
        setCopyState(state)
        if (timer.current !== null) clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopyState('idle'), 1600)
      }
      const copy = async () => {
        if (navigator.clipboard == null) {
          showCopyState('failed')
          return
        }
        try {
          await navigator.clipboard.writeText(model.command)
          showCopyState('copied')
        } catch {
          showCopyState('failed')
        }
      }
      const copyLabel = copyState === 'copied' ? t('copied') : copyState === 'failed' ? t('copyFailed') : t(idleKey)
      return { copy, copyLabel, copyFailed: copyState === 'failed' }
    }

    function TerminalCard({ model, t }) {
      const [layoutMode, setLayoutMode] = React.useState('auto')
      const currentPreferences = React.useSyncExternalStore(subscribePreferences, getPreferences, getPreferences)
      const currentCapabilities = React.useSyncExternalStore(subscribeCapabilities, getCapabilities, getCapabilities)
      const segments = React.useMemo(() => model.command.length <= MAX_HIGHLIGHT_CHARS ? tokenizeCommand(model.command) : null, [model.command])
      const { layoutGroups, formattedSegments, hasLayout } = useSegmentLayouts(model, segments, currentPreferences, currentCapabilities)
      const formatted = hasLayout && (layoutMode === 'formatted' || layoutMode === 'auto' && model.command.length >= AUTO_FORMAT_MIN_CHARS)
      const { copy, copyLabel, copyFailed } = useCopyCommand(model, t)
      const status = model.running ? t('running') : model.background ? t('background') : exitStatusText(model, t)
      return h('section', { className: 'dsh-sh-terminal', 'aria-label': t('command') },
        h('div', { className: 'dsh-sh-terminal-bar' },
          h('span', { className: 'dsh-sh-cwd' }, model.cwd || t('command')),
          h('div', { className: 'dsh-sh-terminal-actions' },
            hasLayout && h('button', {
              type: 'button', className: 'dsh-sh-layout', onClick: () => setLayoutMode(formatted ? 'original' : 'formatted'),
              'aria-pressed': formatted, 'aria-label': formatted ? t('originalLayout') : t('formatCommand'),
            }, formatted ? t('originalLayout') : t('formatCommand')),
            h('button', { type: 'button', className: 'dsh-sh-copy', 'data-failed': copyFailed || undefined, onClick: copy, 'aria-label': copyLabel },
              h(Icon, { path: ICONS.copy, size: 14 }), copyLabel))),
        h('div', { className: 'dsh-sh-command-line' },
          h('span', { className: 'dsh-sh-prompt', 'aria-hidden': true }, '$'),
          h(HighlightedCommand, { command: model.command, label: t('command'), segments: formatted ? formattedSegments : segments, layoutGroups, formatted })),
        model.output !== undefined && h('div', { className: 'dsh-sh-output-wrap' },
          h('div', { className: 'dsh-sh-output-label' }, t('output')),
          model.output === ''
            ? h('span', { className: 'dsh-sh-no-output' }, t('noOutput'))
            : h('pre', { className: 'dsh-sh-output' }, model.output)),
        h('div', { className: 'dsh-sh-status', 'data-failed': terminalFailed(model) || undefined }, status))
    }

    const LANGUAGE_ENGINES = {
      bash: ['sh-syntax', 'tree-sitter'],
      fish: ['fish-indent', 'tree-sitter'],
      powershell: ['prettier', 'tree-sitter'],
      javascript: ['prettier'],
      python: ['ruff'],
    }
    const LANGUAGE_LABELS = { bash: 'Bash', fish: 'Fish', powershell: 'PowerShell', javascript: 'JavaScript', python: 'Python' }

    function useSettingsDraft(state, caps) {
      const [draft, setDraft] = React.useState(null)
      React.useEffect(() => {
        if (state?.status === 'ready') setDraft(normalizePreferences(state.value))
      }, [state?.status, state?.value])
      React.useEffect(() => {
        if (caps === null) return
        setDraft(current => {
          if (current === null) return current
          let next = current
          if (!caps.fishIndent && next.fish.engine === 'fish-indent') {
            next = { ...next, fish: { ...next.fish, engine: 'tree-sitter' } }
          }
          for (const language of Object.keys(LANGUAGE_ENGINES)) {
            if (!hasAvailableEngine(language, caps) && next[language].enabled) {
              next = { ...next, [language]: { ...next[language], enabled: false } }
            }
          }
          return next
        })
      }, [caps])
      return [draft, setDraft]
    }

    function sectionHelpKey(language, caps) {
      if (caps === null) return 'settingsHelp'
      if (language === 'fish' && !caps.fishIndent) return 'settingsHelpFishMissing'
      if (language === 'python' && !caps.ruff && !caps.black) return 'settingsHelpPythonMissing'
      return 'settingsHelp'
    }

    function saveStateText(saveState, writable, t) {
      if (saveState === 'saved') return t('settingsSaved')
      if (saveState === 'failed') return t('settingsFailed')
      return writable ? '' : t('settingsReadOnly')
    }

    function PrettyPrintingSettings({ view, configForm, refreshCapabilities, t }) {
      const [saveState, setSaveState] = React.useState('idle')
      const subscribe = React.useCallback(listener => configForm.subscribe(listener), [configForm])
      const getSnapshot = React.useCallback(() => configForm.getSnapshot(), [configForm])
      const state = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
      const caps = React.useSyncExternalStore(subscribeCapabilities, getCapabilities, getCapabilities)
      const [draft, setDraft] = useSettingsDraft(state, caps)
      React.useEffect(() => { void refreshCapabilities() }, [refreshCapabilities])
      if (view === 'summary') return t('settingsSummary')
      if (state?.status !== 'ready' || draft === null) {
        return h('p', { className: 'dsh-sh-settings-message', role: 'status' },
          t(state?.status === 'unavailable' ? 'settingsUnavailable' : 'settingsLoading'))
      }
      const saving = saveState === 'saving'
      const disabled = saving || !state.writable
      const update = (language, field, value) => {
        setDraft(current => ({ ...current, [language]: { ...current[language], [field]: value } }))
        setSaveState('idle')
      }
      const engineLabel = (language, engine) => {
        if (language === 'python') {
          const tool = pythonTool(caps)
          return tool === null ? `ruff / black${t('engineUnavailable')}` : tool
        }
        return engineAvailable(language, engine, caps) ? engine : engine + t('engineUnavailable')
      }
      const save = async event => {
        event.preventDefault()
        setSaveState('saving')
        try {
          const ops = Object.entries(draft).flatMap(([language, setting]) => [
            { op: 'set', path: [language, 'enabled'], value: setting.enabled },
            { op: 'set', path: [language, 'engine'], value: setting.engine },
          ])
          const accepted = await configForm.mutate(ops, state.revision)
          setSaveState(accepted ? 'saved' : 'failed')
        } catch {
          setSaveState('failed')
        }
      }
      return h('form', { className: 'dsh-sh-settings', onSubmit: save },
        h('style', null, CSS),
        h('p', { className: 'dsh-sh-settings-description' }, t('settingsDescription')),
        Object.keys(LANGUAGE_ENGINES).map(language => h('fieldset', { className: 'dsh-sh-settings-section', key: language, disabled },
          h('legend', null, LANGUAGE_LABELS[language] ?? language),
          h('label', { className: 'dsh-sh-settings-toggle' },
            h('input', {
              type: 'checkbox', checked: draft[language].enabled,
              disabled: !hasAvailableEngine(language, caps),
              onChange: event => update(language, 'enabled', event.currentTarget.checked),
            }), t('settingsEnabled')),
          h('label', { className: 'dsh-sh-settings-engine' },
            h('span', null, t('settingsEngine')),
            h('select', {
              value: effectiveEngine(language, draft[language].engine, caps),
              onChange: event => update(language, 'engine', event.currentTarget.value),
            }, LANGUAGE_ENGINES[language].map(engine => h('option', { value: engine, key: engine, disabled: !engineAvailable(language, engine, caps) }, engineLabel(language, engine))))),
          h('p', { className: 'dsh-sh-settings-help' }, t(sectionHelpKey(language, caps))))),
        h('div', { className: 'dsh-sh-settings-footer' },
          h('button', { type: 'submit', disabled }, saving ? t('settingsSaving') : t('settingsSave')),
          h('span', { role: 'status', 'data-error': saveState === 'failed' || undefined },
            saveStateText(saveState, state.writable, t))))
    }

    const ROW_STATUS_KEYS = { preparing: 'preparing', running: 'running', error: 'failed', stopped: 'stopped' }

    function rowSummary({ state, model, terminal, exitLabel }, t) {
      if (exitLabel !== null) return terminal?.description ?? model.summary
      if (state === 'error') return model.errorSummary ?? terminal?.description ?? model.summary
      if (state === 'stopped') return t('stopped')
      return terminal?.description ?? model.summary
    }

    function BashRow(props) {
      const { block, sessionId, useSessions, useDisclosure, inspect, t } = props
      const model = React.useMemo(() => rowModel(block), [block])
      const cwd = useSessions(list => list.byId[sessionId]?.cwd)
      const terminal = React.useMemo(() => terminalModel(block, cwd), [block, cwd])
      const failed = terminalFailed(terminal)
      const state = model.state === 'ok' && failed ? 'error' : model.state
      const { expanded, toggle } = useDisclosure()
      const shell = shellCall(block)
      const settled = 'kind' in block
      const genericBody = terminal === null && (model.state === 'error' || model.state === 'stopped'
        || settled && (shell?.persistent === true || shell?.background === true || hasSpillNotice(model.output ?? '')))
      const expandable = terminal !== null || genericBody
      const open = expanded && expandable
      const body = open && genericBody ? formatBody(model.bodyRaw) : null
      const exitLabel = terminal !== null && !terminal.running && !terminal.background && failed ? exitStatusText(terminal, t) : null
      const summary = rowSummary({ state, model, terminal, exitLabel }, t)
      const status = ROW_STATUS_KEYS[state] === undefined ? null : t(ROW_STATUS_KEYS[state])
      const keyboard = event => {
        if (!expandable || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        toggle()
      }
      return h('div', { className: 'dsh-sh-card' },
        h('style', null, paletteStyle() + CSS),
        h('div', {
          className: 'dsh-sh-row', 'data-state': state, 'data-expandable': expandable || undefined,
          role: expandable ? 'button' : undefined, tabIndex: expandable ? 0 : undefined,
          'aria-expanded': expandable ? open : undefined,
          onClick: expandable ? toggle : undefined, onKeyDown: expandable ? keyboard : undefined,
        },
          h('span', { className: 'dsh-sh-leading' }, h(Icon, { path: open ? ICONS.up : expandable ? ICONS.down : ICONS.terminal, size: 14 })),
          status !== null && h('span', { className: 'dsh-sh-sr-only' }, status),
          h('span', { className: 'dsh-sh-title' }, t('title')),
          h('span', { className: 'dsh-sh-separator', 'aria-hidden': true }),
          h('span', { className: `dsh-sh-summary${state === 'error' && exitLabel === null ? ' dsh-sh-error' : ''}` }, summary),
          exitLabel !== null && h('span', { className: 'dsh-sh-exit' }, h('span', { className: 'dsh-sh-exit-dot', 'aria-hidden': true }), exitLabel)),
        open && h('div', { className: 'dsh-sh-body' },
          terminal !== null ? h(TerminalCard, { model: terminal, t }) : h('div', { className: 'dsh-sh-generic' },
            body !== null && h('section', null, h('div', { className: 'dsh-sh-output-label' }, t('input')), h('pre', { className: 'dsh-sh-output' }, body)),
            model.output !== null && h('section', null, h('div', { className: 'dsh-sh-output-label' }, t('output')), h('pre', { className: 'dsh-sh-output', 'data-error': state === 'error' || undefined }, model.output))),
          inspect !== undefined && h('button', { type: 'button', className: 'dsh-sh-inspect', onClick: inspect }, h(Icon, { path: ICONS.inspect, size: 14 }), t('inspect'))))
    }

    function ApprovalDetail({ callId, useChat, t }) {
      const name = useChat(snapshot => approvalRoot(snapshot, callId)?.name ?? null)
      const argsRaw = useChat(snapshot => approvalRoot(snapshot, callId)?.argsRaw ?? null)
      const parsed = React.useMemo(() => name === null ? null : approvalCommandOf({ name, argsRaw }), [name, argsRaw])
      const display = approvalDisplay(parsed)
      const command = parsed?.command ?? ''
      const currentPreferences = React.useSyncExternalStore(subscribePreferences, getPreferences, getPreferences)
      const currentCapabilities = React.useSyncExternalStore(subscribeCapabilities, getCapabilities, getCapabilities)
      const segments = React.useMemo(() => display === 'pipeline' && command.length <= MAX_HIGHLIGHT_CHARS ? tokenizeCommand(command) : null, [display, command])
      // The pending call sits in the 'start' phase, but approval cards auto-apply
      // the language preferences: unlike the running tool card, formatters still run.
      const model = React.useMemo(() => ({ command, running: false }), [command])
      const { layoutGroups, formattedSegments, hasLayout } = useSegmentLayouts(model, segments, currentPreferences, currentCapabilities)
      const formatted = hasLayout && command.length >= AUTO_FORMAT_MIN_CHARS
      const { copy, copyLabel, copyFailed } = useCopyCommand(model, t, 'copyOriginal')
      if (display === 'none') return null
      if (display === 'raw') return h('div', { className: 'dsh-sh-approval' },
        h('style', null, paletteStyle() + CSS),
        h('pre', { className: 'dsh-sh-command' }, command))
      return h('div', { className: 'dsh-sh-approval' },
        h('style', null, paletteStyle() + CSS),
        h(HighlightedCommand, { command, label: t('command'), segments: formatted ? formattedSegments : segments, layoutGroups, formatted }),
        h('div', { className: 'dsh-sh-approval-actions' },
          h('button', { type: 'button', className: 'dsh-sh-copy', 'data-failed': copyFailed || undefined, onClick: copy, 'aria-label': copyLabel },
            h(Icon, { path: ICONS.copy, size: 14 }), copyLabel)))
    }

    // Plugin-manager escalation approvals embed compact JSON args between
    // localized natural-language parts in the card title. The approval card
    // factory is single-definition (not shadowable), so intercept the composer
    // chain only for plugin_manager approvals and hand the native factory a
    // beautified title node: JSON pretty-printed on its own block, prose wrapped.
    // Every other approval falls through to the native renderer untouched.
    function PluginManagerApproval({ matched, useChat, renderFactorySlot, resolveReason, t }) {
      const callId = matched.callId
      const argsRaw = useChat(snapshot => callId === undefined ? null : (approvalRoot(snapshot, callId)?.argsRaw ?? null))
      const reason = matched.displayReason === undefined ? matched.reason : resolveReason(matched.displayReason)
      const title = reason ?? t('escalation', { toolName: matched.toolName })
      const parts = React.useMemo(() => splitApprovalTitle(title, argsRaw), [title, argsRaw])
      const titleNode = parts === null ? title : h('div', { className: 'dsh-sh-approval-title' },
        parts.prefix !== '' && h('div', { className: 'dsh-sh-approval-lead' }, parts.prefix),
        h('pre', { className: 'dsh-sh-approval-json' }, parts.json),
        parts.suffix !== '' && h('div', { className: 'dsh-sh-approval-note' }, parts.suffix))
      return renderFactorySlot('conversation.approval.card', {
        requestKey: matched.key,
        title: titleNode,
        ...(callId === undefined ? {} : { callId }),
        canAnswer: () => matched.answerable,
        onAllow: () => matched.answer('allowed-once'),
        onReject: () => matched.answer('rejected'),
      })
    }

    const CSS = `
.dsh-sh-card{color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px));min-width:0}
.dsh-sh-row{display:flex;align-items:center;gap:7px;min-height:calc(24px + var(--dsh-content-font-delta,0px));padding:3px 6px;border-radius:6px;cursor:default;min-width:0}
.dsh-sh-row[data-expandable]{cursor:pointer}
.dsh-sh-row[data-expandable]:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-sh-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-sh-leading{display:inline-flex;flex:none;color:var(--dsw-alias-label-secondary)}
.dsh-sh-title{font-weight:500;flex:none;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px))}
.dsh-sh-separator{height:12px;width:1px;background:var(--dsw-alias-border-l2);flex:none}
.dsh-sh-summary{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);min-width:0;flex:1;font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px))}
.dsh-sh-summary.dsh-sh-error{color:var(--dsw-alias-state-error-primary)}
.dsh-sh-row[data-state=preparing] .dsh-sh-title,.dsh-sh-row[data-state=running] .dsh-sh-title{animation:dsh-sh-pulse 1.5s ease-in-out infinite}
.dsh-sh-exit{display:inline-flex;align-items:center;gap:5px;flex:none;padding:1px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;color:var(--dsw-alias-label-secondary);font-size:11px}
.dsh-sh-exit-dot{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-error-primary)}
.dsh-sh-body{position:relative;margin:4px 0 8px 25px;max-width:calc(100% - 25px)}
.dsh-sh-terminal,.dsh-sh-generic,.dsh-sh-approval{--dsh-sh-code-family:var(--ds-font-family-code,'SF Mono','JetBrains Mono','Fira Code',Consolas,'Liberation Mono',Menlo,Courier,monospace);--dsh-sh-code-size:var(--dsw-font-markdown-code-block-small-font-size,var(--dsh-code-font-size,11px));--dsh-sh-code-line-height:var(--dsw-font-markdown-code-block-small-line-height,calc(16px + var(--dsh-code-font-delta,0px)))}
.dsh-sh-terminal,.dsh-sh-generic{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-markdown-code-block);overflow:hidden}
.dsh-sh-approval{min-width:0;--dsh-sh-code-size:var(--dsh-content-font-size-secondary,13px);--dsh-sh-code-line-height:calc(20px + var(--dsh-content-font-delta,0px))}
.dsh-sh-approval-actions{display:flex;justify-content:flex-end;padding:2px 0 0}
.dsh-sh-approval-title{display:flex;flex-direction:column;gap:6px;min-width:0}
.dsh-sh-approval-lead{white-space:pre-wrap;overflow-wrap:anywhere}
.dsh-sh-approval-note{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;font-weight:400;line-height:20px;color:var(--dsw-alias-label-secondary)}
.dsh-sh-approval-json{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;font-family:var(--ds-font-family-code,'SF Mono','JetBrains Mono','Fira Code',Consolas,'Liberation Mono',Menlo,Courier,monospace);font-size:12px;font-weight:400;line-height:18px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-markdown-code-block);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:8px 10px}
.dsh-sh-terminal-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:5px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:11px}
.dsh-sh-cwd{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}
.dsh-sh-terminal-actions{display:inline-flex;align-items:center;gap:4px;flex:none}
.dsh-sh-copy,.dsh-sh-layout,.dsh-sh-inspect{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer;padding:2px 4px;border-radius:4px;white-space:nowrap}
.dsh-sh-copy:hover,.dsh-sh-layout:hover,.dsh-sh-inspect:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.dsh-sh-copy[data-failed]{color:var(--dsw-alias-state-error-primary)}
.dsh-sh-copy:focus-visible,.dsh-sh-layout:focus-visible,.dsh-sh-inspect:focus-visible{outline:2px solid var(--dsw-alias-brand-primary)}
.dsh-sh-command-line{display:grid;grid-template-columns:16px minmax(0,1fr);gap:4px;padding:10px 12px;background:var(--dsw-alias-bg-base)}
.dsh-sh-prompt{color:var(--dsw-alias-brand-primary);font-family:var(--dsh-sh-code-family);font-size:var(--dsh-sh-code-size);line-height:var(--dsh-sh-code-line-height)}
.dsh-sh-command,.dsh-sh-output{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;font-family:var(--dsh-sh-code-family);font-size:var(--dsh-sh-code-size);font-style:normal;font-weight:400;line-height:var(--dsh-sh-code-line-height);color:var(--dsw-alias-label-primary)}
.dsh-sh-command code{font:inherit;color:inherit}
.dsh-sh-formatted .dsh-sh-embedded{display:contents}
.dsh-sh-pipeline-line{display:block;min-height:var(--dsh-sh-code-line-height)}
.dsh-sh-pipeline-line[data-indent="1"]{padding-left:2ch}
.dsh-sh-pipeline-line[data-indent="2"]{padding-left:4ch}
.dsh-sh-output-label{padding:7px 12px 3px;color:var(--dsw-alias-label-secondary);font-size:11px}
.dsh-sh-output{padding:3px 12px 10px;max-height:420px;overflow:auto;color:var(--dsw-alias-label-secondary)}
.dsh-sh-output[data-error]{color:var(--dsw-alias-state-error-primary)}
.dsh-sh-no-output{display:block;padding:3px 12px 10px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsh-sh-output-wrap{border-top:1px solid var(--dsw-alias-border-l1)}
.dsh-sh-status{padding:4px 12px;border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-state-success-primary);font-size:11px}
.dsh-sh-status[data-failed]{color:var(--dsw-alias-state-error-primary)}
.dsh-sh-generic{padding-bottom:5px}
.dsh-sh-inspect{margin:6px 4px 0 0;float:right;font-size:12px}
.dsh-sh-token.dsh-sh-comment{color:var(--dsh-sh-palette-comment);font-style:italic}
.dsh-sh-token.dsh-sh-keyword,.dsh-sh-token.dsh-sh-important,.dsh-sh-token.dsh-sh-tag{color:var(--dsh-sh-palette-keyword)}
.dsh-sh-token.dsh-sh-string,.dsh-sh-token.dsh-sh-char,.dsh-sh-token.dsh-sh-regex,.dsh-sh-token.dsh-sh-template-string{color:var(--dsh-sh-palette-string)}
.dsh-sh-token.dsh-sh-number,.dsh-sh-token.dsh-sh-boolean,.dsh-sh-token.dsh-sh-constant,.dsh-sh-token.dsh-sh-symbol{color:var(--dsh-sh-palette-number)}
.dsh-sh-token.dsh-sh-function,.dsh-sh-token.dsh-sh-builtin,.dsh-sh-token.dsh-sh-class-name{color:var(--dsh-sh-palette-function)}
.dsh-sh-token.dsh-sh-variable,.dsh-sh-token.dsh-sh-property,.dsh-sh-token.dsh-sh-attr-name,.dsh-sh-token.dsh-sh-parameter{color:var(--dsh-sh-palette-variable)}
.dsh-sh-token.dsh-sh-operator{color:var(--dsh-sh-palette-operator)}
.dsh-sh-token.dsh-sh-punctuation{color:var(--dsh-sh-palette-punctuation)}
.dsh-sh-token.dsh-sh-shell-command{color:var(--dsh-sh-palette-shell-command);font-weight:600}
.dsh-sh-token.dsh-sh-shell-subcommand{color:var(--dsh-sh-palette-shell-subcommand);font-weight:500}
.dsh-sh-token.dsh-sh-shell-option{color:var(--dsh-sh-palette-shell-option)}
.dsh-sh-token.dsh-sh-shell-path{color:var(--dsh-sh-palette-shell-path);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--dsh-sh-palette-shell-path) 35%,transparent);text-underline-offset:2px}
.dsh-sh-token.dsh-sh-shell-variable{color:var(--dsh-sh-palette-shell-variable)}
.dsh-sh-token.dsh-sh-shell-operator{color:var(--dsh-sh-palette-shell-operator);font-weight:500}
.dsh-sh-token.dsh-sh-shell-number{color:var(--dsh-sh-palette-shell-number)}
.dsh-sh-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.dsh-sh-settings{display:grid;gap:16px;max-width:640px;color:var(--dsw-alias-label-primary)}
.dsh-sh-settings-description,.dsh-sh-settings-help,.dsh-sh-settings-message{margin:0;color:var(--dsw-alias-label-secondary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.6}
.dsh-sh-settings-section{display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,auto);gap:10px 20px;margin:0;padding:16px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px}
.dsh-sh-settings-section legend{padding:0 6px;font-weight:600}
.dsh-sh-settings-toggle{display:flex;align-items:center;gap:8px;min-height:32px}
.dsh-sh-settings-toggle input{width:16px;height:16px;accent-color:var(--dsw-alias-brand-primary)}
.dsh-sh-settings-engine{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--dsw-alias-label-secondary)}
.dsh-sh-settings-engine select{min-width:130px;padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit}
.dsh-sh-settings-help{grid-column:1/-1}
.dsh-sh-settings-footer{display:flex;align-items:center;gap:12px}
.dsh-sh-settings-footer button{padding:6px 16px;border:1px solid var(--dsw-alias-brand-primary);border-radius:6px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-on-color,var(--dsw-alias-bg-base));font:inherit;cursor:pointer}
.dsh-sh-settings-footer button:disabled{opacity:.5;cursor:not-allowed}
.dsh-sh-settings-footer button:focus-visible,.dsh-sh-settings-engine select:focus-visible,.dsh-sh-settings-toggle input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-sh-settings-footer [data-error]{color:var(--dsw-alias-state-error-primary)}
@keyframes dsh-sh-pulse{50%{opacity:.55}}
@media(prefers-reduced-motion:reduce){.dsh-sh-row[data-state=preparing] .dsh-sh-title,.dsh-sh-row[data-state=running] .dsh-sh-title{animation:none}}
`

    const en = {
      title: 'Bash',
      formatCommand: 'Format command',
      originalLayout: 'Original layout',
      running: 'Running',
      failed: 'Failed',
      stopped: 'Stopped',
      preparing: 'Preparing',
      input: 'Input',
      output: 'Output',
      inspect: 'Inspect',
      copy: 'Copy',
      copied: 'Copied',
      copyFailed: 'Copy failed — select the text manually',
      copyOriginal: 'Copy original',
      noOutput: 'No output',
      command: 'Shell command',
      exitCode: 'Exit {code}',
      signal: 'Signal {signal}',
      noExitCode: 'No exit code',
      done: 'Done',
      background: 'Started in background',
      settingsSummary: 'Choose formatting behavior for each language',
      settingsDescription: 'Formatting changes only the display. Copy always preserves the original command.',
      settingsEnabled: 'Enable pretty printing',
      settingsEngine: 'Formatter',
      settingsHelp: 'When disabled, semantic highlighting remains and the original layout is used. Tree-sitter uses structured layout without a dedicated formatter.',
      engineUnavailable: ' (not installed)',
      settingsHelpFishMissing: 'fish_indent is not installed on this Host; Fish falls back to Tree-sitter structured layout.',
      settingsHelpPythonMissing: 'Formatting needs ruff or black on the Host; neither is installed, so pretty printing is off by default and Python keeps highlighting only.',
      settingsLoading: 'Loading settings…',
      settingsUnavailable: 'Settings are unavailable. Reload the plugin and try again.',
      settingsSave: 'Save',
      settingsSaving: 'Saving…',
      settingsSaved: 'Saved',
      settingsFailed: 'Save failed. Your changes remain here for you to retry.',
      settingsReadOnly: 'This profile is read-only.',
    }
    const zh = {
      title: '运行命令',
      formatCommand: '格式化命令',
      originalLayout: '原始布局',
      running: '运行中',
      failed: '失败',
      stopped: '已停止',
      preparing: '准备中',
      input: '输入',
      output: '输出',
      inspect: '检查',
      copy: '复制',
      copied: '已复制',
      copyFailed: '复制失败，请手动选择文本',
      copyOriginal: '复制原文',
      noOutput: '无输出',
      command: 'Shell 指令',
      exitCode: '退出码 {code}',
      signal: '信号 {signal}',
      noExitCode: '无退出码',
      done: '完成',
      background: '已在后台启动',
      settingsSummary: '分别设置每种语言的美化打印方式',
      settingsDescription: '格式化仅改变显示，复制始终保留原始命令。',
      settingsEnabled: '启用美化打印',
      settingsEngine: '格式化工具',
      settingsHelp: '关闭后保留语义高亮并使用原始布局。Tree-sitter 仅做结构化布局，不调用专用格式化工具。',
      engineUnavailable: '（未安装）',
      settingsHelpFishMissing: '本机未安装 fish_indent，Fish 回退到 Tree-sitter 结构化布局。',
      settingsHelpPythonMissing: '格式化需要本机安装 ruff 或 black；当前均未安装，默认禁用美化打印，Python 仅保留高亮。',
      settingsLoading: '正在加载设置…',
      settingsUnavailable: '设置不可用，请重新加载插件后重试。',
      settingsSave: '保存',
      settingsSaving: '正在保存…',
      settingsSaved: '已保存',
      settingsFailed: '保存失败，修改仍保留，可重试。',
      settingsReadOnly: '此配置为只读。',
    }

    return {
      inject: ['slots', 'locale', 'remote', 'configForms'],
      async apply(ctx) {
        updatePreferences(globalThis.__DSH_PRETTY_PRINTING_CONFIG__)
        let refreshCapabilities = async () => {}
        try {
          const unmount = await ctx.remote.$mount(remoteContribution)
          ctx.effect(() => unmount, 'pretty printing Remote')
          // $mount provides the namespace service; only a scoped inject may wait for it,
          // never the top-level inject (that would deadlock before apply runs).
          ctx.inject(['remote:prettyPrinting'], inner => {
            formatFish = (request, signal) => inner.remote.prettyPrinting.formatFish(request, signal)
            formatPython = (request, signal) => inner.remote.prettyPrinting.formatPython(request, signal)
            let capabilityController = null
            refreshCapabilities = async () => {
              capabilityController?.abort()
              const controller = new AbortController()
              capabilityController = controller
              try {
                const value = await inner.remote.prettyPrinting.capabilities(controller.signal)
                if (capabilityController === controller) updateCapabilities(value)
              } catch {
                // Keep the last snapshot; an unknown Host leaves configured engines untouched.
              } finally {
                if (capabilityController === controller) capabilityController = null
              }
            }
            let preferenceController = null
            const refreshPreferences = async () => {
              preferenceController?.abort()
              const controller = new AbortController()
              preferenceController = controller
              try {
                const value = await inner.remote.prettyPrinting.preferences(controller.signal)
                if (preferenceController === controller) updatePreferences(value)
              } catch {
                // Keep the last valid snapshot when the Host is reconnecting or unloading.
              } finally {
                if (preferenceController === controller) preferenceController = null
              }
            }
            inner.effect(() => inner.remote.$on('settings/document-updated', ns => {
              if (ns === 'pretty-printing') void refreshPreferences()
            }), 'pretty printing preference updates')
            inner.effect(() => () => {
              preferenceController?.abort()
              capabilityController?.abort()
              formatFish = async () => null
              formatPython = async () => null
              updateCapabilities(null)
            }, 'pretty printing preference lifetime')
            void refreshPreferences()
            void refreshCapabilities()
          })
        } catch {
          // The UI remains available with CST fallback when the Host contract is not mounted.
        }
        ctx.effect(() => {
          const removeEnglish = ctx.locale.register(NS, 'en', en)
          const removeChinese = ctx.locale.register(NS, 'zh', zh)
          return () => { removeEnglish(); removeChinese() }
        }, 'pretty printing locales')
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview', key: 'bash', locale: NS, priority: -1,
        }, BashRow))
        ctx.slots.inject('conversation.approval.detail', () => ctx.slots.register({
          name: 'conversation.approval.detail', locale: NS, priority: -1,
        }, ApprovalDetail))
        ctx.slots.inject('conversation.composer', () => ctx.slots.register({
          name: 'conversation.composer', priority: 0,
          select: ({ pendingInteraction }) => pendingInteraction?.kind === 'approval' && pendingInteraction.toolName === 'plugin_manager' ? pendingInteraction : null,
          locale: 'approval',
          inject: () => ({ resolveReason: reason => ctx.locale.resolveText(reason) }),
        }, PluginManagerApproval))
        const configForm = ctx.configForms.get('pretty-printing')
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-pretty-printing', locale: NS,
          inject: () => ({ configForm, refreshCapabilities }),
        }, PrettyPrintingSettings))
      },
    }
  },
})
