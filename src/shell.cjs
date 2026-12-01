const SUBCOMMANDS = {
  git: ['add', 'bisect', 'branch', 'checkout', 'cherry-pick', 'clean', 'clone', 'commit', 'config', 'diff', 'fetch', 'grep', 'init', 'log', 'merge', 'mv', 'pull', 'push', 'rebase', 'remote', 'reset', 'restore', 'revert', 'rm', 'show', 'stash', 'status', 'submodule', 'switch', 'tag', 'worktree'],
  npm: ['add', 'audit', 'build', 'ci', 'exec', 'init', 'install', 'link', 'list', 'ls', 'outdated', 'pack', 'publish', 'remove', 'run', 'start', 'test', 'uninstall', 'unlink', 'update', 'why'],
  pnpm: ['add', 'audit', 'build', 'create', 'dlx', 'exec', 'init', 'install', 'link', 'list', 'outdated', 'pack', 'publish', 'remove', 'run', 'start', 'test', 'uninstall', 'unlink', 'update', 'why'],
  yarn: ['add', 'build', 'create', 'dlx', 'exec', 'init', 'install', 'link', 'list', 'outdated', 'pack', 'publish', 'remove', 'run', 'start', 'test', 'uninstall', 'unlink', 'up', 'upgrade', 'why'],
  bun: ['add', 'build', 'create', 'exec', 'init', 'install', 'link', 'outdated', 'pack', 'pm', 'publish', 'remove', 'run', 'start', 'test', 'unlink', 'update', 'upgrade', 'x'],
  docker: ['attach', 'build', 'commit', 'compose', 'config', 'container', 'context', 'cp', 'create', 'diff', 'events', 'exec', 'export', 'history', 'image', 'images', 'import', 'info', 'inspect', 'kill', 'load', 'login', 'logout', 'logs', 'network', 'pause', 'port', 'ps', 'pull', 'push', 'rename', 'restart', 'rm', 'rmi', 'run', 'save', 'search', 'start', 'stats', 'stop', 'system', 'tag', 'top', 'unpause', 'update', 'version', 'volume', 'wait'],
  kubectl: ['annotate', 'apply', 'attach', 'auth', 'autoscale', 'certificate', 'cluster-info', 'completion', 'config', 'cordon', 'cp', 'create', 'debug', 'delete', 'describe', 'diff', 'drain', 'edit', 'events', 'exec', 'explain', 'expose', 'get', 'kustomize', 'label', 'logs', 'patch', 'plugin', 'port-forward', 'proxy', 'replace', 'rollout', 'run', 'scale', 'set', 'top', 'uncordon', 'version', 'wait'],
  cargo: ['add', 'bench', 'build', 'check', 'clean', 'clippy', 'doc', 'fetch', 'fix', 'fmt', 'generate-lockfile', 'init', 'install', 'locate-project', 'login', 'metadata', 'new', 'owner', 'package', 'pkgid', 'publish', 'read-manifest', 'remove', 'report', 'run', 'rustc', 'rustdoc', 'search', 'test', 'tree', 'uninstall', 'update', 'vendor', 'verify-project', 'version', 'yank'],
  go: ['build', 'bug', 'clean', 'doc', 'env', 'fix', 'fmt', 'generate', 'get', 'help', 'install', 'list', 'mod', 'run', 'sumdb', 'telemetry', 'test', 'tool', 'version', 'vet', 'work'],
  gh: ['alias', 'api', 'attestation', 'auth', 'browse', 'cache', 'codespace', 'completion', 'config', 'extension', 'gist', 'gpg-key', 'issue', 'label', 'org', 'pr', 'preview', 'project', 'release', 'repo', 'ruleset', 'run', 'search', 'secret', 'ssh-key', 'status', 'variable', 'workflow'],
  systemctl: ['cat', 'disable', 'edit', 'enable', 'help', 'is-active', 'is-enabled', 'is-failed', 'isolate', 'kill', 'list-dependencies', 'list-jobs', 'list-sockets', 'list-timers', 'list-unit-files', 'list-units', 'mask', 'reload', 'restart', 'show', 'start', 'status', 'stop', 'unmask'],
  brew: ['analytics', 'autoremove', 'bundle', 'casks', 'cleanup', 'commands', 'config', 'deps', 'desc', 'doctor', 'fetch', 'formulae', 'info', 'install', 'leaves', 'link', 'list', 'outdated', 'pin', 'reinstall', 'search', 'services', 'tap', 'uninstall', 'unlink', 'unpin', 'untap', 'update', 'upgrade', 'uses'],
}

