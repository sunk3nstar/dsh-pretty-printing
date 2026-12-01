import type { FishFormatResult } from './contracts.ts'

export interface FishFormatterLimits {
  maxInputChars: number
  maxOutputBytes: number
  timeoutMs: number
}

export declare const DEFAULT_LIMITS: FishFormatterLimits
export declare function createFishFormatter(options: {
  resolveExecutable: (command: string, signal?: AbortSignal) => Promise<string>
  spawn: (spec: any) => any
  cwd: string
  limits?: FishFormatterLimits
}): (text: unknown, signal?: AbortSignal) => Promise<FishFormatResult>
