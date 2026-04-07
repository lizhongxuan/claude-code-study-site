# Claude Code 源码学习网站

基于 Claude Code v2.1.88 源码的深度分析，覆盖 24 个核心知识点。

🌐 **在线访问**: [https://lizhongxuan.github.io/claude-code-study-site/](https://lizhongxuan.github.io/claude-code-study-site/)

## 内容概览

| 分类 | 知识点 |
|------|--------|
| Agent 架构 | ReAct 循环工程化、多级错误恢复、子 Agent 委托、Hook 系统 |
| 上下文管理 | 五层防爆体系、工具结果预算、压缩意图保持、Prompt Cache 优化 |
| 工具系统 | 工具类型系统、权限模式、工具结果落盘 |
| 终端 UI | Ink 渲染引擎、全屏消息管理 |
| 构建系统 | Feature Flag 编译期消除、Prompt 分区缓存 |
| 数据与状态 | 会话持久化、CLAUDE.md 发现、极简状态管理 |
| API 交互 | 多 Provider 接口、Token 估算、MCP 协议 |
| 提示词工程 | 编码行为约束、风险评估框架、输出效率指令 |

另有设计模式速查表（13+ 种模式）和学习路线（1天/1周/3周路径）。

## 本地开发

```bash
npm install
npm run docs:dev
```

访问 `http://localhost:5173/claude-code-study-site/`

## 构建

```bash
npm run docs:build
npm run docs:preview
```

## 技术栈

- [VitePress](https://vitepress.dev/) — 静态站点生成
- [Mermaid](https://mermaid.js.org/) — 流程图 / 架构图
- GitHub Actions — 自动部署到 GitHub Pages

## 数据来源

源码从 `@anthropic-ai/claude-code` v2.1.88 npm 包的 source map 中还原，包含 4,756 个源文件、1,906 个核心源码文件。

## License

MIT
