const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')

const source = fs.readFileSync(new URL('../src/client.js', `file://${__filename}`), 'utf8')

test('command, output and prompt share an explicit monospace-capable code font stack', () => {
  assert.ok(source.includes("--dsh-sh-code-family:var(--ds-font-family-code,'SF Mono'"))
  assert.ok(source.includes('Menlo,Courier,monospace)'))
  assert.ok(source.includes('.dsh-sh-command code{font:inherit;color:inherit}'))
  assert.ok(source.includes('font-family:var(--dsh-sh-code-family)'))
})

test('code size and line height follow the host code-font axis, not a fixed line height', () => {
  assert.ok(source.includes('--dsh-sh-code-size:var(--dsw-font-markdown-code-block-small-font-size,var(--dsh-code-font-size,11px))'))
  assert.ok(source.includes('--dsh-sh-code-line-height:var(--dsw-font-markdown-code-block-small-line-height,calc(16px + var(--dsh-code-font-delta,0px)))'))
  assert.ok(!source.includes('.dsh-sh-command,.dsh-sh-output{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;font:'))
})

test('row typography remains on the host secondary-content axis', () => {
  assert.ok(source.includes('font-size:var(--dsh-content-font-size-secondary,13px)'))
  assert.ok(source.includes('line-height:calc(24px + var(--dsh-content-font-delta,0px))'))
})

test('card title matches the native tool title without guessing an embedded interpreter', () => {
  assert.ok(source.includes("const en = { title: 'Bash'"))
  assert.ok(source.includes("const zh = { title: '运行命令'"))
  assert.ok(!source.includes("title: 'Fish'"))
  assert.ok(!source.includes("title: 'PowerShell'"))
})

test('settings cover embedded JavaScript and Python with their formatter engines', () => {
  assert.ok(source.includes("javascript: ['prettier']"))
  assert.ok(source.includes("python: ['ruff']"))
  assert.ok(source.includes("javascript: 'JavaScript'"))
})

test('settings mark unavailable host formatters and fall fish back to tree-sitter', () => {
  assert.ok(source.includes("engineUnavailable: '（未安装）'"))
  assert.ok(source.includes('settingsHelpFishMissing'))
  assert.ok(source.includes('effectiveEngine(language, draft[language].engine, caps)'))
  assert.ok(source.includes('effectiveEnabled(segment.language'))
  assert.ok(source.includes('disabled: !hasAvailableEngine(language, caps)'))
})

test('bash toolview shadows the native registration and the remote namespace is scoped-injected', () => {
  assert.ok(source.includes("ctx.inject(['remote.prettyPrinting']"))
  assert.ok(source.includes("inject: ['slots', 'locale', 'remote', 'configForms']"))
  assert.ok(source.includes('priority: -1'))
})

test('pipeline formatting is display-only and retains an original-layout control', () => {
  assert.ok(source.includes('navigator.clipboard.writeText(model.command)'))
  assert.ok(source.includes("setLayoutMode(formatted ? 'original' : 'formatted')"))
  assert.ok(source.includes("formatCommand: 'Format command'"))
  assert.ok(source.includes("originalLayout: '原始布局'"))
  assert.ok(source.includes('AUTO_FORMAT_MIN_CHARS = 100'))
})
