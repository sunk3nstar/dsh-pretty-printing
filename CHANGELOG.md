# Changelog

本项目所有显著变更将记录于此文件。

格式基于 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)，
并遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.4.0] - 2027-01-02

### Added
- 美化打印扩展到工具审批卡：`bash` 命令详情自动按语言偏好高亮与格式化，新增「复制原文」按钮，多行命令保留换行
- 插件管理器（`plugin_manager`）审批卡标题美化：JSON 参数缩进格式化、自然语言换行显示，允许/拒绝等决策交互保持原生

### Changed
- 插件要求 DSH ≥ 0.4.0-rc.2（`engines.dsh`），升级 typert 协议/生成器以兼容 cordis 4.3.0

### Fixed
- 修复升级到 DSH 0.4.0 后 host 插件无法加载的问题（旧 typert 协议在 cordis 4.3.0 下访问 `ctx.root` 报错）
- 修复 Bash 多段结果拼接在上一段已以换行结尾时多插入空行的问题，与原生拼接行为一致
- 修复运行中的 Bash 卡片过早显示会话工作目录或解析后的相对 `workdir` 的问题；现在仅在请求为绝对路径时显示，结果到达后使用记录的 `cwd`
- 修复空的失败/停止结果仍显示可展开空面板的问题
- 非 Bash 审批详情交还原生文本渲染，不再套用自定义 `<pre>` 包装

## [0.3.0] - 2026-12-09

### Added
- 支持对 shell 命令内联的 Node.js 与 Python 代码块进行格式化
- AGENTS.md 增加项目约定：提交遵循 Conventional Commits，版本号遵循 SemVer

### Changed
- 配置界面正确显示各语言在本机的实际支持程度：如本机无 `fish_indent` 时，fish 的默认状态为 tree-sitter

### Fixed
- 将「shell」标记还原为原生的「执行命令」标记
- 没有任何回退方案可用的语言（如未安装 ruff/black 的 Python），默认状态改为禁用美化打印
