// All page content for Claude Code Study Site
// Each key maps to a nav data-page attribute

pages['react-loop'] = `
<h2>1. ReAct 循环工程化</h2>
<p><span class="tag tag-source">src/query.ts — queryLoop()</span></p>

<h3>底层原理</h3>
<p>Claude Code 的核心是一个 <strong>ReAct (Reasoning + Acting)</strong> 循环。模型交替进行"推理"（生成文本）和"行动"（调用工具），直到任务完成。</p>
<p>与学术论文中的 ReAct 不同，Claude Code 的实现是一个高度工程化的 <code>while(true)</code> 循环，每轮迭代经历 7 个阶段：</p>

<div class="flow-box"><span class="highlight">阶段1</span> 上下文预处理
  ├── enforceToolResultBudget()  聚合预算检查
  ├── snipCompactIfNeeded()      历史裁剪
  ├── microcompactMessages()     旧工具结果清理
  └── autoCompactIfNeeded()      全量压缩检查

<span class="highlight">阶段2</span> 附件注入
  ├── skill_discovery 附件
  ├── memory prefetch 结果
  └── MCP 指令 / 工具 schema delta

<span class="highlight">阶段3</span> API 调用（流式）
  ├── prependUserContext()   注入 CLAUDE.md + 日期
  ├── appendSystemContext()  注入 git status
  └── callModel()            流式接收 + 边收边执行工具

<span class="highlight">阶段4</span> 错误恢复
  ├── prompt_too_long  → collapse drain → reactive compact → 截断重试
  ├── max_output_tokens → 升级限制 → 恢复消息注入
  └── 模型过载 → fallback model 切换

<span class="highlight">阶段5</span> 工具执行
  └── 并行/串行执行所有 tool_use blocks

<span class="highlight">阶段6</span> 后处理
  ├── stop hooks（决定是否继续）
  └── token budget 检查

<span class="highlight">阶段7</span> 循环决策
  ├── needsFollowUp = true  → 回到阶段1
  └── needsFollowUp = false → return "completed"
</div>

<h3>关键设计决策</h3>

<h4>为什么用 while(true) 而不是递归？</h4>
<p>递归调用会导致调用栈增长，长对话（几十轮工具调用）可能栈溢出。<code>while(true)</code> + <code>state</code> 对象传递保持恒定的栈深度。每次 <code>continue</code> 时整体替换 state 对象，而不是修改 9 个独立变量。</p>

<h4>StreamingToolExecutor：边收边执行</h4>
<p>传统 ReAct 是串行的：等模型输出完 → 执行工具 → 等结果。Claude Code 的 <code>StreamingToolExecutor</code> 在模型还在输出时就开始执行已完成的 tool_use block：</p>
<pre><code>模型流式输出: [text...] [tool_use_1 完成] [tool_use_2 输出中...]
                              ↓
                     立即开始执行 tool_1（不等 tool_2）</code></pre>
<p>当模型输出多个并行工具调用时，它们可以同时执行，显著减少等待时间。</p>

<h4>needsFollowUp 的判断逻辑</h4>
<p>不是简单地检查 <code>stop_reason === 'tool_use'</code>（源码注释说这个字段"不总是正确"），而是在流式接收过程中，只要出现了 <code>tool_use</code> block 就设置 <code>needsFollowUp = true</code>。</p>

<h3>设计原因</h3>
<ul>
  <li><strong>鲁棒性</strong>：7 阶段流水线确保每轮都经过完整的上下文管理和错误检查</li>
  <li><strong>性能</strong>：流式执行减少了工具调用的等待时间</li>
  <li><strong>可观测性</strong>：每个阶段都有 <code>queryCheckpoint()</code> 打点，方便性能分析</li>
</ul>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何需要多轮工具调用的 AI agent 系统。关键是把循环的每个阶段显式化，而不是把所有逻辑塞在一个大函数里。</p>
</div>
`;