const NESTED_SUBCOMMANDS = {
  'docker compose': ['build', 'config', 'cp', 'create', 'down', 'exec', 'images', 'kill', 'logs', 'ls', 'pause', 'port', 'ps', 'pull', 'push', 'restart', 'rm', 'run', 'scale', 'start', 'stats', 'stop', 'top', 'unpause', 'up', 'version', 'volumes', 'wait', 'watch'],
  'git remote': ['add', 'get-url', 'prune', 'remove', 'rename', 'set-head', 'set-url', 'show', 'update'],
  'git stash': ['apply', 'branch', 'clear', 'create', 'drop', 'list', 'pop', 'push', 'save', 'show', 'store'],
  'git submodule': ['absorbgitdirs', 'add', 'deinit', 'foreach', 'init', 'set-branch', 'set-url', 'status', 'summary', 'sync', 'update'],
  'git worktree': ['add', 'list', 'lock', 'move', 'prune', 'remove', 'repair', 'unlock'],
  'kubectl config': ['current-context', 'delete-cluster', 'delete-context', 'delete-user', 'get-clusters', 'get-contexts', 'get-users', 'rename-context', 'set', 'set-cluster', 'set-context', 'set-credentials', 'unset', 'use-context', 'view'],
  'go mod': ['download', 'edit', 'graph', 'init', 'tidy', 'vendor', 'verify', 'why'],
  'go work': ['edit', 'init', 'sync', 'use', 'vendor'],
}

