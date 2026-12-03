export interface PrettyPrintingConfig {
    bash: {
        enabled: boolean;
        engine: 'sh-syntax' | 'tree-sitter';
    };
    fish: {
        enabled: boolean;
        engine: 'fish-indent' | 'tree-sitter';
    };
    powershell: {
        enabled: boolean;
        engine: 'prettier' | 'tree-sitter';
    };
    javascript: {
        enabled: boolean;
        engine: 'prettier';
    };
    python: {
        enabled: boolean;
        engine: 'ruff';
    };
}
export interface PrettyPrintingCapabilities {
    fishIndent: boolean;
    ruff: boolean;
    black: boolean;
}
export interface FishFormatRequest {
    text: string;
}
export type FishFormatResult = {
    status: 'ok';
    text: string;
} | {
    status: 'unavailable';
} | {
    status: 'invalid';
    reason: 'input' | 'syntax';
} | {
    status: 'failed';
    reason: 'timeout' | 'spawn' | 'output-too-large' | 'no-output';
};
export interface PythonFormatRequest {
    text: string;
}
export type PythonFormatResult = {
    status: 'ok';
    text: string;
} | {
    status: 'unavailable';
} | {
    status: 'invalid';
    reason: 'input' | 'syntax';
} | {
    status: 'failed';
    reason: 'timeout' | 'spawn' | 'output-too-large' | 'no-output';
};