pages['error-recovery'] = `
<h2>2. 多级错误恢复</h2>
<p><span class="tag tag-source">src/query.ts 第 1000-1300 行</span></p>

<h3>底层原理</h3>
<p>LLM API 调用会遇到多种错误，每种错误需要不同的恢复策略。Claude Code 实现了一个<strong>分层恢复</strong>机制，从最轻量的恢复开始尝试，逐级升级到更重的操作。</p>

<h3>三类错误的恢复链</h3>

<h4>错误一：prompt_too_long（上下文超限）</h4>
<div class="flow-box"><span class="warn">prompt_too_long</span>
  │
  ├─→ <span class="highlight">尝试1: Context Collapse drain</span>
  │   释放已暂存的上下文（最轻量，不丢信息）
  │   如果上次已经 drain 过 → 跳过
  │
  ├─→ <span class="highlight">尝试2: Reactive Compact</span>
  │   紧急全量压缩（较重，会丢失细节）
  │   如果已经尝试过 → 跳过
  │
  ├─→ <span class="highlight">尝试3: 截断最旧消息</span>
  │   truncateHeadForPTLRetry()
  │   按 API 轮次分组，丢弃最旧的组
  │   最多重试 3 次
  │
  └─→ <span class="warn">报错给用户</span></div>

<h4>错误二：max_output_tokens（输出截断）</h4>
<div class="flow-box"><span class="warn">max_output_tokens</span>
  │
  ├─→ <span class="highlight">尝试1: 升级输出限制</span>
  │   CAPPED_DEFAULT_MAX_TOKENS (8K) → ESCALATED_MAX_TOKENS (64K)
  │   仅在未手动设置过限制时触发
  │
  ├─→ <span class="highlight">尝试2: 注入恢复消息</span>
  │   "Output token limit hit. Resume directly — no apology,
  │    no recap. Break remaining work into smaller pieces."
  │   最多重试 N 次
  │
  └─→ <span class="warn">显示被截断的消息</span></div>

<h4>错误三：模型过载</h4>
<div class="flow-box"><span class="warn">FallbackTriggeredError</span>
  │
  └─→ <span class="highlight">切换到 fallback model</span>
      清空当前轮的 assistant 消息
      yield 系统通知: "Switched to {fallback} due to high demand"
      重新进入循环</div>

<h3>熔断机制</h3>
<pre><code>const MAX_CONSECUTIVE_AUTOCOMPACT_FAILURES = 3

// 连续失败 3 次后停止重试
if (tracking?.consecutiveFailures >= MAX_CONSECUTIVE_AUTOCOMPACT_FAILURES) {
  return { wasCompacted: false }
}</code></pre>
<p>源码注释提到：曾有 <strong>1,279 个会话</strong>出现 50+ 次连续失败（最多 3,272 次），每天浪费约 <strong>25 万次 API 调用</strong>。熔断器解决了这个问题。</p>

<h3>设计原因</h3>
<ul>
  <li><strong>用户体验</strong>：大多数错误可以自动恢复，用户无感知</li>
  <li><strong>成本控制</strong>：熔断器防止失败循环浪费 API 调用</li>
  <li><strong>渐进式降级</strong>：从最轻量的恢复开始，避免不必要的信息丢失</li>
</ul>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何调用外部 API 的系统。关键原则：(1) 分层恢复，从轻到重；(2) 每层有独立的重试计数器；(3) 熔断器防止无限循环。</p>
</div>
`;

