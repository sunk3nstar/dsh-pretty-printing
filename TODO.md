# TODO

## 当前冲刺

## 待办池

- 项目的 README 暂时不写，更稳定之后再说

## 已完成

- 将插件适配到上游0.3.0 rc.1,注意审批卡行为似乎已经和之前不同,需要仔细考虑.
- 将 Pretty Printing 扩展到 Approval Card：以 priority:-1 注册 `conversation.approval.detail` shadow 原生渲染；仅 `bash.command` 走现有美化管线，自动应用按语言偏好（formatter 可用则异步自动格式化，覆盖 running 跳过规则；禁用态保留高亮，与工具卡片一致）；`terminal_send` 与其他工具保持原生兜底；新增「复制原文」按钮，补 `white-space: pre-wrap`；不新增设置项；修复调色板作用域覆盖审批表面、命令字号对齐审批正文轴（13px/20px）；完成含测试与 DETAIL.md/locale 同步
