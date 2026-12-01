const test = require('node:test')
const assert = require('node:assert/strict')
const { tokenizeShell } = require('../src/shell.cjs')
const { tokenizeCommand, flattenTokens } = require('../src/highlight.cjs')

function flat(command, embedded = false) {
  const tokens = embedded ? tokenizeCommand(command).flatMap(segment => segment.tokens) : tokenizeShell(command)
  return flattenTokens(tokens)
}

function role(command, text, type) {
  return flat(command).some(token => token.text === text && token.types.includes(type))
}

const SAMPLES = [
  'git status --short && printf "%s\\n" "$HOME"',
  'docker compose -f ./compose.yml up -d --remove-orphans',
  'FOO=bar npm run build -- --mode production | tee /tmp/build.log',
  'echo $(git branch --show-current) > "./current branch.txt"',
]

for (const [index, sample] of SAMPLES.entries()) {
  test(`semantic sample ${index + 1} preserves every character`, () => {
    assert.equal(flat(sample).map(token => token.text).join(''), sample)
  })
}

test('command, subcommand, option, variable and operator have distinct roles', () => {
  const command = SAMPLES[0]
  assert.ok(role(command, 'git', 'shell-command'))
  assert.ok(role(command, 'status', 'shell-subcommand'))
  assert.ok(role(command, '--short', 'shell-option'))
  assert.ok(role(command, 'printf', 'shell-command'))
  assert.ok(role(command, '&&', 'shell-operator'))
  assert.ok(role(command, '$HOME', 'shell-variable'))
})

test('nested subcommands survive path-valued options', () => {
  const command = SAMPLES[1]
  assert.ok(role(command, 'docker', 'shell-command'))
  assert.ok(role(command, 'compose', 'shell-subcommand'))
  assert.ok(role(command, 'up', 'shell-subcommand'))
  assert.ok(role(command, '-f', 'shell-option'))
  assert.ok(role(command, './compose.yml', 'shell-path'))
  assert.ok(role(command, '--remove-orphans', 'shell-option'))
})

test('assignments, end-of-options and redirection targets are classified', () => {
  const command = SAMPLES[2]
  assert.ok(role(command, 'FOO', 'shell-variable'))
  assert.ok(role(command, 'npm', 'shell-command'))
  assert.ok(role(command, 'run', 'shell-subcommand'))
  assert.ok(role(command, '--', 'shell-option'))
  assert.ok(role(command, '/tmp/build.log', 'shell-path'))
  assert.ok(role(command, '|', 'shell-operator'))
})

test('command substitution recursively highlights its inner command', () => {
  const command = SAMPLES[3]
  assert.ok(role(command, 'git', 'shell-command'))
  assert.ok(role(command, 'branch', 'shell-subcommand'))
  assert.ok(role(command, '--show-current', 'shell-option'))
  assert.ok(role(command, '"./current branch.txt"', 'shell-path'))
})

test('ordinary arguments remain plain instead of receiving invented semantics', () => {
  const tokens = flat('echo hello world')
  assert.ok(tokens.some(token => token.text === 'hello' && token.types.length === 0))
  assert.ok(tokens.some(token => token.text === 'world' && token.types.length === 0))
})

test('a heredoc terminator is not mistaken for the next command', () => {
  const command = "python <<PY\nprint('ok')\nPY\ngit status"
  const tokens = tokenizeCommand(command).flatMap(segment => flattenTokens(segment.tokens))
  assert.ok(tokens.some(token => token.text === 'PY' && token.types.includes('string')))
  assert.ok(tokens.some(token => token.text === 'git' && token.types.includes('shell-command')))
  assert.ok(!tokens.some(token => token.text === 'PY' && token.types.includes('shell-command')))
})

test('inline-script closing quotes do not break the following Shell command', () => {
  const command = "python -c 'print(1)' && git status"
  const tokens = tokenizeCommand(command).flatMap(segment => flattenTokens(segment.tokens))
  assert.ok(tokens.some(token => token.text === 'git' && token.types.includes('shell-command')))
  assert.ok(tokens.some(token => token.text === 'status' && token.types.includes('shell-subcommand')))
  assert.equal(tokens.map(token => token.text).join(''), command)
})
