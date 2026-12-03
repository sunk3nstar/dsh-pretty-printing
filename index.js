var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// typert-workspace/packages/pretty-printing/lib/host/fish-format.cjs
var require_fish_format = __commonJS({
  "typert-workspace/packages/pretty-printing/lib/host/fish-format.cjs"(exports, module) {
    "use strict";
    var DEFAULT_LIMITS = { maxInputChars: 2e5, maxOutputBytes: 1e6, timeoutMs: 1e3 };
    function createFishFormatter2({ resolveExecutable, spawn, cwd, limits = DEFAULT_LIMITS }) {
      let executable;
      async function executablePath(signal) {
        if (executable !== void 0) return executable;
        try {
          const resolved = await resolveExecutable("fish_indent", signal);
          executable = resolved;
          return resolved;
        } catch {
          return null;
        }
      }
      return async function formatFish(text, signal) {
        if (typeof text !== "string" || text.trim() === "" || text.length > limits.maxInputChars) {
          return { status: "invalid", reason: "input" };
        }
        const controller = new AbortController();
        const abort = () => controller.abort();
        const timer = setTimeout(abort, limits.timeoutMs);
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted) controller.abort();
        try {
          const path = await executablePath(controller.signal);
          if (path === null) return controller.signal.aborted ? { status: "failed", reason: "timeout" } : { status: "unavailable" };
          if (controller.signal.aborted) return { status: "failed", reason: "timeout" };
          const handle = spawn({
            argv: [path],
            cwd,
            env: { LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TERM: "dumb" },
            stdio: {
              stdin: { data: text },
              stdout: { maxBytes: limits.maxOutputBytes },
              stderr: { maxBytes: 16e3 }
            },
            graceMs: 100,
            signal: controller.signal
          });
          const outcome = await handle.done;
          const stdout = handle.collected.stdout?.readFrom(0);
          if (stdout?.lossy) return { status: "failed", reason: "output-too-large" };
          if (controller.signal.aborted) return { status: "failed", reason: "timeout" };
          if (outcome.exitCode !== 0) return { status: "invalid", reason: "syntax" };
          if (stdout === void 0) return { status: "failed", reason: "no-output" };
          return { status: "ok", text: stdout.text };
        } catch {
          return { status: "failed", reason: controller.signal.aborted ? "timeout" : "spawn" };
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
        }
      };
    }
    module.exports = { createFishFormatter: createFishFormatter2, DEFAULT_LIMITS };
  }
});

// typert-workspace/packages/pretty-printing/lib/host/python-format.cjs
var require_python_format = __commonJS({
  "typert-workspace/packages/pretty-printing/lib/host/python-format.cjs"(exports, module) {
    "use strict";
    var DEFAULT_LIMITS = { maxInputChars: 2e5, maxOutputBytes: 1e6, timeoutMs: 2e3 };
    var CANDIDATES = [
      { command: "ruff", argv: (path) => [path, "format", "--no-cache", "-"] },
      { command: "black", argv: (path) => [path, "--quiet", "-"] }
    ];
    function createPythonFormatter2({ resolveExecutable, spawn, cwd, limits = DEFAULT_LIMITS }) {
      let resolved;
      async function resolveCandidate(signal) {
        if (resolved !== void 0) return resolved;
        for (const candidate of CANDIDATES) {
          if (signal?.aborted) return null;
          try {
            const path = await resolveExecutable(candidate.command, signal);
            resolved = { candidate, path };
            return resolved;
          } catch {
          }
        }
        return null;
      }
      return async function formatPython(text, signal) {
        if (typeof text !== "string" || text.trim() === "" || text.length > limits.maxInputChars) {
          return { status: "invalid", reason: "input" };
        }
        const controller = new AbortController();
        const abort = () => controller.abort();
        const timer = setTimeout(abort, limits.timeoutMs);
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted) controller.abort();
        try {
          const found = await resolveCandidate(controller.signal);
          if (found === null) return controller.signal.aborted ? { status: "failed", reason: "timeout" } : { status: "unavailable" };
          if (controller.signal.aborted) return { status: "failed", reason: "timeout" };
          const handle = spawn({
            argv: found.candidate.argv(found.path),
            cwd,
            env: { LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TERM: "dumb" },
            stdio: {
              stdin: { data: text },
              stdout: { maxBytes: limits.maxOutputBytes },
              stderr: { maxBytes: 16e3 }
            },
            graceMs: 100,
            signal: controller.signal
          });
          const outcome = await handle.done;
          const stdout = handle.collected.stdout?.readFrom(0);
          if (stdout?.lossy) return { status: "failed", reason: "output-too-large" };
          if (controller.signal.aborted) return { status: "failed", reason: "timeout" };
          if (outcome.exitCode !== 0) return { status: "invalid", reason: "syntax" };
          if (stdout === void 0) return { status: "failed", reason: "no-output" };
          return { status: "ok", text: stdout.text };
        } catch {
          return { status: "failed", reason: controller.signal.aborted ? "timeout" : "spawn" };
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
        }
      };
    }
    module.exports = { createPythonFormatter: createPythonFormatter2, DEFAULT_LIMITS, CANDIDATES };
  }
});

