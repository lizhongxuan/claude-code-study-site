# 9. 工具类型系统

> 源码位置: `src/Tool.ts` — `Tool` 接口 + `buildTool()` 工厂函数

## 概述

Claude Code 定义了一个统一的 `Tool` 接口，包含 30+ 个方法，覆盖工具的**执行、权限、渲染、分类**四大维度。所有 60+ 个内置工具通过 `buildTool()` 工厂函数构建，该函数提供 7 个安全默认值（fail-closed 原则），确保新工具即使忘记实现某些方法也不会产生安全漏洞。

## 底层原理

### Tool 接口核心方法

```typescript
type Tool<Input, Output, P> = {
  // === 执行 ===
  call(args, context, canUseTool, parentMessage, onProgress): Promise<ToolResult<Output>>
  
  // === 元数据 ===
  isReadOnly(input): boolean          // 是否只读（影响微压缩）
  isDestructive?(input): boolean      // 是否破坏性（影响权限检查）
  isConcurrencySafe(input): boolean   // 是否可并行执行
  maxResultSizeChars: number          // 结果大小上限（影响落盘）
  
  // === 权限 ===
  checkPermissions(input, context): Promise<PermissionResult>
  validateInput?(input, context): Promise<ValidationResult>
  
  // === 渲染 ===
  prompt(options): Promise<string>    // 生成工具描述给模型
  renderToolUseMessage(input, options): React.ReactNode
  renderToolResultMessage?(content, progress, options): React.ReactNode
  
  // === 分类 ===
  toAutoClassifierInput(input): unknown  // 安全分类器输入
  isSearchOrReadCommand?(input): { isSearch, isRead, isList }
}
```

### buildTool() 工厂函数

```typescript
const TOOL_DEFAULTS = {
  isEnabled: () => true,
  isConcurrencySafe: () => false,    // 假设不安全
  isReadOnly: () => false,           // 假设会写入
  isDestructive: () => false,
  checkPermissions: (input) =>       // 交给通用权限系统
    Promise.resolve({ behavior: 'allow', updatedInput: input }),
  toAutoClassifierInput: () => '',   // 跳过分类器
  userFacingName: () => '',
}

function buildTool<D extends AnyToolDef>(def: D): BuiltTool<D> {
  return {
    ...TOOL_DEFAULTS,
    userFacingName: () => def.name,
    ...def,  // 用户定义覆盖默认值
  }
}
```

### 元数据如何驱动系统行为

```mermaid
flowchart TD
    T[Tool 元数据] --> RO{isReadOnly?}
    T --> DS{isDestructive?}
    T --> CS{isConcurrencySafe?}
    T --> MR[maxResultSizeChars]
    
    RO -->|true| MC[微压缩时可清空旧结果]
    RO -->|false| MK[微压缩时保留写入记录]
    
    DS -->|true| PC[强制权限检查]
    DS -->|false| NP[走通用权限流程]
    
    CS -->|true| PAR[可与其他工具并行执行]
    CS -->|false| SEQ[串行执行 + contextModifier 生效]
    
    MR -->|> 阈值| PERSIST[结果落盘 + 2KB 预览]
    MR -->|≤ 阈值| INLINE[结果内联到上下文]
    MR -->|Infinity| NEVER[永不落盘 - 如 Read 工具]

    style RO fill:#1a365d,color:#fff
    style DS fill:#9b2c2c,color:#fff
    style CS fill:#276749,color:#fff
    style MR fill:#744210,color:#fff
```

### 工具执行链

```mermaid
sequenceDiagram
    participant M as 模型输出
    participant V as validateInput
    participant P as checkPermissions
    participant C as canUseTool (通用权限)
    participant E as call()
    participant R as 结果处理

    M->>V: tool_use block
    V-->>V: 输入合法性校验
    V->>P: 通过
    P-->>P: 工具特定权限逻辑
    P->>C: behavior: allow/ask/deny
    C-->>C: 规则匹配 + 模式检查
    C->>E: 允许执行
    E->>R: ToolResult<Output>
    R-->>R: processToolResultBlock<br/>（落盘/内联决策）
```

### 关键设计：fail-closed 默认值

`buildTool()` 的默认值遵循 fail-closed 原则：

| 默认值 | 含义 | 安全影响 |
|--------|------|---------|
| `isConcurrencySafe: false` | 假设不可并行 | 防止竞态条件 |
| `isReadOnly: false` | 假设会写入 | 微压缩不会误删写入记录 |
| `toAutoClassifierInput: ''` | 跳过分类器 | 安全相关工具必须主动覆盖 |

如果一个新工具忘记声明 `isReadOnly: true`，最坏情况是微压缩不清理它的旧结果（浪费上下文），而不是误删重要的写入历史。

## 设计原因

- **类型安全**：`BuiltTool<D>` 在类型层面精确反映 `{...TOOL_DEFAULTS, ...def}` 的运行时行为，60+ 个工具零类型错误
- **fail-closed**：默认值总是选择更安全的选项，新工具不会因遗漏而产生安全问题
- **关注点分离**：工具只需实现 `call()` 和业务相关方法，权限、渲染、分类由框架统一处理

## 应用场景

::: tip 可借鉴场景
任何需要插件/工具系统的 AI agent 框架。核心思想是用工厂函数 + fail-closed 默认值替代继承，让每个工具只关注自己的业务逻辑。元数据驱动行为（`isReadOnly` → 微压缩策略、`maxResultSizeChars` → 落盘策略）的模式可以直接复用。
:::

## 关联知识点

- [权限模式](/tools/permission) — `checkPermissions` 的详细展开
- [工具结果落盘](/tools/tool-persist) — `maxResultSizeChars` 驱动的落盘机制
- [ReAct 循环工程化](/agent/react-loop) — 工具在阶段 5 的执行流程
- [五层上下文防爆体系](/context/five-layers) — `isReadOnly` 对微压缩的影响
