var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import Schema from '@deepseek-ai/schemastery';
import fishFormatterModule from './fish-format.cjs';
import pythonFormatterModule from './python-format.cjs';
const { createFishFormatter } = fishFormatterModule;
const { createPythonFormatter } = pythonFormatterModule;
function sectionValue(section) {
    return typeof section === 'object' && section !== null && 'get' in section && typeof section.get === 'function'
        ? section.get()
        : section;
}
function preferenceSnapshot(config) {
    return {
        bash: sectionValue(config.bash),
        fish: sectionValue(config.fish),
        powershell: sectionValue(config.powershell),
        javascript: sectionValue(config.javascript),
        python: sectionValue(config.python),
    };
}
let PrettyPrintingService = (() => {
    let _classSuper = TypertRemoteService;
    let _instanceExtraInitializers = [];
    let _preferences_decorators;
    let _capabilities_decorators;
    let _formatFish_decorators;
    let _formatPython_decorators;
    return class PrettyPrintingService extends _classSuper {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            _preferences_decorators = [Remote('preferences')];
            _capabilities_decorators = [Remote('capabilities')];
            _formatFish_decorators = [Remote('formatFish')];
            _formatPython_decorators = [Remote('formatPython')];
            __esDecorate(this, null, _preferences_decorators, { kind: "method", name: "preferences", static: false, private: false, access: { has: obj => "preferences" in obj, get: obj => obj.preferences }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _capabilities_decorators, { kind: "method", name: "capabilities", static: false, private: false, access: { has: obj => "capabilities" in obj, get: obj => obj.capabilities }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _formatFish_decorators, { kind: "method", name: "formatFish", static: false, private: false, access: { has: obj => "formatFish" in obj, get: obj => obj.formatFish }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _formatPython_decorators, { kind: "method", name: "formatPython", static: false, private: false, access: { has: obj => "formatPython" in obj, get: obj => obj.formatPython }, metadata: _metadata }, null, _instanceExtraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        config = __runInitializers(this, _instanceExtraInitializers);
        static inject = ['subprocess', 'workingDirectory'];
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
        });
        formatFishSource;
        formatPythonSource;
        resolveExecutable;
        constructor(ctx, config) {
            super(ctx, 'prettyPrinting');
            this.config = config;
            const host = ctx;
            this.resolveExecutable = (command, signal) => host.subprocess.resolveExecutable(command, undefined, signal);
            host.on('webserver/index-inject', (table) => {
                table.push({ kind: 'global', name: '__DSH_PRETTY_PRINTING_CONFIG__', value: preferenceSnapshot(config) });
            });
            this.formatFishSource = createFishFormatter({
                resolveExecutable: (command, signal) => host.subprocess.resolveExecutable(command, undefined, signal),
                spawn: spec => host.subprocess.spawn(spec),
                cwd: host.workingDirectory.defaultDirectory,
            });
            this.formatPythonSource = createPythonFormatter({
                resolveExecutable: (command, signal) => host.subprocess.resolveExecutable(command, undefined, signal),
                spawn: spec => host.subprocess.spawn(spec),
                cwd: host.workingDirectory.defaultDirectory,
            });
        }
        preferences(signal) {
            void signal;
            return preferenceSnapshot(this.config);
        }
        async capabilities(signal) {
            const probe = async (command) => {
                try {
                    await this.resolveExecutable(command, signal);
                    return true;
                }
                catch {
                    return false;
                }
            };
            const [fishIndent, ruff, black] = await Promise.all([probe('fish_indent'), probe('ruff'), probe('black')]);
            return { fishIndent, ruff, black };
        }
        async formatFish(request, signal) {
            return this.formatFishSource(request?.text, signal);
        }
        async formatPython(request, signal) {
            return this.formatPythonSource(request?.text, signal);
        }
    };
})();
export default PrettyPrintingService;
