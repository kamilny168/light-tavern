# 轻酒馆 Light Tavern

轻量级 AI 角色扮演聊天应用，兼容 SillyTavern（酒馆）生态的角色卡、世界书、预设格式。全前端独立运行，支持 Capacitor 打包为 Android APK。

## ✨ 核心功能

### 角色扮演对话
- **流式 SSE 输出** — 实时显示 AI 回复，打字机效果
- **思维链折叠** — DeepSeek reasoning_content 自动提取为可折叠思维过程
- **消息分支** — 支持多分支对话，前后切换浏览
- **重新生成** — 保留旧回复、创建分支、自动切换到新分支
- **编辑重发** — 编辑已发送消息后重新生成 AI 回复

### 角色卡管理
- **PNG 导入** — 支持 SillyTavern chara_card_v2/v3 格式
- **嵌入世界书** — 自动提取角色卡内嵌的 character_book
- **嵌入 Regex 脚本** — 兼容酒馆角色卡内嵌的 regex_scripts
- **用户角色卡** — 可自定义用户名
- **新建/编辑/删除** — 基础 CRUD 操作

### 群聊
- 多选角色创建群聊对话
- AI 同时扮演多个角色，回复按角色拆分为独立气泡
- 每个角色显示专属头像和名字标签

### 预设系统
- **ST 宏兼容** — 支持 `{{setvar}}`、`{{getvar}}`、`{{random}}`、`{{//}}`、`{{trim}}`
- **injection_position** — 支持 prompt 插入位置控制
- **标记型 prompt** — 自动从角色卡填充描述/性格/场景
- **模型参数** — temperature、top_p、top_k 等完整参数注入
- **导入/导出** — 兼容酒馆预设格式

### 世界书（World Info）
- **全局世界书** — 创建、编辑条目，关键词触发注入
- **角色嵌入世界书** — 导入 PNG 时自动提取
- **条目级 depth** — 每个条目独立控制扫描消息深度
- **selectiveLogic** — 支持 AND / AND NOT / NOT AND 逻辑

### 上下文管理
- **上下文总结** — 一键生成对话摘要，折叠展示
- **Token 优化** — 有摘要时仅发送最近 20 条消息，无摘要 40 条
- **推荐回复** — AI 根据对话语境生成 3 条回复建议

### 附件
- **图片上传** — 聊天中发送图片，点击全屏查看
- **TXT 文件** — 文件内容注入 prompt 供 AI 阅读

### 更多
- **导出聊天** — JSON 格式下载完整对话记录
- **对话管理** — 批量多选删除、长按重命名
- **暗色模式** — 侧边栏一键切换，重启自动恢复
- **页面过渡** — 淡入滑动动画，底部弹窗弹簧缓动
- **错误恢复** — 流式中断提示 + 一键重试

## 🚀 技术栈

| 层 | 技术 |
|---|---|
| 前端框架 | Vue 3 + TypeScript + Vite |
| 数据库 | sql.js (SQLite in browser via IndexedDB) |
| 移动端 | Capacitor (Android APK) |
| AI 接口 | OpenAI 兼容 API（DeepSeek 等） |

## 🏗️ 项目结构

```
轻酒馆/
├── app/                      # 前端应用
│   ├── src/
│   │   ├── views/            # 页面组件
│   │   │   ├── HomeView.vue          # 首页对话列表
│   │   │   ├── ChatView.vue          # 聊天界面
│   │   │   ├── CharactersView.vue    # 角色卡管理
│   │   │   ├── NewCharacterView.vue  # 角色卡编辑
│   │   │   ├── WorldBookView.vue     # 全局世界书
│   │   │   ├── ChatWorldBookView.vue # 角色世界书
│   │   │   ├── PresetsView.vue       # 预设编辑
│   │   │   └── SettingsView.vue      # 设置
│   │   ├── composables/      # 组合式 API
│   │   │   ├── useApi.ts             # 数据库 + LLM API
│   │   │   └── useChat.ts           # 聊天状态管理
│   │   ├── services/         # 业务逻辑
│   │   │   ├── database.ts           # sql.js 数据库
│   │   │   ├── prompt-builder.ts     # Prompt 构建
│   │   │   ├── worldbook-scanner.ts  # 世界书扫描
│   │   │   ├── regex-engine.ts       # 正则脚本引擎
│   │   │   └── png-parser.ts         # PNG 角色卡解析
│   │   ├── router/           # 路由配置
│   │   └── stores/           # 状态管理
│   └── android/              # Capacitor Android 项目
├── server/                   # 原 Node.js 后端（已废弃，仅供参考）
│   ├── routes/               # Express 路由
│   ├── services/             # 服务层
│   └── db/                   # 数据库
├── prototype/                # HTML 原型
├── 设计图/                   # UI 设计稿
└── docs/                     # 设计文档
```

## 📦 安装运行

### 浏览器开发

```bash
cd app
npm install
npx vite --host
# 打开 http://localhost:5173
```

### Android APK 打包

1. `cd app && npx vite build && npx cap sync android`
2. 用 Android Studio 打开 `app/android/`
3. `Build` → `Build APK(s)`

### 配置

首次使用需要填入 API Key：
1. 打开设置页
2. 填入 API 地址（如 `https://api.deepseek.com`）
3. 填入 API Key
4. 选择模型

## 🔗 兼容性

兼容 **SillyTavern（酒馆）** 生态：
- ✅ 角色卡 PNG（chara_card_v2/v3）
- ✅ 预设 JSON 导入导出
- ✅ 世界书条目格式
- ✅ 角色卡内嵌 character_book
- ✅ 角色卡 regex_scripts
- ✅ ST 宏语法（setvar/getvar/random/trim）
- ✅ injection_position / injection_depth

## 📄 License

MIT
