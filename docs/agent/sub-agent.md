# 3. 子 Agent 委托

> 源码位置: `src/tools/AgentTool/runAgent.ts`

## 概述

主 agent 可以通过 `AgentTool` 启动子 agent 处理子任务。每个子 agent 运行独立的 ReAct 循环，有独立的上下文和工具集，但可以选择性地继承父 agent 的上下文以共享 prompt cache。

## 底层原理

### 子 Agent 类型

```mermaid
graph TD
    Main[主 Agent] --> Explore[Explore Agent<br/>只读 · 搜索代码库]
    Main --> Plan[Plan Agent<br/>只读 · 制定计划]
    Main --> Custom[自定义 Agent<br/>用户配置工具集和 prompt]
    Main --> Fork[Fork Agent<br/>后台执行 · 保护主上下文]

    style Main fill:#1a365d,color:#fff
    style Explore fill:#276749,color:#fff
    style Plan fill:#276749,color:#fff
    style Custom fill:#744210,color:#fff
    style Fork fill:#553c9a,color:#fff
```

### 上下文隔离 vs 继承

| 特性 | 隔离 | 继承 |
|------|------|------|
| 消息历史 | 独立 | 可 fork 父上下文 (`forkContextMessages`) |
| readFileState | 独立实例 | 可 clone 父缓存 |
| agentId | 独立 UUID | — |
| transcript | 独立文件 | — |
| prompt cache | — | fork 时共享前缀 |
| CLAUDE.md | — | 只读 agent 跳过注入 |

### CLAUDE.md 裁剪

只读 agent（Explore/Plan）不需要项目规范（commit/PR/lint 规则），跳过 CLAUDE.md 注入节省 token：

```typescript
const shouldOmitClaudeMd =
  agentDefinition.omitClaudeMd &&
  !override?.userContext
// 节省 ~5-15 Gtok/week（34M+ Explore spawns）
```

## 设计原因

- **上下文保护**：子 agent 的搜索结果不污染主 agent 上下文
- **并行化**：多个子 agent 可同时工作
- **成本优化**：裁剪不需要的上下文，节省 token
- **cache 共享**：fork 上下文时共享 prompt cache 前缀

## 应用场景

::: tip 可借鉴场景
复杂任务分解。关键是找到隔离和共享的平衡点——完全隔离浪费 cache，完全共享会污染上下文。
:::

## 关联知识点

- [ReAct 循环工程化](/agent/react-loop) — 子 agent 运行独立的 ReAct 循环
- [Prompt Cache 优化](/context/prompt-cache) — fork 上下文共享 cache