pages['sub-agent'] = `
<h2>3. 子 Agent 委托</h2>
<p><span class="tag tag-source">src/tools/AgentTool/runAgent.ts</span></p>

<h3>底层原理</h3>
<p>Claude Code 的主 agent 可以通过 <code>AgentTool</code> 启动子 agent 来处理子任务。每个子 agent 运行自己独立的 ReAct 循环，有独立的上下文和工具集。</p>

<div class="flow-box">主 Agent (REPL → queryLoop)
  │
  ├── AgentTool("explore")
  │   └── <span class="highlight">Explore Agent</span>
  │       只读工具集 (Read, Grep, Glob)
  │       跳过 CLAUDE.md 注入
  │       用于代码库搜索和理解
  │
  ├── AgentTool("plan")
  │   └── <span class="highlight">Plan Agent</span>
  │       只读工具集
  │       用于制定实施计划
  │
  └── AgentTool("custom")
      └── <span class="highlight">用户自定义 Agent</span>
          可配置工具集和 system prompt
          通过 agents.json 定义</div>

<h3>关键设计</h3>

<h4>上下文隔离 vs 继承</h4>
<table>
  <tr><th>特性</th><th>隔离</th><th>继承</th></tr>
  <tr><td>消息历史</td><td>独立</td><td>可 fork 父上下文 (forkContextMessages)</td></tr>
  <tr><td>readFileState</td><td>独立实例</td><td>可 clone 父缓存</td></tr>
  <tr><td>agentId</td><td>独立 UUID</td><td>—</td></tr>
  <tr><td>transcript</td><td>独立文件</td><td>—</td></tr>
  <tr><td>prompt cache</td><td>—</td><td>fork 时共享前缀</td></tr>
  <tr><td>CLAUDE.md</td><td>—</td><td>只读 agent 跳过注入</td></tr>
  <tr><td>ContentReplacementState</td><td>—</td><td>clone 保证 cache 一致</td></tr>
</table>

<h4>CLAUDE.md 裁剪</h4>
<pre><code>const shouldOmitClaudeMd =
  agentDefinition.omitClaudeMd &&
  !override?.userContext &&
  getFeatureValue('tengu_slim_subagent_claudemd', true)

// 只读 agent 不需要项目规范（commit/PR/lint 规则）
// 节省 ~5-15 Gtok/week（34M+ Explore spawns）</code></pre>

<h3>设计原因</h3>
<ul>
  <li><strong>上下文保护</strong>：子 agent 的大量搜索结果不会污染主 agent 的上下文</li>
  <li><strong>并行化</strong>：多个子 agent 可以同时工作</li>
  <li><strong>成本优化</strong>：只读 agent 裁剪不需要的上下文，节省 token</li>
  <li><strong>cache 共享</strong>：fork 上下文时共享 prompt cache 前缀，减少重复计算</li>
</ul>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：复杂任务分解。关键是找到隔离和共享的平衡点——完全隔离浪费 cache，完全共享会污染上下文。</p>
</div>
`;

pages['hook-system'] = `
<h2>4. Hook 系统</h2>
<p><span class="tag tag-source">src/utils/hooks.ts</span></p>

<h3>底层原理</h3>
<p>Hook 系统是 Claude Code 的<strong>可扩展性基础设施</strong>。它在 agent 生命周期的关键节点插入检查点，允许外部逻辑拦截、修改或扩展 agent 的行为。</p>

<h3>6 种 Hook 类型</h3>
<table>
  <tr><th>Hook</th><th>触发时机</th><th>能做什么</th></tr>
  <tr><td><code>PreToolUse</code></td><td>工具调用前</td><td>拒绝、修改参数、注入上下文</td></tr>
  <tr><td><code>PostToolUse</code></td><td>工具调用后</td><td>追加操作、记录日志</td></tr>
  <tr><td><code>PreCompact</code></td><td>压缩前</td><td>注入自定义压缩指令</td></tr>
  <tr><td><code>PostCompact</code></td><td>压缩后</td><td>追加恢复操作</td></tr>
  <tr><td><code>Stop</code></td><td>模型停止输出时</td><td><strong>强制模型继续</strong></td></tr>
  <tr><td><code>SessionStart</code></td><td>会话开始/压缩后</td><td>注入初始上下文</td></tr>
</table>

<h4>外部监督者模式 (Stop Hooks)</h4>
<p>这是最有意思的设计。模型说"我做完了"不一定真的做完了。Stop hooks 可以检查模型的输出，如果不满意就注入 blocking error 消息，强制模型继续工作：</p>
<pre><code>模型停止输出（没有 tool_use）
  ↓
执行 stop hooks
  ├── hook 说"继续" → 注入 blocking error → 模型被迫继续
  ├── hook 说"阻止" → 终止循环
  └── hook 无意见 → 正常结束</code></pre>

<h3>设计原因</h3>
<ul>
  <li><strong>Human-in-the-loop</strong>：每个工具调用都可以被人类审查和拦截</li>
  <li><strong>可扩展性</strong>：用户可以通过 hooks 自定义 agent 行为，不需要修改源码</li>
  <li><strong>质量保证</strong>：Stop hooks 防止模型过早宣布"完成"</li>
</ul>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何需要外部控制的 agent 系统。Hook 模式比硬编码的 if/else 更灵活，允许用户在不修改核心代码的情况下定制行为。</p>
</div>
`;