for (const [key, values] of Object.entries({ ...SUBCOMMANDS, ...NESTED_SUBCOMMANDS })) {
  if (key.startsWith('git ') || key.startsWith('docker ') || key.startsWith('kubectl ') || key.startsWith('go ')) continue
  SUBCOMMANDS[key] = values
}
for (const [key, values] of Object.entries(SUBCOMMANDS)) SUBCOMMANDS[key] = new Set(values)
const NESTED = Object.fromEntries(Object.entries(NESTED_SUBCOMMANDS).map(([key, values]) => [key, new Set(values)]))
const COMMAND_PREFIXES = new Set(['sudo', 'doas', 'command', 'builtin', 'exec', 'nohup', 'env', 'time', 'xargs'])
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'until', 'do', 'done', 'case', 'esac', 'in', 'select', 'function'])
const PATH_OPTIONS = new Set(['-C', '-f', '--file', '--filename', '--output', '-o', '--out', '--prefix', '--cwd', '--git-dir', '--work-tree', '--config', '--config-file', '--env-file', '--project-directory'])
const PATH_EXTENSIONS = /\.(?:bash|sh|zsh|fish|py|js|jsx|mjs|cjs|ts|tsx|json|jsonc|ya?ml|toml|xml|html?|css|scss|md|txt|log|csv|sql|lock|conf|cfg|ini|env|patch|diff)(?:$|[?#])/i
const SPECIAL_PATHS = /^(?:Makefile|Dockerfile|Containerfile|README(?:\..*)?|LICENSE(?:\..*)?)$/i

function token(type, content, alias) {
  return { type, content, ...(alias === undefined ? {} : { alias }) }
}

function isPath(word) {
  return /^(?:\/|\.\.?\/|~(?:\/|$)|[A-Za-z]:[\\/]|\\\\)/.test(word)
    || word.includes('/') && !/^[a-z][a-z\d+.-]*:\/\//i.test(word)
    || PATH_EXTENSIONS.test(word) || SPECIAL_PATHS.test(word)
}

function isAssignment(word) {
  return /^[A-Za-z_][A-Za-z0-9_]*=/.test(word)
}

function variableEnd(text, start) {
  if (text[start] === '{') {
    let depth = 1
    for (let index = start + 1; index < text.length; index += 1) {
      if (text[index] === '{') depth += 1
      else if (text[index] === '}' && --depth === 0) return index + 1
    }
    return text.length
  }
  if (/^[0-9?@*#$!_-]$/.test(text[start] ?? '')) return start + 1
  const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(start))
  return match === null ? start : start + match[0].length
}

function quotedString(text, start, quote) {
  const pieces = []
  let plain = text[start]
  let index = start + 1
  while (index < text.length) {
    const char = text[index]
    if (char === quote) {
      plain += char
      index += 1
      break
    }
    if (quote === '"' && char === '\\' && index + 1 < text.length) {
      plain += char + text[index + 1]
      index += 2
      continue
    }
    if (quote === '"' && char === '$') {
      const end = variableEnd(text, index + 1)
      if (end > index + 1) {
        if (plain !== '') pieces.push(plain)
        pieces.push(token('shell-variable', text.slice(index, end)))
        plain = ''
        index = end
        continue
      }
    }
    plain += char
    index += 1
  }
  if (plain !== '') pieces.push(plain)
  return { end: index, token: token('string', pieces) }
}

function substitutionEnd(text, start, opening, closing) {
  if (opening === closing) {
    for (let index = start; index < text.length; index += 1) {
      if (text[index] === '\\') index += 1
      else if (text[index] === closing) return index
    }
    return text.length
  }
  let depth = 1
  let quote = null
  for (let index = start; index < text.length; index += 1) {
    const char = text[index]
    if (quote !== null) {
      if (char === '\\' && quote === '"') index += 1
      else if (char === quote) quote = null
      continue
    }
    if (char === "'" || char === '"') { quote = char; continue }
    if (char === opening) depth += 1
    else if (char === closing && --depth === 0) return index
  }
  return text.length
}

/** A conservative lexical Shell highlighter, not an execution or validation parser. */
function tokenizeShell(text, options = {}) {
  const output = []
  let index = 0
  let expectCommand = true
  let command = null
  let subcommands = null
  let commandPath = null
  let expectPath = false
  let expectDelimiter = false
  let endOptions = false
  let atWordStart = true

  if (options.heredocDelimiter !== undefined) {
    const match = new RegExp('^\\t*' + options.heredocDelimiter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\r)?').exec(text)
    if (match !== null) {
      output.push(token('string', match[0]))
      index = match[0].length
    }
  }
  if (options.leadingQuote !== undefined && text[index] === options.leadingQuote) {
    output.push(token('string', text[index]))
    index += 1
  }

  const reset = () => {
    expectCommand = true
    command = null
    subcommands = null
    commandPath = null
    expectPath = false
    expectDelimiter = false
    endOptions = false
  }

  while (index < text.length) {
    const char = text[index]
    if (/^\s$/.test(char)) {
      const end = index + 1
      output.push(char)
      index = end
      atWordStart = true
      if (char === '\n') reset()
      continue
    }
    if (char === '#' && atWordStart) {
      let end = text.indexOf('\n', index)
      if (end < 0) end = text.length
      output.push(token('comment', text.slice(index, end)))
      index = end
      continue
    }
    if (char === "'" || char === '"') {
      const quoted = quotedString(text, index, char)
      const raw = text.slice(index, quoted.end)
      const inner = raw.endsWith(char) ? raw.slice(1, -1) : raw.slice(1)
      const type = expectDelimiter ? 'string' : expectPath || isPath(inner) ? 'shell-path' : 'string'
      output.push(token(type, quoted.token.content))
      if (expectDelimiter || expectPath) {
        expectDelimiter = false
        expectPath = false
      }
      index = quoted.end
      atWordStart = false
      continue
    }
    if (char === '$' && text[index + 1] === '(') {
      const end = substitutionEnd(text, index + 2, '(', ')')
      output.push(token('shell-operator', '$('))
      output.push(...tokenizeShell(text.slice(index + 2, end)))
      if (end < text.length) output.push(token('shell-operator', ')'))
      index = end < text.length ? end + 1 : end
      atWordStart = false
      continue
    }
    if (char === '`') {
      const end = substitutionEnd(text, index + 1, '`', '`')
      output.push(token('shell-operator', '`'))
      output.push(...tokenizeShell(text.slice(index + 1, end)))
      if (end < text.length) output.push(token('shell-operator', '`'))
      index = end < text.length ? end + 1 : end
      atWordStart = false
      continue
    }
    if (char === '$' || char === '\\' || char === '*') {
      if (char === '$') {
        if (text[index + 1] === "'" || text[index + 1] === '"') {
          const quoted = quotedString(text, index + 1, text[index + 1])
          output.push(token('string', '$' + text.slice(index + 1, quoted.end)))
          index = quoted.end
        } else {
          const end = variableEnd(text, index + 1)
          if (end > index + 1) {
            output.push(token('shell-variable', text.slice(index, end)))
            index = end
          } else {
            output.push(token('shell-operator', '$'))
            index += 1
          }
        }
      } else {
        output.push(token(char === '*' ? 'shell-operator' : 'string', char + (text[index + 1] ?? '')))
        index += char === '\\' && index + 1 < text.length ? 2 : 1
      }
      atWordStart = false
      continue
    }
    const operator = /^(?:&&|\|\||>>|<<-|<<|>>|>|<|\||;|&|\(|\)|\{|\})/.exec(text.slice(index))
    if (operator !== null) {
      const value = operator[0]
      output.push(token('shell-operator', value))
      index += value.length
      atWordStart = true
      if (value.startsWith('<<')) expectDelimiter = true
      else if (/^(?:>>|>|<)$/.test(value)) expectPath = true
      else if (value === '(' || value === '{') reset()
      else if (value === ')' || value === '}') expectCommand = false
      else reset()
      continue
    }
    let end = index
    while (end < text.length && !/[\s'"`$\\;&|<>(){ }*]/.test(text[end])) end += 1
    if (end === index) {
      output.push(char)
      index += 1
      continue
    }
    const word = text.slice(index, end)
    index = end
    atWordStart = false

    if (expectCommand && isAssignment(word)) {
      const split = word.indexOf('=')
      const value = word.slice(split + 1)
      output.push(token('shell-variable', word.slice(0, split)), token('shell-operator', '='))
      if (value !== '') output.push(isPath(value) ? token('shell-path', value) : /^\d+(?:\.\d+)?$/.test(value) ? token('shell-number', value) : value)
      continue
    }
    if (expectDelimiter) {
      output.push(token('string', word))
      expectDelimiter = false
      continue
    }
    if (expectPath) {
      output.push(token(isPath(word) ? 'shell-path' : 'string', word))
      expectPath = false
      continue
    }
    if (!endOptions && (word === '--' || /^--?[A-Za-z0-9?]/.test(word))) {
      const equal = word.indexOf('=')
      const option = equal < 0 ? word : word.slice(0, equal)
      output.push(token('shell-option', option))
      if (equal >= 0) {
        const value = word.slice(equal + 1)
        output.push(token('shell-operator', '='))
        if (value !== '') output.push(isPath(value) ? token('shell-path', value) : value)
      } else if (PATH_OPTIONS.has(option)) expectPath = true
      if (word === '--') endOptions = true
      continue
    }
    if (KEYWORDS.has(word)) {
      output.push(token('keyword', word))
      if (!['in', 'fi', 'done', 'esac'].includes(word)) expectCommand = true
      continue
    }
    if (expectCommand) {
      output.push(token('shell-command', word))
      command = word.replace(/^.*[\\/]/, '')
      commandPath = command
      subcommands = SUBCOMMANDS[command] ?? null
      if (!COMMAND_PREFIXES.has(command)) expectCommand = false
      continue
    }
    if (subcommands?.has(word)) {
      output.push(token('shell-subcommand', word))
      commandPath = `${commandPath} ${word}`
      subcommands = NESTED[commandPath] ?? null
      continue
    }
    if (/^-?\d+(?:\.\d+)?$/.test(word)) output.push(token('shell-number', word))
    else if (isPath(word)) output.push(token('shell-path', word))
    else output.push(word)
  }
  return output
}

module.exports = { tokenizeShell, isPath, SUBCOMMANDS }
