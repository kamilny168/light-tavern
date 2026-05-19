-- 角色卡
CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  data TEXT NOT NULL,           -- 完整 chara_card_v2 JSON
  character_book TEXT,          -- 嵌入式世界书（可能为 null）
  avatar TEXT,                  -- Base64 或文件路径
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 世界书
CREATE TABLE IF NOT EXISTS world_books (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  entries TEXT NOT NULL,        -- key=id, value=条目对象
  enabled INTEGER DEFAULT 1,   -- 是否全局启用
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 对话
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  world_book_ids TEXT DEFAULT '[]',
  local_world_book TEXT,
  preset_id TEXT,
  title TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  is_group INTEGER DEFAULT 0,
  group_members TEXT DEFAULT '[]',
  FOREIGN KEY (character_id) REFERENCES characters(id)
);

-- 消息（支持分支）
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL,           -- user / assistant / system
  content TEXT NOT NULL,
  character_id TEXT,            -- 群聊时标识角色
  parent_id TEXT,               -- 分支父消息
  branch_id TEXT DEFAULT 'main',
  created_at TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id)
);

-- 预设
CREATE TABLE IF NOT EXISTS presets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_builtin INTEGER DEFAULT 0,
  params TEXT NOT NULL DEFAULT '{}',
  prompts TEXT NOT NULL DEFAULT '[]',
  created_at TEXT,
  updated_at TEXT
);

-- 设置
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
