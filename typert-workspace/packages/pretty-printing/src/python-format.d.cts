import type { PythonFormatResult } from './contracts.ts'

export interface PythonFormatterLimits {
  maxInputChars: number
  maxOutputBytes: number
  timeoutMs: number
}

export declare const DEFAULT_LIMITS: PythonFormatterLimits
export declare function createPythonFormatter(options: {
  resolveExecutable: (command: string, signal?: AbortSignal) => Promise<string>
  spawn: (spec: any) => any
  cwd: string
  limits?: PythonFormatterLimits
}): (text: unknown, signal?: AbortSignal) => Promise<PythonFormatResult>