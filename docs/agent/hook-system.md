# 4. Hook 系统

> 源码位置: `src/utils/hooks.ts`

## 概述

Hook 系统是 Claude Code 的可扩展性基础设施。它在 agent 生命周期的关键节点插入检查点，允许外部逻辑拦截、修改或扩展 agent 的行为，实现 human-in-the-loop 控制。

## 底层原理

### 6 种 Hook 类型

| Hook | 触发时机 | 能做什么 |
|------|---------|---------|
| `PreToolUse` | 工具调用前 | 拒绝、修改参数、注入上下文 |
| `PostToolUse` | 工具调用后 | 追加操作、记录日志 |
| `PreCompact` | 压缩前 | 注入自定义压缩指令 |
| `PostCompact` | 压缩后 | 追加恢复操作 |
| `Stop` | 模型停止输出时 | **强制模型继续** |
| `SessionStart` | 会话开始/压缩后 | 注入初始上下文 |

### 外部监督者模式 (Stop Hooks)

```mermaid
flowchart TD
    A[模型停止输出] --> B[执行 Stop Hooks]
    B --> C{Hook 结果}
    C -->|"继续"| D[注入 blocking error]
    D --> E[模型被迫继续工作]
    C -->|"阻止"| F[终止循环]
    C -->|无意见| G[正常结束]

    style D fill:#744210,color:#fff
    style E fill:#1a365d,color:#fff
```

## 设计原因

- **Human-in-the-loop**：每个工具调用都可被审查和拦截
- **可扩展性**：用户通过 hooks 自定义行为，不需要修改源码
- **质量保证**：Stop hooks 防止模型过早宣布"完成"

## 应用场景

::: tip 可借鉴场景
任何需要外部控制的 agent 系统。Hook 模式比硬编码的 if/else 更灵活。
:::