pages['context-defense'] = `
<h2>5. 五层上下文防爆体系</h2>
<p><span class="tag tag-pattern">核心架构</span> <span class="tag tag-source">多个文件</span></p>

<h3>底层原理</h3>
<p>Claude Code 的上下文管理不是单一机制，而是一个从"源头控制"到"最终兜底"的<strong>五层防御体系</strong>。每一层解决不同粒度的问题，成本递增，触发频率递减。</p>

<div class="flow-box"><span class="ok">L1 源头截断</span> — 不让大数据进来
│  单工具: 50K 字符 / 100K tokens
│  单消息聚合: 200K 字符
│  超限 → 写磁盘 + 返回 2KB 预览
│
<span class="ok">L2 去重</span> — 不重复放相同内容
│  文件 hash 缓存
│  未变文件返回: "File unchanged since last read..."
│
<span class="highlight">L3 微压缩</span> — 每轮清理旧工具结果
│  cache_edits 路径（热缓存，不破坏 cache）
│  时间触发路径（冷缓存，直接清空）
│  只清理读取类工具，保留写入类
│
<span class="warn">L4 自动压缩</span> — 接近上限时全量摘要
│  ~83% 窗口利用率触发 (200K窗口 → 167K)
│  9 维结构化摘要
│  压缩后恢复关键附件
│
<span class="warn">L5 兜底</span> — 压缩本身也爆了
   压缩请求超限 → 丢弃最旧轮次重试 (最多3次)
   transcript 文件作为外部记忆保底</div>

<h3>各层的触发条件和成本</h3>
<table>
  <tr><th>层级</th><th>触发条件</th><th>成本</th><th>信息损失</th></tr>
  <tr><td>L1 源头截断</td><td>工具结果 > 阈值</td><td>零（磁盘 I/O）</td><td>无（完整内容在磁盘）</td></tr>
  <tr><td>L2 去重</td><td>文件未变</td><td>零（hash 比较）</td><td>无</td></tr>
  <tr><td>L3 微压缩</td><td>每轮 API 调用前</td><td>低（cache_edits）</td><td>旧工具结果被清空</td></tr>
  <tr><td>L4 自动压缩</td><td>token > 83% 窗口</td><td>高（额外 API 调用）</td><td>细节丢失，保留意图</td></tr>
  <tr><td>L5 兜底</td><td>压缩也超限</td><td>高</td><td>最旧的轮次被丢弃</td></tr>
</table>

<h3>设计原因</h3>
<ul>
  <li><strong>分层防御</strong>：大多数对话只用到 L1-L3，永远不需要全量压缩</li>
  <li><strong>成本递增</strong>：便宜的操作先做，昂贵的操作只在必要时触发</li>
  <li><strong>信息保真</strong>：每一层都尽量保留用户意图，优先丢弃可恢复的数据</li>
</ul>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何长对话 AI 应用。核心思想是"分层防御"——不要等到上下文快满了才处理，而是在每个环节都做控制。</p>
</div>
`;

