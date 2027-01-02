# TODO

## 当前冲刺

## 待办池

- 项目的 README 暂时不写，更稳定之后再说

## 已完成

- 插件管理器相关审批卡美化输出：这类审批卡几乎是 JSON 与自然语言的组合，主要做两件事——JSON 格式化、自然语言信息换行显示。实现：审批卡工厂单一定义不可 shadow，改为以 priority:0 拦截 `conversation.composer` 链（select 仅匹配 kind==='approval' && toolName==='plugin_manager'），命中时仍调原生 `renderFactorySlot('conversation.approval.card')` 但传入美化 title 节点——`splitApprovalTitle` 按标题中逐字紧凑 JSON 定位拆分（locale 无关），JSON 两空格缩进独立代码块、自然语言前后缀换行 prose；其余审批原样落回原生，决策交互全原生；新增 src/approval-title.cjs + 测试，dsh.client.inject 补 ui-conversation，DETAIL.md/locale/AGENTS.md 同步；122 测试全绿，重载后 composer 链入口 active
- 完成到0.4.0的插件适配（运行版本 0.4.0-rc.2）：升级 typert-protocol/generator 到 0.4.0-rc.2，修复旧协议 `ctx.root` 访问在 cordis 4.3.0 下抛 "cannot get property root without inject" 导致 host 插件 failed；显式 devDependency `@deepseek-ai/cordis ~4.3.0`，新增 `engines.dsh ^0.4.0-rc.2`；同步 vendored typert-protocol 源码；client inject 键迁移 `remote:prettyPrinting`（属性访问保持点号，测试与 AGENTS.md 同步）；全量升级指南审计（v0.2.2-rc.5→v0.4.0-rc.2）确认无其他必须迁移项；构建通过、114 测试全绿，重载后插件行 active，bash toolview 与审批详情 shadow 均生效
- 将 Pretty Printing 扩展到 Approval Card：以 priority:-1 注册 `conversation.approval.detail` shadow 原生渲染；仅 `bash.command` 走现有美化管线，自动应用按语言偏好（formatter 可用则异步自动格式化，覆盖 running 跳过规则；禁用态保留高亮，与工具卡片一致）；`terminal_send` 与其他工具保持原生兜底；新增「复制原文」按钮，补 `white-space: pre-wrap`；不新增设置项；修复调色板作用域覆盖审批表面、命令字号对齐审批正文轴（13px/20px）；完成含测试与 DETAIL.md/locale 同步
