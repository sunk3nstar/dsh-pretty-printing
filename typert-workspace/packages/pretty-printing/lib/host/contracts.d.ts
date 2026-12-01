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
