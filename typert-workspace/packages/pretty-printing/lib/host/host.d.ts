import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import Schema from '@deepseek-ai/schemastery';
import type { FishFormatRequest, FishFormatResult, PrettyPrintingCapabilities, PrettyPrintingConfig, PythonFormatRequest, PythonFormatResult } from './contracts.ts';
export type { FishFormatRequest, FishFormatResult, PrettyPrintingCapabilities, PrettyPrintingConfig, PythonFormatRequest, PythonFormatResult } from './contracts.ts';
declare module '@deepseek-ai/cordis' {
    interface Context {
        prettyPrinting: PrettyPrintingService;
    }
}
type ConfigSection<T> = T | {
    get(): T;
};
type RuntimeConfig = {
    [K in keyof PrettyPrintingConfig]: ConfigSection<PrettyPrintingConfig[K]>;
};
export default class PrettyPrintingService extends TypertRemoteService {
    private readonly config;
    static inject: string[];
    static Config: Schema<Schemastery.ObjectS<NoInfer<{
        bash: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"sh-syntax" | "tree-sitter", "sh-syntax" | "tree-sitter", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"sh-syntax" | "tree-sitter", "sh-syntax" | "tree-sitter", "defined">;
        }>>>, "volatile-defined">;
        fish: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "fish-indent", "tree-sitter" | "fish-indent", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "fish-indent", "tree-sitter" | "fish-indent", "defined">;
        }>>>, "volatile-defined">;
        powershell: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "prettier", "tree-sitter" | "prettier", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "prettier", "tree-sitter" | "prettier", "defined">;
        }>>>, "volatile-defined">;
        javascript: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"prettier", "prettier", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"prettier", "prettier", "defined">;
        }>>>, "volatile-defined">;
        python: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"ruff", "ruff", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"ruff", "ruff", "defined">;
        }>>>, "volatile-defined">;
    }>>, Schemastery.ObjectT<NoInfer<{
        bash: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"sh-syntax" | "tree-sitter", "sh-syntax" | "tree-sitter", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"sh-syntax" | "tree-sitter", "sh-syntax" | "tree-sitter", "defined">;
        }>>>, "volatile-defined">;
        fish: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "fish-indent", "tree-sitter" | "fish-indent", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "fish-indent", "tree-sitter" | "fish-indent", "defined">;
        }>>>, "volatile-defined">;
        powershell: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "prettier", "tree-sitter" | "prettier", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"tree-sitter" | "prettier", "tree-sitter" | "prettier", "defined">;
        }>>>, "volatile-defined">;
        javascript: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"prettier", "prettier", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"prettier", "prettier", "defined">;
        }>>>, "volatile-defined">;
        python: Schema<NoInfer<Schemastery.ObjectS<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"ruff", "ruff", "defined">;
        }>>>, NoInfer<Schemastery.ObjectT<NoInfer<{
            enabled: Schema<boolean, boolean, "defined">;
            engine: Schema<"ruff", "ruff", "defined">;
        }>>>, "volatile-defined">;
    }>>, "plain">;
    private formatFishSource;
    private formatPythonSource;
    private resolveExecutable;
    constructor(ctx: Context, config: RuntimeConfig);
    preferences(signal: AbortSignal): PrettyPrintingConfig;
    capabilities(signal: AbortSignal): Promise<PrettyPrintingCapabilities>;
    formatFish(request: FishFormatRequest, signal: AbortSignal): Promise<FishFormatResult>;
    formatPython(request: PythonFormatRequest, signal: AbortSignal): Promise<PythonFormatResult>;
}