pages['tool-budget'] = `
<h2>6. 工具结果预算系统</h2>
<p><span class="tag tag-source">src/utils/toolResultStorage.ts</span></p>

<h3>底层原理</h3>
<p>并行工具调用可以在一轮内产生巨量输出。比如 8 个并行 grep 搜索，每个返回 40K 字符，一轮就是 320K 字符。Claude Code 用<strong>两级预算 + 决策冻结</strong>来防御。</p>

<h4>第一级：单工具限制</h4>
<pre><code>DEFAULT_MAX_RESULT_SIZE_CHARS = 50_000    // 50K 字符
MAX_TOOL_RESULT_TOKENS = 100_000          // 100K tokens ≈ 400KB</code></pre>

<h4>第二级：单消息聚合限制</h4>
<pre><code>MAX_TOOL_RESULTS_PER_MESSAGE_CHARS = 200_000  // 200K 字符
// 8 个并行结果合在一条消息里，总量不能超过 200K</code></pre>

<h4>决策冻结机制</h4>
<pre><code>type ContentReplacementState = {
  seenIds: Set&lt;string&gt;           // 见过的所有 tool_use_id
  replacements: Map&lt;string, string&gt;  // 被替换的 id → 替换后的内容
}

// 每个 tool_result 的命运在第一次被看到时冻结：
// - mustReapply: 之前替换过 → 每轮用缓存内容重新应用
// - frozen: 之前没替换 → 永远不会被替换
// - fresh: 从未见过 → 有资格被新替换</code></pre>

<h3>为什么需要决策冻结？</h3>
<div class="info-box">
  <p>Anthropic API 的 prompt cache 基于前缀匹配。如果第 5 轮的工具结果在第 5 轮没被替换，但在第 8 轮突然被替换了，那第 5-7 轮积累的缓存前缀全部失效。</p>
  <p>冻结决策确保消息内容在整个会话中保持稳定。被替换的结果，每轮都用 Map 查找重新应用完全相同的字符串——<strong>零 I/O，字节级一致，不可能失败</strong>。</p>
</div>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何需要 prompt cache 的系统。"决策冻结"是一个通用模式——一旦做出决定就不再改变，保证下游系统看到的数据是稳定的。</p>
</div>
`;

pages['compact-intent'] = `
<h2>7. 压缩摘要的意图保持</h2>
<p><span class="tag tag-source">src/services/compact/prompt.ts</span></p>

<h3>底层原理</h3>
<p>全量压缩后，10 万 token 的对话被压缩成 5000 token 的摘要。关键问题是：<strong>如何不"忘记"自己在做什么？</strong></p>

<h3>9 维结构化摘要</h3>
<table>
  <tr><th>#</th><th>维度</th><th>解决的"遗忘"风险</th></tr>
  <tr><td>1</td><td>Primary Request and Intent</td><td>忘记用户最初要做什么</td></tr>
  <tr><td>2</td><td>Key Technical Concepts</td><td>丢失技术决策上下文</td></tr>
  <tr><td>3</td><td>Files and Code Sections</td><td>忘记代码细节（含完整代码片段）</td></tr>
  <tr><td>4</td><td>Errors and fixes</td><td>重复犯同样的错误</td></tr>
  <tr><td>5</td><td>Problem Solving</td><td>丢失推理链</td></tr>
  <tr><td>6</td><td><strong>All user messages</strong></td><td><strong>最关键——用户反馈被丢失</strong></td></tr>
  <tr><td>7</td><td>Pending Tasks</td><td>忘记还有什么没做</td></tr>
  <tr><td>8</td><td>Current Work</td><td>不知道压缩前在做什么</td></tr>
  <tr><td>9</td><td>Optional Next Step</td><td>意图漂移（要求逐字引用原文）</td></tr>
</table>

<h3>防漂移的三重保障</h3>

<h4>1. 草稿纸模式</h4>
<p>要求模型先在 <code>&lt;analysis&gt;</code> 中思考，再在 <code>&lt;summary&gt;</code> 中输出。<code>&lt;analysis&gt;</code> 提高摘要质量但不进入最终上下文（被 <code>formatCompactSummary()</code> 剥离）。</p>

<h4>2. 逐字引用要求</h4>
<pre><code>"If there is a next step, include direct quotes from the most 
recent conversation showing exactly what task you were working on 
and where you left off. This should be verbatim to ensure there's 
no drift in task interpretation."</code></pre>
<p>每次压缩都会引入信息损失。如果摘要用模型自己的话重新表述任务，经过多次压缩后，任务描述可能逐渐偏离原始意图（"传话游戏"效应）。逐字引用打断了这个漂移链。</p>

<h4>3. 续接指令</h4>
<pre><code>"Continue the conversation from where it left off without asking 
the user any further questions. Resume directly — do not acknowledge 
the summary, do not recap what was happening."</code></pre>
<p>防止模型在压缩后说"好的，让我继续之前的工作..."这种废话，直接无缝衔接。</p>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何需要长对话摘要的系统。结构化模板 + 原文引用 + 续接指令，三者缺一不可。</p>
</div>
`;

