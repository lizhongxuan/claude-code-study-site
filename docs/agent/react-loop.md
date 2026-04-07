# 1. ReAct 循环工程化

> 源码位置: `src/query.ts` — `queryLoop()`

## 概述

Claude Code 的核心是一个 **ReAct (Reasoning + Acting)** 循环。模型交替进行"推理"（生成文本）和"行动"（调用工具），直到任务完成。与学术论文中的 ReAct 不同，这是一个高度工程化的 `while(true)` 循环，每轮迭代经历 7 个阶段。

## 底层原理

### 7 阶段流水线

```mermaid
flowchart TD
    A[阶段1: 上下文预处理] --> B[阶段2: 附件注入]
    B --> C[阶段3: API 调用 - 流式]
    C --> D[阶段4: 错误恢复]
    D --> E[阶段5: 工具执行]
    E --> F[阶段6: 后处理]
    F --> G{阶段7: 循环决策}
    G -->|needsFollowUp = true| A
    G -->|needsFollowUp = false| H[return completed]

    style A fill:#1a365d,color:#fff
    style C fill:#1a365d,color:#fff
    style E fill:#1a365d,color:#fff
    style G fill:#744210,color:#fff
```

### 各阶段详解

**阶段 1: 上下文预处理**
- `enforceToolResultBudget()` — 检查单消息聚合预算（200K 字符）
- `snipCompactIfNeeded()` — 历史裁剪
- `microcompactMessages()` — 清理旧工具结果
- `autoCompactIfNeeded()` — 全量压缩检查

**阶段 2: 附件注入**
- skill_discovery 附件
- memory prefetch 结果
- MCP 指令 / 工具 schema delta

**阶段 3: API 调用（流式）**
```typescript
for await (const message of deps.callModel({
  messages: prependUserContext(messagesForQuery, userContext),
  systemPrompt: fullSystemPrompt,
  tools: toolUseContext.options.tools,
  signal: toolUseContext.abortController.signal,
  // ...
})) {
  // 流式接收 + 边收边执行工具
}
```

**阶段 4: 错误恢复** — 详见 [多级错误恢复](/agent/error-recovery)

**阶段 5: 工具执行** — 并行/串行执行所有 tool_use blocks

**阶段 6: 后处理** — stop hooks、token budget 检查

**阶段 7: 循环决策** — `needsFollowUp` 为 true 则继续

### 关键设计：为什么用 while(true) 而不是递归？

递归调用会导致调用栈增长，长对话（几十轮工具调用）可能栈溢出。`while(true)` + `state` 对象传递保持恒定的栈深度：

```typescript
let state: State = { messages, toolUseContext, ... }

while (true) {
  const { messages, toolUseContext } = state
  // ... 执行一轮 ...
  
  if (needsFollowUp) {
    state = { messages: [...messages, ...newMessages], ... }
    continue  // 整体替换 state，不是修改 9 个变量
  }
  return { reason: 'completed' }
}
```

### 关键设计：StreamingToolExecutor

传统 ReAct 是串行的：等模型输出完 → 执行工具 → 等结果。`StreamingToolExecutor` 在模型还在输出时就开始执行已完成的 tool_use block：

```mermaid
sequenceDiagram
    participant M as 模型流式输出
    participant E as StreamingToolExecutor
    participant T1 as Tool 1
    participant T2 as Tool 2

    M->>E: tool_use_1 block 完成
    E->>T1: 立即开始执行
    M->>E: tool_use_2 block 完成
    E->>T2: 立即开始执行（并行）
    T1-->>E: 结果返回
    T2-->>E: 结果返回
    M->>E: 流式输出结束
```

## 设计原因

- **鲁棒性**：7 阶段流水线确保每轮都经过完整的上下文管理和错误检查
- **性能**：流式执行减少了工具调用的等待时间
- **可观测性**：每个阶段都有 `queryCheckpoint()` 打点，方便性能分析

## 应用场景

::: tip 可借鉴场景
任何需要多轮工具调用的 AI agent 系统。关键是把循环的每个阶段显式化，而不是把所有逻辑塞在一个大函数里。7 阶段流水线的设计可以直接复用。
:::

## 关联知识点

- [多级错误恢复](/agent/error-recovery) — 阶段 4 的详细展开
- [五层防爆体系](/context/five-layers) — 阶段 1 的上下文预处理
- [工具类型系统](/tools/tool-type) — 阶段 5 的工具执行