// typert-workspace/packages/pretty-printing/lib/host/host.js
var import_fish_format = __toESM(require_fish_format(), 1);
var import_python_format = __toESM(require_python_format(), 1);
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import Schema from "@deepseek-ai/schemastery";
var __runInitializers = function(thisArg, initializers, value) {
  var useValue = arguments.length > 2;
  for (var i = 0; i < initializers.length; i++) {
    value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
  }
  return useValue ? value : void 0;
};
var __esDecorate = function(ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
  function accept(f) {
    if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected");
    return f;
  }
  var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
  var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
  var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
  var _, done = false;
  for (var i = decorators.length - 1; i >= 0; i--) {
    var context = {};
    for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
    for (var p in contextIn.access) context.access[p] = contextIn.access[p];
    context.addInitializer = function(f) {
      if (done) throw new TypeError("Cannot add initializers after decoration has completed");
      extraInitializers.push(accept(f || null));
    };
    var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
    if (kind === "accessor") {
      if (result === void 0) continue;
      if (result === null || typeof result !== "object") throw new TypeError("Object expected");
      if (_ = accept(result.get)) descriptor.get = _;
      if (_ = accept(result.set)) descriptor.set = _;
      if (_ = accept(result.init)) initializers.unshift(_);
    } else if (_ = accept(result)) {
      if (kind === "field") initializers.unshift(_);
      else descriptor[key] = _;
    }
  }
  if (target) Object.defineProperty(target, contextIn.name, descriptor);
  done = true;
};
var { createFishFormatter } = import_fish_format.default;
var { createPythonFormatter } = import_python_format.default;
function sectionValue(section) {
  return typeof section === "object" && section !== null && "get" in section && typeof section.get === "function" ? section.get() : section;
}
function preferenceSnapshot(config) {
  return {
    bash: sectionValue(config.bash),
    fish: sectionValue(config.fish),
    powershell: sectionValue(config.powershell),
    javascript: sectionValue(config.javascript),
    python: sectionValue(config.python)
  };
}
var PrettyPrintingService = (() => {
  let _classSuper = TypertRemoteService;
  let _instanceExtraInitializers = [];
  let _preferences_decorators;
  let _capabilities_decorators;
  let _formatFish_decorators;
  let _formatPython_decorators;
  return class PrettyPrintingService extends _classSuper {
    static {
      const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
      _preferences_decorators = [Remote("preferences")];
      _capabilities_decorators = [Remote("capabilities")];
      _formatFish_decorators = [Remote("formatFish")];
      _formatPython_decorators = [Remote("formatPython")];
      __esDecorate(this, null, _preferences_decorators, { kind: "method", name: "preferences", static: false, private: false, access: { has: (obj) => "preferences" in obj, get: (obj) => obj.preferences }, metadata: _metadata }, null, _instanceExtraInitializers);
      __esDecorate(this, null, _capabilities_decorators, { kind: "method", name: "capabilities", static: false, private: false, access: { has: (obj) => "capabilities" in obj, get: (obj) => obj.capabilities }, metadata: _metadata }, null, _instanceExtraInitializers);
      __esDecorate(this, null, _formatFish_decorators, { kind: "method", name: "formatFish", static: false, private: false, access: { has: (obj) => "formatFish" in obj, get: (obj) => obj.formatFish }, metadata: _metadata }, null, _instanceExtraInitializers);
      __esDecorate(this, null, _formatPython_decorators, { kind: "method", name: "formatPython", static: false, private: false, access: { has: (obj) => "formatPython" in obj, get: (obj) => obj.formatPython }, metadata: _metadata }, null, _instanceExtraInitializers);
      if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
    }
    config = __runInitializers(this, _instanceExtraInitializers);
    static inject = ["subprocess", "workingDirectory"];
    static Config = Schema.object({
      bash: Schema.object({
        enabled: Schema.boolean().default(true).description("\u542F\u7528 Bash \u7F8E\u5316\u6253\u5370\uFF1B\u5173\u95ED\u540E\u4ECD\u4FDD\u7559\u8BED\u6CD5\u9AD8\u4EAE"),
        engine: Schema.union([Schema.const("sh-syntax"), Schema.const("tree-sitter")]).default("sh-syntax").description("Bash \u683C\u5F0F\u5316\u5DE5\u5177\uFF1BTree-sitter \u4EC5\u505A\u7ED3\u6784\u5316\u5E03\u5C40")
      }).default({}).volatile(),
      fish: Schema.object({
        enabled: Schema.boolean().default(true).description("\u542F\u7528 Fish \u7F8E\u5316\u6253\u5370\uFF1B\u5173\u95ED\u540E\u4ECD\u4FDD\u7559\u8BED\u6CD5\u9AD8\u4EAE"),
        engine: Schema.union([Schema.const("fish-indent"), Schema.const("tree-sitter")]).default("fish-indent").description("Fish \u683C\u5F0F\u5316\u5DE5\u5177\uFF1Bfish-indent \u662F\u672C\u673A\u53EF\u9009 Host \u540E\u7AEF")
      }).default({}).volatile(),
      powershell: Schema.object({
        enabled: Schema.boolean().default(true).description("\u542F\u7528 PowerShell \u7F8E\u5316\u6253\u5370\uFF1B\u5173\u95ED\u540E\u4ECD\u4FDD\u7559\u8BED\u6CD5\u9AD8\u4EAE"),
        engine: Schema.union([Schema.const("prettier"), Schema.const("tree-sitter")]).default("prettier").description("PowerShell \u683C\u5F0F\u5316\u5DE5\u5177\uFF1BTree-sitter \u4EC5\u505A\u7ED3\u6784\u5316\u5E03\u5C40")
      }).default({}).volatile(),
      javascript: Schema.object({
        enabled: Schema.boolean().default(true).description("\u542F\u7528\u5185\u8054 JavaScript \u7F8E\u5316\u6253\u5370\uFF1B\u5173\u95ED\u540E\u4ECD\u4FDD\u7559\u8BED\u6CD5\u9AD8\u4EAE"),
        engine: Schema.union([Schema.const("prettier")]).default("prettier").description("JavaScript \u683C\u5F0F\u5316\u5DE5\u5177\uFF1B\u6D4F\u89C8\u5668\u5185 Prettier")
      }).default({}).volatile(),
      python: Schema.object({
        enabled: Schema.boolean().default(true).description("\u542F\u7528\u5185\u8054 Python \u7F8E\u5316\u6253\u5370\uFF1B\u5173\u95ED\u540E\u4ECD\u4FDD\u7559\u8BED\u6CD5\u9AD8\u4EAE"),
        engine: Schema.union([Schema.const("ruff")]).default("ruff").description("Python \u683C\u5F0F\u5316\u5DE5\u5177\uFF1BHost \u4F9D\u6B21\u5C1D\u8BD5 ruff\u3001black\uFF0C\u5747\u672A\u5B89\u88C5\u65F6\u4EC5\u4FDD\u7559\u9AD8\u4EAE")
      }).default({}).volatile()
    });
    formatFishSource;
    formatPythonSource;
    resolveExecutable;
    constructor(ctx, config) {
      super(ctx, "prettyPrinting");
      this.config = config;
      const host = ctx;
      this.resolveExecutable = (command, signal) => host.subprocess.resolveExecutable(command, void 0, signal);
      host.on("webserver/index-inject", (table) => {
        table.push({ kind: "global", name: "__DSH_PRETTY_PRINTING_CONFIG__", value: preferenceSnapshot(config) });
      });
      this.formatFishSource = createFishFormatter({
        resolveExecutable: (command, signal) => host.subprocess.resolveExecutable(command, void 0, signal),
        spawn: (spec) => host.subprocess.spawn(spec),
        cwd: host.workingDirectory.defaultDirectory
      });
      this.formatPythonSource = createPythonFormatter({
        resolveExecutable: (command, signal) => host.subprocess.resolveExecutable(command, void 0, signal),
        spawn: (spec) => host.subprocess.spawn(spec),
        cwd: host.workingDirectory.defaultDirectory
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
        } catch {
          return false;
        }
      };
      const [fishIndent, ruff, black] = await Promise.all([probe("fish_indent"), probe("ruff"), probe("black")]);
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
var host_default = PrettyPrintingService;
export {
  host_default as default
};
