# 快速开始

> Claude Code v2.1.88 源码学习指南

## 项目背景

本站内容基于从 `@anthropic-ai/claude-code` v2.1.88 npm 包的 source map 中还原出的完整 TypeScript 源码。

## 项目统计

| 指标 | 数值 |
|------|------|
| 源文件总数 | 4,756 |
| 核心源码 | 1,906 文件 |
| Feature Flag | 90+ 个 |
| 构建产出 | 22 MB |
| 版本 | 2.1.88 |

## 前置知识

- TypeScript / JavaScript 基础
- React 基本概念（组件、hooks、状态管理）
- LLM API 基础（messages、tool_use、streaming）
- 终端 / CLI 基本操作

## 源码目录结构

```
src/
├── entrypoints/cli.tsx    # 构建入口
├── main.tsx               # 主 REPL 逻辑
├── query.ts               # 核心查询循环 ⭐
├── Tool.ts                # 工具类型系统
├── context.ts             # 上下文组装
├── tools/                 # 工具实现 (184 文件)
├── services/compact/      # 压缩服务
├── services/api/          # API 交互
├── services/mcp/          # MCP 协议
├── components/            # 终端 UI 组件
├── ink/                   # 自研渲染引擎
├── hooks/                 # 生命周期钩子
├── utils/                 # 工具函数 (564 文件)
└── constants/prompts.ts   # 系统提示词
```

## 推荐阅读顺序

1. [ReAct 循环工程化](/agent/react-loop) — 理解核心循环
2. [五层防爆体系](/context/five-layers) — 理解上下文管理
3. [工具类型系统](/tools/tool-type) — 理解工具如何工作
4. [编码行为约束](/prompt/coding-prompt) — 理解提示词设计
