# 轻酒馆 (Light Tavern) — 设计文档

## 1. 项目概述

**轻酒馆**是一款轻量级 AI 角色对话 Android 应用，兼容 SillyTavern 生态（角色卡、世界书、预设），简化 UI 和交互，降低上手门槛。

**目标用户：** 个人使用

**核心价值：** 导入角色卡 → 选个预设 → 直接聊天，不需要复杂的配置。

## 2. 技术方案

| 层 | 技术 | 说明 |
|---|------|------|
| 前端 | Vue 3 + TypeScript | 单页应用，响应式 UI |
| 打包 | Capacitor | 将 Web 应用封装为 Android APK |
| 后端 | Node.js + Express | 轻量本地服务器，打包进 APK |
| 数据库 | SQLite (via Capacitor SQLite 插件) | 本地持久化存储 |
| API 通信 | OpenAI 兼容格式 | 支持所有 OpenAI 兼容的 LLM 提供商 |

### 架构图

```
┌──────────────────────────────────────────┐
│           Capacitor (Android Shell)       │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │        Frontend (Vue 3)            │  │
│  │  聊天界面 │ 角色卡管理 │ 设置      │  │
│  │  世界书管理 │ 对话管理 │ 预设管理   │  │
│  └──────────┬─────────────────────────┘  │
│             │ HTTP / WebSocket            │
│  ┌──────────▼─────────────────────────┐  │
│  │     Backend (Node.js + Express)    │  │
│  │  ┌──────────┐  ┌──────────────┐   │  │
│  │  │ API 代理  │  │ 角色卡解析器  │   │  │
│  │  │ (流式转发)│  │ (PNG→JSON)   │   │  │
│  │  └──────────┘  └──────────────┘   │  │
│  │  ┌──────────┐  ┌──────────────┐   │  │
│  │  │ 世界书    │  │ Prompt 构建   │   │  │
│  │  │ 扫描引擎  │  │ (注入逻辑)   │   │  │
│  │  └──────────┘  └──────────────┘   │  │
│  └────────────────────────────────────┘  │
│  ┌────────────────────────────────────┐  │
│  │  SQLite (本地数据存储)              │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

### 后端职责

- **API 代理：** 转发前端请求到 LLM API，隐藏 API Key，处理 CORS
- **流式转发：** 使用 `pipe()` 零拷贝转发 SSE 流，实现打字机效果
- **角色卡解析：** 使用 `png-chunks-extract` + `png-chunk-text` 解析 PNG 元数据中的 `chara_card_v2` / `ccv3` 数据
- **世界书扫描：** 根据消息内容匹配触发词，注入匹配的世界书条目到 prompt
- **Prompt 构建：** 组装 system prompt、世界书注入、角色设定、对话历史

## 3. 数据模型

### 3.1 characters（角色卡）

完整保留 SillyTavern `chara_card_v2` 规范的所有字段。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string (UUID) | 内部唯一标识 |
| name | string | 角色名 |
| data | JSON | **完整的 chara_card_v2 JSON**，包含：name, description, personality, scenario, first_mes, mes_example, alternate_greetings, system_prompt, post_history_instructions, tags, creator, character_version, creator_notes, extensions 等全部字段 |
| character_book | JSON/null | 从 `data.character_book` 提取的嵌入式世界书，可能为 null |
| avatar | string | 头像（Base64 或文件路径） |
| created_at | datetime | 创建时间 |
| updated_at | datetime | 更新时间 |

**关键兼容性原则：**
- 导入时保留原始 JSON，不丢弃任何字段
- 未知的 extensions 字段原样保存
- 支持 `chara_card_v2`（key: `chara`）和 `chara_card_v3`（key: `ccv3`）两种 PNG 格式
- `mes_example` 使用 `<START>` 作为示例对话分隔符

### 3.2 world_books（世界书）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string (UUID) | 唯一标识 |
| name | string | 世界书名称 |
| entries | JSON **对象** | key 是字符串 ID，value 是完整条目对象（不是数组） |
| created_at | datetime | 创建时间 |
| updated_at | datetime | 更新时间 |

**世界书条目字段（完整保留 SillyTavern 规范）：**

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| uid | integer | auto | 唯一标识 |
| key | string[] | [] | 主触发关键词 |
| keysecondary | string[] | [] | 次触发关键词（配合 selective 使用） |
| comment | string | "" | 条目名称/显示名 |
| content | string | "" | 注入的设定文本 |
| constant | boolean | false | 是否始终注入（忽略关键词匹配） |
| vectorized | boolean | false | 是否使用向量/语义搜索 |
| selective | boolean | false | 是否需要主+次关键词同时匹配 |
| selectiveLogic | integer | 0 | 逻辑：0=AND, 1=AND NOT, 2=NOT AND |
| addMemo | boolean | true | 是否在 prompt 中显示注释 |
| order | integer | 100 | 注入优先级（越小越优先） |
| position | integer | 0 | 注入位置：0=主 prompt 前, 1=主 prompt 后 |
| disable | boolean | false | 是否临时禁用 |
| excludeRecursion | boolean | false | 是否排除递归扫描 |
| preventRecursion | boolean | false | 是否阻止递归 |
| delayUntilRecursion | boolean | false | 是否仅在递归时激活 |
| probability | integer | 100 | 激活概率百分比 (0-100) |
| useProbability | boolean | true | 是否使用概率 |
| depth | integer | 4 | 向前扫描多少条消息 |
| group | string | "" | 分组名（同组只激活一个） |
| groupOverride | boolean | false | 是否覆盖同组其他条目 |
| groupWeight | integer | 100 | 组内随机权重 |
| scanDepth | integer/null | null | 覆盖全局扫描深度（null=继承全局） |
| caseSensitive | boolean/null | null | 覆盖全局大小写设置 |
| matchWholeWords | boolean/null | null | 覆盖全局全词匹配设置 |
| automationId | string | "" | 自动化集成 ID |
| role | string/null | null | 强制注入到特定角色（"system"/"user"/"assistant"） |
| sticky | integer/null | null | 触发后保持激活的轮数 |
| cooldown | integer/null | null | 重新触发前等待的轮数 |
| delay | integer/null | null | 首次激活前等待的轮数 |
| useRegex | boolean | false | 是否将关键词视为正则表达式 |
| extensions | object | {} | 平台扩展数据 |

**null 值原则：** `scanDepth`, `caseSensitive`, `matchWholeWords`, `role`, `sticky`, `cooldown`, `delay` 的 null 值表示"继承全局默认"，不要替换成硬编码值。

### 3.3 conversations（对话）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string (UUID) | 唯一标识 |
| character_id | string | 关联的角色卡 ID |
| world_book_ids | JSON array | 关联的世界书 ID 列表（支持多个） |
| local_world_book | JSON | 本地世界书数据（仅当前对话生效） |
| preset_id | string | 使用的预设 ID |
| title | string | 对话标题（自动生成或手动修改） |
| created_at | datetime | 创建时间 |
| updated_at | datetime | 最后更新时间 |
| is_group | boolean | 是否群聊 |
| group_members | JSON array | 群聊时的角色卡 ID 列表 |

### 3.4 messages（消息）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string (UUID) | 唯一标识 |
| conversation_id | string | 所属对话 |
| role | string | user / assistant / system |
| content | string | 消息内容 |
| character_id | string/null | 群聊时标识是哪个角色的消息 |
| parent_id | string/null | 分支父消息 ID |
| branch_id | string | 分支标识（同一 parent 下不同分支的分组） |
| created_at | datetime | 时间戳 |

**分支数据结构：**

```
msg1 (parent=null)
  └─ msg2 (parent=msg1, branch=A)
       └─ msg3 (parent=msg2, branch=A)  ← 当前分支
       └─ msg4 (parent=msg2, branch=B)  ← 另一个分支
