import initSqlJs, { Database } from 'sql.js'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const DB_PATH = join(process.cwd(), 'data', 'light-tavern.db')

let db: Database
let dbInitPromise: Promise<Database> | null = null

export async function getDb(): Promise<Database> {
  if (db) return db
  if (dbInitPromise) return dbInitPromise

  dbInitPromise = (async () => {
    const SQL = await initSqlJs()

    if (existsSync(DB_PATH)) {
      const buffer = readFileSync(DB_PATH)
      db = new SQL.Database(buffer)
    } else {
      db = new SQL.Database()
    }

    // 初始化表结构
    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8')
    db.run(schema)

    // 迁移：给 world_books 加 enabled 字段
    try {
      db.run('ALTER TABLE world_books ADD COLUMN enabled INTEGER DEFAULT 1')
    } catch { /* 字段已存在 */ }

    // 迁移：给 characters 加 is_user 字段
    try {
      db.run('ALTER TABLE characters ADD COLUMN is_user INTEGER DEFAULT 0')
    } catch { /* 字段已存在 */ }

    // 迁移：给 presets 加 created_at 和 updated_at 字段
    try {
      db.run('ALTER TABLE presets ADD COLUMN created_at TEXT')
    } catch { /* 字段已存在 */ }
    try {
      db.run('ALTER TABLE presets ADD COLUMN updated_at TEXT')
    } catch { /* 字段已存在 */ }

    // 迁移：给 presets 加 params 和 prompts 字段（替代 config）
    try {
      db.run('ALTER TABLE presets ADD COLUMN params TEXT DEFAULT \'{}\'')
    } catch { /* 字段已存在 */ }
    try {
      db.run('ALTER TABLE presets ADD COLUMN prompts TEXT DEFAULT \'[]\'')
    } catch { /* 字段已存在 */ }
    try {
      db.run('ALTER TABLE conversations ADD COLUMN summary TEXT')
    } catch { /* 字段已存在 */ }
    try {
      db.run('ALTER TABLE messages ADD COLUMN images TEXT')
    } catch { /* 字段已存在 */ }

    // 迁移：将旧的 config 数据转换为新格式（params + prompts）
    try {
      const result = db.exec('SELECT id, config FROM presets WHERE prompts = \'[]\' OR prompts IS NULL')
      if (result.length > 0 && result[0].values.length > 0) {
        const defaultPrompts = [
          { id: 'chatHistory', name: 'Chat History', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'worldInfoAfter', name: 'World Info (after)', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'worldInfoBefore', name: 'World Info (before)', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'charDescription', name: 'Char Description', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'charPersonality', name: 'Char Personality', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'scenario', name: 'Scenario', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'personaDescription', name: 'Persona Description', role: 'system', marker: true, enabled: true, content: '', injection_position: 0, injection_depth: 4 },
          { id: 'chatExamples', name: 'Chat Examples', role: 'user', marker: true, enabled: true, content: '', injection_position: 0 },
          { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply in a fictional chat between {{char}} and {{user}}. Write 1 reply only in internet RP prose, italicize actions, and avoid writing {{user}}'s actions or dialogue.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
        ]
        for (const row of result[0].values) {
          const id = row[0] as string
          const configStr = row[1] as string
          if (configStr) {
            try {
              const config = JSON.parse(configStr)
              const params = {
                temperature: config.temperature ?? config.temp ?? 1,
                frequency_penalty: config.frequency_penalty ?? 0,
                presence_penalty: config.presence_penalty ?? 0,
                top_p: config.top_p ?? 1,
                top_k: config.top_k ?? 0,
                min_p: config.min_p ?? 0,
                repetition_penalty: config.repetition_penalty ?? 1,
                max_context: config.openai_max_context ?? config.max_context ?? 2000000,
                max_tokens: config.openai_max_tokens ?? config.max_tokens ?? 4096,
                stream: config.stream_openai ?? config.streaming ?? config.stream ?? true
              }
              let prompts = defaultPrompts
              if (Array.isArray(config.prompts) && config.prompts.length > 0) {
                prompts = config.prompts.map((p: any) => ({
                  id: p.identifier || p.id || p.name || Math.random().toString(36).slice(2, 8),
                  name: p.name || 'Unnamed',
                  role: p.role || 'system',
                  marker: p.marker ?? false,
                  enabled: p.enabled ?? true,
                  content: p.content || '',
                  injection_position: p.injection_position ?? 0,
                  injection_depth: p.injection_depth ?? 4,
                  forbid_overrides: p.forbid_overrides ?? false,
                  injection_order: p.injection_order ?? 100
                }))
              }
              db.run('UPDATE presets SET params = ?, prompts = ? WHERE id = ?', [
                JSON.stringify(params), JSON.stringify(prompts), id
              ])
            } catch { /* ignore parse errors */ }
          }
        }
      }
    } catch { /* ignore */ }

    // 首次启动时自动创建"我"的角色卡
    const userResult = db.exec('SELECT id FROM characters WHERE is_user = 1 LIMIT 1')
    const hasUser = userResult.length > 0 && userResult[0].values.length > 0
    if (!hasUser) {
      const now = new Date().toISOString()
      db.run(
        "INSERT INTO characters (id, name, data, character_book, avatar, is_user, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        ['user_profile', '我', JSON.stringify({ name: '我', description: '用户个人资料，设置后会替换角色卡中的 {{user}}' }), null, null, 1, now, now]
      )
    }

    // 保存数据库
    saveDb()
    return db
  })()

  return dbInitPromise
}

export function saveDb() {
  if (db) {
    const data = db.export()
    const buffer = Buffer.from(data)
    writeFileSync(DB_PATH, buffer)
  }
}

export function closeDb() {
  if (db) {
    saveDb()
    db.close()
  }
}
