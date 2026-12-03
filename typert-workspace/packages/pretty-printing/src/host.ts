import type { Context } from '@deepseek-ai/cordis'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import Schema from '@deepseek-ai/schemastery'
import fishFormatterModule from './fish-format.cjs'
import pythonFormatterModule from './python-format.cjs'
import type { FishFormatRequest, FishFormatResult, PrettyPrintingCapabilities, PrettyPrintingConfig, PythonFormatRequest, PythonFormatResult } from './contracts.ts'

export type { FishFormatRequest, FishFormatResult, PrettyPrintingCapabilities, PrettyPrintingConfig, PythonFormatRequest, PythonFormatResult } from './contracts.ts'
const { createFishFormatter } = fishFormatterModule
const { createPythonFormatter } = pythonFormatterModule

declare module '@deepseek-ai/cordis' {
  interface Context {
    prettyPrinting: PrettyPrintingService
  }
}

type ConfigSection<T> = T | { get(): T }

function sectionValue<T>(section: ConfigSection<T>): T {
  return typeof section === 'object' && section !== null && 'get' in section && typeof section.get === 'function'
    ? section.get()
    : section as T
}

function preferenceSnapshot(config: {
  bash: ConfigSection<PrettyPrintingConfig['bash']>
  fish: ConfigSection<PrettyPrintingConfig['fish']>
  powershell: ConfigSection<PrettyPrintingConfig['powershell']>
  javascript: ConfigSection<PrettyPrintingConfig['javascript']>
  python: ConfigSection<PrettyPrintingConfig['python']>
}): PrettyPrintingConfig {
  return {
    bash: sectionValue(config.bash),
    fish: sectionValue(config.fish),
    powershell: sectionValue(config.powershell),
    javascript: sectionValue(config.javascript),
    python: sectionValue(config.python),
  }
}

type RuntimeConfig = {
  [K in keyof PrettyPrintingConfig]: ConfigSection<PrettyPrintingConfig[K]>
}

export default class PrettyPrintingService extends TypertRemoteService {
  static inject = ['subprocess', 'workingDirectory']
  static Config = Schema.object({
    bash: Schema.object({
      enabled: Schema.boolean().default(true).description('启用 Bash 美化打印；关闭后仍保留语法高亮'),
      engine: Schema.union([Schema.const('sh-syntax'), Schema.const('tree-sitter')]).default('sh-syntax').description('Bash 格式化工具；Tree-sitter 仅做结构化布局'),
    }).default({}).volatile(),
    fish: Schema.object({
      enabled: Schema.boolean().default(true).description('启用 Fish 美化打印；关闭后仍保留语法高亮'),
      engine: Schema.union([Schema.const('fish-indent'), Schema.const('tree-sitter')]).default('fish-indent').description('Fish 格式化工具；fish-indent 是本机可选 Host 后端'),
    }).default({}).volatile(),
    powershell: Schema.object({
      enabled: Schema.boolean().default(true).description('启用 PowerShell 美化打印；关闭后仍保留语法高亮'),
      engine: Schema.union([Schema.const('prettier'), Schema.const('tree-sitter')]).default('prettier').description('PowerShell 格式化工具；Tree-sitter 仅做结构化布局'),
    }).default({}).volatile(),
    javascript: Schema.object({
      enabled: Schema.boolean().default(true).description('启用内联 JavaScript 美化打印；关闭后仍保留语法高亮'),
      engine: Schema.union([Schema.const('prettier')]).default('prettier').description('JavaScript 格式化工具；浏览器内 Prettier'),
    }).default({}).volatile(),
    python: Schema.object({
      enabled: Schema.boolean().default(true).description('启用内联 Python 美化打印；关闭后仍保留语法高亮'),
      engine: Schema.union([Schema.const('ruff')]).default('ruff').description('Python 格式化工具；Host 依次尝试 ruff、black，均未安装时仅保留高亮'),
    }).default({}).volatile(),
  })
  private formatFishSource: ReturnType<typeof createFishFormatter>
  private formatPythonSource: ReturnType<typeof createPythonFormatter>
  private resolveExecutable: (command: string, signal?: AbortSignal) => Promise<string>

  constructor(ctx: Context, private readonly config: RuntimeConfig) {
    super(ctx, 'prettyPrinting')
    const host = ctx as any
    this.resolveExecutable = (command, signal) => host.subprocess.resolveExecutable(command, undefined, signal)
    host.on('webserver/index-inject', (table: unknown[]) => {
      table.push({ kind: 'global', name: '__DSH_PRETTY_PRINTING_CONFIG__', value: preferenceSnapshot(config) })
    })
    this.formatFishSource = createFishFormatter({
      resolveExecutable: (command, signal) => host.subprocess.resolveExecutable(command, undefined, signal),
      spawn: spec => host.subprocess.spawn(spec),
      cwd: host.workingDirectory.defaultDirectory,
    })
    this.formatPythonSource = createPythonFormatter({
      resolveExecutable: (command, signal) => host.subprocess.resolveExecutable(command, undefined, signal),
      spawn: spec => host.subprocess.spawn(spec),
      cwd: host.workingDirectory.defaultDirectory,
    })
  }

  @Remote('preferences')
  preferences(signal: AbortSignal): PrettyPrintingConfig {
    void signal
    return preferenceSnapshot(this.config)
  }

  @Remote('capabilities')
  async capabilities(signal: AbortSignal): Promise<PrettyPrintingCapabilities> {
    const probe = async (command: string): Promise<boolean> => {
      try {
        await this.resolveExecutable(command, signal)
        return true
      } catch {
        return false
      }
    }
    const [fishIndent, ruff, black] = await Promise.all([probe('fish_indent'), probe('ruff'), probe('black')])
    return { fishIndent, ruff, black }
  }

  @Remote('formatFish')
  async formatFish(request: FishFormatRequest, signal: AbortSignal): Promise<FishFormatResult> {
    return this.formatFishSource(request?.text, signal)
  }

  @Remote('formatPython')
  async formatPython(request: PythonFormatRequest, signal: AbortSignal): Promise<PythonFormatResult> {
    return this.formatPythonSource(request?.text, signal)
  }
}