```

### 3.5 presets（预设）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string (UUID) | 唯一标识 |
| name | string | 预设名称 |
| is_builtin | boolean | 是否内置（不可删除） |
| config | JSON | 生成参数配置 |

**config 字段（OpenAI 兼容格式）：**

| 参数 | 类型 | 说明 |
|------|------|------|
| temp | number | 温度 (0.0-2.0) |
| top_p | number | 核采样 (0.0-1.0) |
| top_k | integer | Top-K 采样 |
| max_tokens | integer | 最大输出 token 数 |
| frequency_penalty | number | 频率惩罚 |
| presence_penalty | number | 存在惩罚 |
| repetition_penalty | number | 重复惩罚 |
| min_p | number | Min-P 采样 |
| typical_p | number | Typical-P 采样 |
| mirostat_mode | integer | Mirostat 模式 (0=关, 1=v1, 2=v2) |
| mirostat_tau | number | Mirostat 目标熵 |
| mirostat_eta | number | Mirostat 学习率 |
| seed | integer | 随机种子 (-1=随机) |
| streaming | boolean | 启用流式输出 |

**内置预设（4 个）：**

1. **默认/平衡** — temp=0.7, top_p=0.9, 通用场景
2. **创意写作** — temp=1.2, top_p=0.95, 故事创作
3. **精准角色扮演** — temp=0.3, top_p=0.8, 严格遵循设定
4. **简洁回复** — temp=0.5, max_tokens=256, 控制输出长度

## 4. 世界书扫描逻辑

实现核心扫描功能，参考 SillyTavern 的 `checkWorldInfo()` 简化版：

1. **关键词匹配：** 扫描最近 N 条消息（由 `scanDepth` 或条目的 `scanDepth` 控制），检查是否包含 `key[]` 中的关键词
2. **大小写/全词匹配：** 根据条目的 `caseSensitive` 和 `matchWholeWords` 设置
3. **正则匹配：** 如果 `useRegex=true`，将关键词作为正则表达式匹配
4. **selective 逻辑：** 如果 `selective=true`，还需要 `keysecondary[]` 匹配，根据 `selectiveLogic` 决定 AND/NOT 逻辑
5. **概率激活：** 匹配后根据 `probability` 随机决定是否注入
6. **优先级排序：** 按 `order` 排序，决定注入顺序
7. **预算控制：** 世界书注入总量不超过上下文窗口的可配置百分比
8. **注入位置：** 根据 `position` 决定注入到主 prompt 前还是后
9. **sticky/cooldown/delay：** 支持时间效应（触发后保持、冷却期、延迟激活）

**简化部分（MVP 不实现）：**
- 递归扫描（`preventRecursion`, `delayUntilRecursion`）
- 向量/语义搜索（`vectorized`）
- 分组随机选择（`group`, `groupWeight`）

## 5. UI 设计

### 5.1 整体风格

- **简洁现代风** — 类似 iMessage / 微信的对话体验
- **暗色主题为主**，支持亮色主题切换
- 使用 ui-ux-pro-max 技能进行视觉设计

### 5.2 导航结构

采用**侧滑抽屉**导航：

**首页（对话列表）：**
- 空状态：居中显示 app logo + 欢迎语
- 有对话时：列表展示，每项显示角色头像 + 对话标题 + 最后消息预览
- 顶部：汉堡菜单按钮

**侧边栏（汉堡菜单打开）：**
- 顶部显示 app 名称"轻酒馆"
- 菜单项：
  - 对话管理
  - 角色卡
  - 世界书（全局）
  - 预设
  - 设置

### 5.3 聊天界面

**顶部栏：** 返回箭头 | 对话标题 | 世界书图标（书本）| 汉堡菜单

**消息区域：**
- AI 消息：左侧，带头像 + 角色名标签
- 用户消息：右侧
- 经典气泡式布局
- 时间戳显示在消息之间

**消息交互（点击消息气泡后出现）：**
- 编辑 — 弹出底部编辑面板
- 复制 — 复制消息内容
- 分支切换 — `< 1/2 >` 格式，切换不同分支的回答

**底部输入区域：**
- 文本输入框 + 发送按钮
- 输入框下方三个按钮：重新生成 | 总结上下文 | 建议回复

**编辑模式（底部弹出面板）：**
- 文本编辑区
- 保存按钮
- 保存并发送按钮
- 点击面板外区域 = 取消

**右上角菜单（汉堡菜单）：**
- 创建群聊
- 导出聊天
- 新聊天
- 删除聊天

### 5.4 群聊

- 流程：菜单点"创建群聊" → 角色卡多选界面 → 勾选确认 → 当前对话变为群聊
- 多个角色的消息在同一时间轴上穿插展示
- 每个角色有自己的头像和名字标签
- 发送消息时由用户发送，AI 角色各自回复

### 5.5 角色卡管理

**角色卡列表页：**
- 卡片式展示（网格排列）
- 每张卡片：头像 + 角色名 + 标签
- 顶部：导入按钮 + 新建按钮
- 支持标签筛选

**角色卡详情/编辑页：**
- 展示所有 chara_card_v2 字段
- 支持编辑：name, description, personality, scenario, first_mes, mes_example, alternate_greetings, system_prompt, post_history_instructions, tags, creator_notes
- 头像编辑
- 关联世界书显示

**新建角色卡：**
- 表单式创建，填写必要字段
- 可选填写扩展字段

**导入角色卡：**
- 支持导入 PNG 文件（自动解析 chara_card_v2 / ccv3 元数据）
- 导入时自动提取嵌入的世界书并绑定
- 导入后自动匹配本地世界书店中同名世界书

### 5.6 世界书管理

**全局世界书（侧边栏进入）：**
- 列表展示所有全局世界书
- 支持新建、编辑、删除
- 每个世界书可展开查看条目列表
- 条目支持：触发词、内容、启用/禁用、优先级等完整字段编辑

**本地世界书（聊天界面书本图标进入）：**
- 跳转到独立管理页面
- 显示当前对话已加载的世界书
- 可以添加/移除/编辑本地世界书
- 仅对当前对话生效

### 5.7 预设管理

**列表页：**
- 展示所有预设（内置 4 个 + 自定义预设）
- 内置预设显示"内置"标签，不可删除，但可复制为自定义预设
- 自定义预设可编辑、删除
- 顶部：导入按钮（导入 SillyTavern 格式的预设 JSON）

**编辑页：**
- 每个参数提供滑块 + 数值输入框，支持精确调整
- 参数包括：temp, top_p, top_k, max_tokens, frequency_penalty, presence_penalty, repetition_penalty, min_p, typical_p, mirostat 系列, seed, streaming
- 保存后立即生效

### 5.8 设置页面

- **API 配置：** Base URL、API Key、模型选择
- **主题：** 亮色 / 暗色切换
- **字体大小：** 小 / 中 / 大
- **数据管理：** 导出所有数据（JSON）、导入备份
- **关于：** 版本信息

## 6. API 调用流程

```
用户输入 → 前端构建请求 → POST /api/chat/completions
  → 后端接收
  → 扫描世界书（匹配关键词，注入内容）
  → 构建完整 prompt（system + world_info + character + history + user）
  → 转发到 LLM API（携带 API Key）
  → 流式响应 pipe() 回前端
  → 前端 SSE 解析，逐字渲染
