# Claude Code 学习网站 — 设计文档

## 1. 项目概述

基于 Claude Code v2.1.88 源码分析，构建一个 VitePress 驱动的文档网站。按知识点拆分为独立页面，每个页面深入讲解底层原理、设计原因、应用场景，配合流程图辅助理解。

## 2. 技术栈

| 技术 | 用途 |
|------|------|
| VitePress | 静态站点生成，Markdown 驱动 |
| Mermaid | 流程图 / 架构图（VitePress 内置支持） |
| Vue 3 | 自定义组件（代码高亮卡片、对比表格等） |

## 3. 目录结构

```
claude-code-study-site/
├── docs/
│   ├── .vitepress/
│   │   └── config.ts          # VitePress 配置（导航、侧边栏）
│   ├── index.md               # 首页
│   ├── guide/
│   │   └── getting-started.md # 快速开始 / 项目概览
│   ├── agent/                 # 一、Agent 架构层
│   │   ├── react-loop.md      # 1. ReAct 循环工程化
│   │   ├── error-recovery.md  # 2. 多级错误恢复
│   │   ├── sub-agent.md       # 3. 子 Agent 委托
│   │   └── hook-system.md     # 4. Hook 系统
│   ├── context/               # 二、上下文管理层
│   │   ├── five-layers.md     # 5. 五层防爆体系
│   │   ├── tool-budget.md     # 6. 工具结果预算
│   │   ├── compact-intent.md  # 7. 压缩意图保持
│   │   └── prompt-cache.md    # 8. Prompt Cache 优化
│   ├── tools/                 # 三、工具系统层
│   │   ├── tool-type.md       # 9. 工具类型系统
│   │   ├── permission.md      # 10. 权限模式
│   │   └── tool-persist.md    # 11. 工具结果落盘
│   ├── ui/                    # 四、终端 UI 层
│   │   ├── ink-engine.md      # 12. Ink 渲染引擎
│   │   └── fullscreen.md      # 13. 全屏消息管理
│   ├── build/                 # 五、构建系统层
│   │   ├── feature-flag.md    # 14. Feature Flag 消除
│   │   └── prompt-section.md  # 15. Prompt 分区缓存
│   ├── data/                  # 六、数据与状态层
│   │   ├── session.md         # 16. 会话持久化
│   │   ├── claudemd.md        # 17. CLAUDE.md 发现
│   │   └── store.md           # 18. 极简状态管理
│   ├── api/                   # 七、API 交互层
│   │   ├── multi-provider.md  # 19. 多 Provider 接口
│   │   ├── token-estimate.md  # 20. Token 估算
│   │   └── mcp.md             # 21. MCP 协议
│   ├── prompt/                # 八、提示词工程
│   │   ├── coding-prompt.md   # 22. 编码行为约束
│   │   ├── risk-framework.md  # 23. 风险评估框架
│   │   └── output-efficiency.md # 24. 输出效率指令
│   └── appendix/              # 附录
│       ├── patterns.md        # 设计模式速查
│       └── roadmap.md         # 学习路线
├── package.json
└── DESIGN.md                  # 本文件
```

## 4. 页面模板

每个知识点页面遵循统一结构：

```markdown
# {知识点名称}

> 源码位置: `src/xxx.ts`

## 概述
一句话说明这个知识点是什么、解决什么问题。

## 底层原理
详细的技术实现讲解，包含：
- 核心数据结构
- 关键算法/流程
- 源码片段（带注释）

## 流程图
用 Mermaid 画出核心流程。

## 设计原因
为什么这样设计？解决了什么痛点？有什么权衡？

## 应用场景
::: tip 可借鉴场景
在什么场景下可以复用这个设计？
:::

## 关联知识点
链接到相关的其他页面。
```

## 5. 侧边栏结构

```
概览
  首页
  快速开始

一、Agent 架构
  1. ReAct 循环工程化
  2. 多级错误恢复
  3. 子 Agent 委托
  4. Hook 系统

二、上下文管理
  5. 五层防爆体系
  6. 工具结果预算
  7. 压缩意图保持
  8. Prompt Cache 优化

三、工具系统
  9. 工具类型系统
  10. 权限模式
  11. 工具结果落盘

四、终端 UI
  12. Ink 渲染引擎
  13. 全屏消息管理

五、构建系统
  14. Feature Flag 消除
  15. Prompt 分区缓存

六、数据与状态
  16. 会话持久化
  17. CLAUDE.md 发现
  18. 极简状态管理

七、API 交互
  19. 多 Provider 接口
  20. Token 估算
  21. MCP 协议

八、提示词工程
  22. 编码行为约束
  23. 风险评估框架
  24. 输出效率指令

附录
  设计模式速查
  学习路线
```

## 6. 首页设计

首页包含：
- 项目标题 + 一句话描述
- 项目统计（源文件数、版本等）
- 8 大分类的卡片入口（每个卡片显示分类名 + 包含的知识点数）
- "快速开始"按钮

使用 VitePress 的 hero + features 布局。

## 7. 流程图规划

以下页面需要 Mermaid 流程图：

| 页面 | 图类型 | 内容 |
|------|--------|------|
| ReAct 循环 | flowchart | 7 阶段流水线 |
| 多级错误恢复 | flowchart | 三类错误的恢复链 |
| 子 Agent 委托 | graph | 主 agent → 子 agent 关系 |
| 五层防爆体系 | flowchart | L1→L2→L3→L4→L5 |
| 工具结果预算 | flowchart | 两级预算 + 决策冻结 |
| 压缩意图保持 | flowchart | 压缩 → 摘要 → 恢复 |
| Prompt Cache | graph | 静态区/动态区分区 |
| 工具执行 | sequence | 权限检查 → 执行 → 结果处理 |
| 权限模式 | flowchart | 四种模式的决策树 |
| CLAUDE.md 发现 | graph | 6 级优先级层级 |

## 8. 实施计划

### Phase 1: 骨架搭建
- 初始化 VitePress 项目
- 配置侧边栏和导航
- 创建首页
- 创建所有 .md 文件（空壳 + 标题）

### Phase 2: 核心内容（Agent 架构 + 上下文管理）
- 知识点 1-8 的完整内容
- 对应的 Mermaid 流程图

### Phase 3: 工具系统 + 构建系统 + 数据层
- 知识点 9-18 的完整内容

### Phase 4: API 交互 + 提示词工程 + 附录
- 知识点 19-24 的完整内容
- 设计模式速查表
- 学习路线页面

## 9. 部署

VitePress 构建后是纯静态文件，可以部署到：
- GitHub Pages（推荐，免费）
- Vercel / Netlify
- 任何静态文件服务器

```bash
# 本地开发
npm run docs:dev

# 构建
npm run docs:build

# 预览构建结果
npm run docs:preview
```
