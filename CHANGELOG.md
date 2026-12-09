# Changelog

本项目所有显著变更将记录于此文件。

格式基于 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)，
并遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.3.0] - 2026-12-09

### Added
- 支持对 shell 命令内联的 Node.js 与 Python 代码块进行格式化
- AGENTS.md 增加项目约定：提交遵循 Conventional Commits，版本号遵循 SemVer

### Changed
- 配置界面正确显示各语言在本机的实际支持程度：如本机无 `fish_indent` 时，fish 的默认状态为 tree-sitter

### Fixed
- 将「shell」标记还原为原生的「执行命令」标记
- 没有任何回退方案可用的语言（如未安装 ruff/black 的 Python），默认状态改为禁用美化打印