```

## 7. 角色卡导入流程

```
用户选择 PNG 文件
  → 后端使用 png-chunks-extract 解析
  → 查找 ccv3 > chara 的 tEXt chunk
  → base64 解码得到 JSON
  → 验证 spec = "chara_card_v2" 或 "chara_card_v3"
  → 存入 characters 表
  → 检查 data.character_book
    → 如果存在：提取并存入 world_books 表，绑定到角色卡
    → 如果不存在：检查 world_books 表是否有同名条目，自动匹配
  → 前端显示导入成功
```

## 8. 数据备份/恢复

**导出：** 将 SQLite 数据库序列化为 JSON 文件，包含所有表的数据。

**导入：** 解析 JSON 文件，逐表写入 SQLite（覆盖或合并策略）。

**导出格式示例：**
```json
{
  "version": "1.0",
  "exported_at": "2026-05-15T12:00:00Z",
  "characters": [...],
  "world_books": [...],
  "conversations": [...],
  "messages": [...],
  "presets": [...]
}
```

## 9. MVP 功能范围

**必须实现：**
- [x] API Key / Base URL 配置
- [x] 角色卡导入（PNG 解析）
- [x] 角色卡自建/编辑
- [x] 世界书管理（全局 + 本地）
- [x] 角色卡导入时自动绑定世界书
- [x] 聊天界面（气泡式）
- [x] 流式输出
- [x] 预设（4 个内置 + 导入）
- [x] 对话分支
- [x] 多角色群聊
- [x] 聊天导出
- [x] 建议回复
- [x] 消息编辑/复制
- [x] 重新生成
- [x] 总结上下文
- [x] 本地 SQLite 存储
- [x] 数据备份/恢复

**暂不实现：**
- 语音相关（TTS/STT）
- 图片生成
- 云同步
- 多用户/账号系统
- 世界书递归扫描
- 世界书向量搜索