pages['prompt-cache'] = `
<h2>8. Prompt Cache 优化策略</h2>
<p><span class="tag tag-source">src/constants/prompts.ts, src/utils/api.ts</span></p>

<h3>底层原理</h3>
<p>Anthropic API 的 prompt cache 基于<strong>前缀匹配</strong>：如果两次请求的 system prompt + 消息前缀相同，第二次可以复用缓存，大幅降低成本和延迟。Claude Code 的设计处处围绕"不破坏缓存前缀"展开。</p>

<h3>System Prompt 分区</h3>
<div class="flow-box">┌─────────────────────────────────┐
│ <span class="ok">静态区 (scope: 'global')</span>         │ ← 跨用户可缓存
│ 身份定义、工具说明、行为规范       │
│ 编码哲学、安全指令                 │
├── SYSTEM_PROMPT_DYNAMIC_BOUNDARY ─┤
│ <span class="warn">动态区</span>                           │ ← 每会话不同
│ 语言偏好、MCP 指令                 │
│ 环境信息、模型信息                 │
└─────────────────────────────────┘</div>

<h3>Context 注入位置的选择</h3>
<table>
  <tr><th>内容</th><th>注入位置</th><th>原因</th></tr>
  <tr><td>systemContext (git status)</td><td>system prompt 末尾</td><td>会话级不变，可被缓存</td></tr>
  <tr><td>userContext (CLAUDE.md + 日期)</td><td>第一条伪用户消息</td><td>可能很大(40K+)，放 system 里变化时会打破缓存</td></tr>
</table>

<pre><code>// userContext 作为伪用户消息注入
function prependUserContext(messages, context) {
  return [
    createUserMessage({
      content: \`&lt;system-reminder&gt;...CLAUDE.md 内容...&lt;/system-reminder&gt;\`,
      isMeta: true,  // UI 不显示
    }),
    ...messages,
  ]
}</code></pre>

<h3>设计原因</h3>
<ul>
  <li><strong>成本</strong>：prompt cache 命中可以节省 90% 的输入 token 成本</li>
  <li><strong>延迟</strong>：缓存命中时首 token 延迟显著降低</li>
  <li><strong>稳定性</strong>：决策冻结、微压缩的 cache_edits 路径都是为了不破坏缓存</li>
</ul>

<h3>应用场景</h3>
<div class="info-box tip">
  <p><strong>可借鉴场景</strong>：任何使用 Anthropic API 的应用。核心原则：把不变的内容放前面（可缓存），变化的内容放后面或放在用户消息里。</p>
</div>
`;
