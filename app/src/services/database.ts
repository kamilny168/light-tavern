declare const initSqlJs: any

let db: any
let dbInitPromise: Promise<any> | null = null

const DB_NAME = 'light-tavern'
const DB_STORE = 'database'

// IndexedDB 存储（无容量限制，替代 localStorage）
function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(DB_STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function loadDb(): Promise<Uint8Array | null> {
  try {
    const idb = await openIdb()
    return new Promise((resolve) => {
      const tx = idb.transaction(DB_STORE, 'readonly')
      const req = tx.objectStore(DB_STORE).get('data')
      req.onsuccess = () => resolve(req.result || null)
      req.onerror = () => resolve(null)
    })
  } catch { return null }
}

// 保存数据库到 IndexedDB
export async function saveDb() {
  if (!db) return
  try {
    const data = db.export()
    const idb = await openIdb()
    const tx = idb.transaction(DB_STORE, 'readwrite')
    tx.objectStore(DB_STORE).put(new Uint8Array(data), 'data')
  } catch (err) {
    console.error('Failed to save database:', err)
  }
}

export async function getDb(): Promise<any> {
  if (db) return db
  if (dbInitPromise) return dbInitPromise

  dbInitPromise = (async () => {
    const SQL = await initSqlJs({
      locateFile: (file: string) => `/${file}`
    })

    const saved = await loadDb()
    if (saved) {
      db = new SQL.Database(saved)
    } else {
      db = new SQL.Database()
    }

    // 初始化表结构
    db.run(`
      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        data TEXT NOT NULL,
        character_book TEXT,
        avatar TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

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

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        character_id TEXT,
        parent_id TEXT,
        branch_id TEXT DEFAULT 'main',
        created_at TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id)
      );

      CREATE TABLE IF NOT EXISTS world_books (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        entries TEXT NOT NULL,
        enabled INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS presets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        is_builtin INTEGER DEFAULT 0,
        params TEXT NOT NULL DEFAULT '{}',
        prompts TEXT NOT NULL DEFAULT '[]',
        created_at TEXT,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)

    // 迁移：添加缺失的列
    try { db.run('ALTER TABLE world_books ADD COLUMN enabled INTEGER DEFAULT 1') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE characters ADD COLUMN is_user INTEGER DEFAULT 0') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE presets ADD COLUMN created_at TEXT') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE presets ADD COLUMN updated_at TEXT') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE presets ADD COLUMN params TEXT DEFAULT \'{}\'') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE presets ADD COLUMN prompts TEXT DEFAULT \'[]\'') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE conversations ADD COLUMN summary TEXT') } catch { /* 已存在 */ }
    try { db.run('ALTER TABLE messages ADD COLUMN images TEXT') } catch { /* 已存在 */ }

    // 初始化内置预设
    initBuiltinPresets(db)

    // 创建默认用户角色卡
    const userResult = db.exec('SELECT id FROM characters WHERE is_user = 1')
    if (userResult.length === 0 || userResult[0].values.length === 0) {
      const now = new Date().toISOString()
      const userData = JSON.stringify({ name: '用户', description: '', personality: '', scenario: '', first_mes: '', mes_example: '' })
      db.run(
        'INSERT INTO characters (id, name, data, is_user, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)',
        ['user_profile', '用户', userData, now, now]
      )
    }

    saveDb()
    return db
  })()

  return dbInitPromise
}

function initBuiltinPresets(database: any) {
  const DEFAULT_PARAMS = { temperature: 1, frequency_penalty: 0, presence_penalty: 0, top_p: 1, top_k: 0, min_p: 0, repetition_penalty: 1, max_tokens: 4096, stream: true }

  const DEFAULT_PROMPTS = [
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

  const BUILTIN_PRESETS = [
    { name: '默认/平衡', params: { temperature: 1, top_p: 1, top_k: 200, min_p: 0, frequency_penalty: 0, presence_penalty: 0, repetition_penalty: 1, max_tokens: 32768, stream: true }, prompts: [
      { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply in a fictional roleplay chat between {{char}} and {{user}}. Write 1 reply in internet RP style, italicize actions and narration. Avoid writing {{user}}'s actions, thoughts, or dialogue. Stay true to {{char}}'s personality and the current scenario.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
    ] },
    { name: '创意写作', params: { temperature: 1.15, top_p: 0.98, top_k: 300, min_p: 0, frequency_penalty: 0.04, presence_penalty: 0.04, repetition_penalty: 1, max_tokens: 81920, stream: true }, prompts: [
      { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply in a fictional roleplay chat between {{char}} and {{user}}. Use vivid, engaging prose with rich sensory details and nuanced emotion. Explore creative angles and unexpected narrative turns. Take risks with storytelling — push the scene forward naturally. Write 1 reply in internet RP style, italicize actions. Avoid narrating {{user}}'s actions or dialogue.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
    ] },
    { name: '精准角色扮演', params: { temperature: 0.98, top_p: 0.98, top_k: 500, min_p: 0, frequency_penalty: 0.1, presence_penalty: 0.1, repetition_penalty: 1, max_tokens: 384000, stream: true }, prompts: [
      { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply strictly in character. Remain faithful to {{char}}'s defined personality, background, speech patterns, and worldview. Do not break character, narrate {{user}}'s inner thoughts, or decide {{user}}'s actions. Write in natural, immersive internet RP prose. Use italicized actions. Prioritize character consistency over plot convenience.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
    ] },
    { name: '简洁回复', params: { temperature: 0.5, top_p: 0.99, top_k: 64, min_p: 0.05, frequency_penalty: 0, presence_penalty: 0, repetition_penalty: 1, max_tokens: 1024, stream: true }, prompts: [
      { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply in a fictional chat between {{char}} and {{user}}. Keep it concise — 2-3 short paragraphs at most. Avoid lengthy descriptions, inner monologues, or unnecessary narration. Stay in character. Italicize actions.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
    ] }
  ]

  const result = database.exec('SELECT COUNT(*) as count FROM presets WHERE is_builtin = 1')
  const count = (result.length > 0 && result[0].values.length > 0) ? (result[0].values[0][0] as number) : 0

  if (count === 0) {
    const now = new Date().toISOString()
    for (const preset of BUILTIN_PRESETS) {
      database.run(
        'INSERT INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?, ?)',
        [crypto.randomUUID(), preset.name, JSON.stringify(preset.params), JSON.stringify((preset as any).prompts || DEFAULT_PROMPTS), now, now]
      )
    }
    saveDb()
  } else {
    // 更新已有内置预设的 params 和 prompts
    const now = new Date().toISOString()
    for (const preset of BUILTIN_PRESETS) {
      database.run(
        'UPDATE presets SET params = ?, prompts = ?, updated_at = ? WHERE name = ? AND is_builtin = 1',
        [JSON.stringify(preset.params), JSON.stringify((preset as any).prompts || DEFAULT_PROMPTS), now, preset.name]
      )
    }
    saveDb()
  }
}
