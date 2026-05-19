import { ref } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import { getDb, saveDb } from '../services/database'
import { buildPrompt, buildGroupPrompt } from '../services/prompt-builder'
import { scanWorldBook } from '../services/worldbook-scanner'
import { runPostReplyScripts } from '../services/regex-engine'

function resultToObjects(result: any): any[] {
  if (result.length === 0) return []
  const { columns, values } = result[0]
  return values.map((row: any[]) => {
    const obj: any = {}
    columns.forEach((col: string, i: number) => { obj[col] = row[i] })
    return obj
  })
}

function resultToObject(result: any): any | null {
  if (result.length === 0 || result[0].values.length === 0) return null
  const { columns, values } = result[0]
  const obj: any = {}
  columns.forEach((col: string, i: number) => { obj[col] = values[0][i] })
  return obj
}

export function useApi() {
  const loading = ref(false)
  const error = ref<string | null>(null)

  function getApiConfig() {
    const url = localStorage.getItem('apiUrl') || 'https://api.deepseek.com'
    const key = localStorage.getItem('apiKey') || ''
    const model = localStorage.getItem('model') || 'deepseek-v4-flash'
    return { url, key, model }
  }

  // ====== Settings ======
  async function getSettings(): Promise<Record<string, string>> {
    const db = await getDb()
    const result = db.exec('SELECT key, value FROM settings')
    const settings: Record<string, string> = {}
    if (result.length > 0) {
      result[0].values.forEach((row: any) => { settings[row[0]] = row[1] })
    }
    return settings
  }

  async function updateSettings(settings: Record<string, string>): Promise<void> {
    const db = await getDb()
    for (const [key, value] of Object.entries(settings)) {
      localStorage.setItem(key, value)
    }
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['apiUrl', settings.apiUrl || ''])
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['apiKey', settings.apiKey || ''])
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['model', settings.model || ''])
    saveDb()
  }

  // ====== Characters ======
  async function getCharacters() {
    const db = await getDb()
    return resultToObjects(db.exec('SELECT * FROM characters ORDER BY is_user ASC, created_at DESC'))
  }

  async function getCharacter(id: string) {
    const db = await getDb()
    return resultToObject(db.exec('SELECT * FROM characters WHERE id = ?', [id]))
  }

  async function createCharacter(data: any) {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO characters (id, name, data, character_book, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, data.name, JSON.stringify(data.data || data), data.character_book ? JSON.stringify(data.character_book) : null, data.avatar || null, now, now]
    )
    saveDb()
    console.log('[createCharacter] charBook:', data.character_book === null ? 'NULL' : (data.character_book ? 'present' : 'undefined'), 'avatar:', !!data.avatar)
    return { id }
  }

  async function updateCharacter(id: string, data: any) {
    const db = await getDb()
    const now = new Date().toISOString()
    db.run('UPDATE characters SET name = ?, data = ?, updated_at = ? WHERE id = ?', [data.name, JSON.stringify(data.data || data), now, id])
    saveDb()
  }

  async function deleteCharacter(id: string) {
    const db = await getDb()
    db.run('DELETE FROM characters WHERE id = ?', [id])
    saveDb()
  }

  async function updateCharacterWorldBook(id: string, characterBook: any) {
    const db = await getDb()
    const now = new Date().toISOString()
    db.run('UPDATE characters SET character_book = ?, updated_at = ? WHERE id = ?', [JSON.stringify(characterBook), now, id])
    saveDb()
  }

  // ====== World Books ======
  async function getWorldBooks() {
    const db = await getDb()
    return resultToObjects(db.exec('SELECT * FROM world_books ORDER BY created_at DESC'))
  }

  async function getWorldBook(id: string) {
    const db = await getDb()
    return resultToObject(db.exec('SELECT * FROM world_books WHERE id = ?', [id]))
  }

  async function createWorldBook(data: any) {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO world_books (id, name, entries, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, data.name, JSON.stringify(data.entries || {}), data.enabled ? 1 : 0, now, now]
    )
    saveDb()
    return { id }
  }

  async function updateWorldBook(id: string, data: any) {
    const db = await getDb()
    const now = new Date().toISOString()
    if (data.name !== undefined) db.run('UPDATE world_books SET name = ?, updated_at = ? WHERE id = ?', [data.name, now, id])
    if (data.entries !== undefined) db.run('UPDATE world_books SET entries = ?, updated_at = ? WHERE id = ?', [JSON.stringify(data.entries), now, id])
    if (data.enabled !== undefined) db.run('UPDATE world_books SET enabled = ?, updated_at = ? WHERE id = ?', [data.enabled ? 1 : 0, now, id])
    saveDb()
  }

  async function deleteWorldBook(id: string) {
    const db = await getDb()
    db.run('DELETE FROM world_books WHERE id = ?', [id])
    saveDb()
  }

  // ====== Presets ======
  async function getPresets() {
    const db = await getDb()
    return resultToObjects(db.exec('SELECT * FROM presets ORDER BY is_builtin DESC, rowid DESC'))
  }

  async function getPreset(id: string) {
    const db = await getDb()
    return resultToObject(db.exec('SELECT * FROM presets WHERE id = ?', [id]))
  }

  async function createPreset(data: any) {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?, ?)',
      [id, data.name, JSON.stringify(data.params || {}), JSON.stringify(data.prompts || []), now, now]
    )
    saveDb()
    return { id }
  }

  async function updatePreset(id: string, data: any) {
    const db = await getDb()
    const now = new Date().toISOString()
    if (data.name !== undefined) db.run('UPDATE presets SET name = ?, updated_at = ? WHERE id = ?', [data.name, now, id])
    if (data.params !== undefined) db.run('UPDATE presets SET params = ?, updated_at = ? WHERE id = ?', [JSON.stringify(data.params), now, id])
    if (data.prompts !== undefined) db.run('UPDATE presets SET prompts = ?, updated_at = ? WHERE id = ?', [JSON.stringify(data.prompts), now, id])
    saveDb()
  }

  async function deletePreset(id: string) {
    const db = await getDb()
    db.run('DELETE FROM presets WHERE id = ?', [id])
    saveDb()
  }

  async function importPreset(name: string, data: any) {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?, ?)',
      [id, name, JSON.stringify(data), JSON.stringify(data.prompts || []), now, now]
    )
    saveDb()
    return { id }
  }

  // ====== Chat (direct DeepSeek API) ======
  async function* streamChat(conversationId: string, messages: any[]) {
    const { url: apiUrl, key: apiKey, model } = getApiConfig()
    if (!apiKey) throw new Error('API Key 未配置')

    const db = await getDb()

    // 加载对话
    const conv = resultToObject(db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId]))
    if (!conv) throw new Error('Conversation not found')

    // 加载角色卡
    const character = resultToObject(db.exec('SELECT * FROM characters WHERE id = ?', [conv.character_id]))

    // 群聊：加载群成员
    const isGroup = conv.is_group === 1 || conv.is_group === '1'
    let groupCharacters: any[] = []
    if (isGroup && conv.group_members) {
      const memberIds: string[] = typeof conv.group_members === 'string' ? JSON.parse(conv.group_members) : conv.group_members
      if (Array.isArray(memberIds)) {
        for (const mid of memberIds) {
          const gc = resultToObject(db.exec('SELECT * FROM characters WHERE id = ?', [mid]))
          if (gc) groupCharacters.push(gc)
        }
      }
    }

    // 加载预设
    let preset: any = null
    if (conv.preset_id) {
      preset = resultToObject(db.exec('SELECT * FROM presets WHERE id = ?', [conv.preset_id]))
      if (preset) {
        try { preset.prompts = JSON.parse(preset.prompts) } catch { preset.prompts = [] }
        try { preset.params = JSON.parse(preset.params) } catch { preset.params = {} }
      }
    }

    // 获取用户名
    let userName: string | undefined
    const userResult = db.exec('SELECT data FROM characters WHERE is_user = 1 LIMIT 1')
    if (userResult.length > 0 && userResult[0].values.length > 0) {
      try {
        const userData = JSON.parse(userResult[0].values[0][0] as string)
        if (userData.name) userName = userData.name
      } catch { /* ignore */ }
    }

    // 扫描世界书
    const worldBookResult = await scanWorldBook(conv, messages)

    // 预处理消息：提取附件文本
    const processedMessages = messages.map((m: any) => {
      let content = m.content || ''
      let images = m.images
      if (typeof images === 'string') { try { images = JSON.parse(images) } catch { images = null } }
      if (Array.isArray(images)) {
        for (const att of images) {
          if (att.type === 'file' && att.data) {
            content = `[附件: ${att.name}]\n${att.data}\n\n${content}`
          }
        }
      }
      return { ...m, content }
    })

    // 截断历史消息（控制 token 消耗），有摘要时更激进
    const MAX_HISTORY = conv.summary ? 20 : 40
    const trimmedMessages = processedMessages.length > MAX_HISTORY
      ? processedMessages.slice(-MAX_HISTORY)
      : processedMessages

    // 构建 prompt
    const fullMessages = isGroup && groupCharacters.length > 0
      ? buildGroupPrompt(groupCharacters, trimmedMessages, worldBookResult.entries, preset, userName, conv.summary)
      : buildPrompt(character, trimmedMessages, worldBookResult.entries, preset, userName, conv.summary)

    // 构建 LLM 请求
    const llmBody: any = { messages: fullMessages, stream: true, model }
    if (preset?.params) {
      const p = preset.params
      if (p.temperature != null) llmBody.temperature = Number(p.temperature)
      if (p.top_p != null) llmBody.top_p = Number(p.top_p)
      if (p.top_k != null) llmBody.top_k = Number(p.top_k)
      if (p.min_p != null) llmBody.min_p = Number(p.min_p)
      if (p.max_tokens != null) llmBody.max_tokens = Number(p.max_tokens)
      if (p.frequency_penalty != null) llmBody.frequency_penalty = Number(p.frequency_penalty)
      if (p.presence_penalty != null) llmBody.presence_penalty = Number(p.presence_penalty)
      if (p.repetition_penalty != null) llmBody.repetition_penalty = Number(p.repetition_penalty)
    }

    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify(llmBody)
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(errText || `HTTP ${response.status}`)
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error('No response body')

    const decoder = new TextDecoder()
    let fullResponseText = ''
    let thinkingOpen = false
    let lastHadReasoning = false

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const rawChunk = decoder.decode(value, { stream: true })

      const needsClosing = lastHadReasoning && thinkingOpen
      // 快速路径：无 reasoning_content，直接透传
      if (!rawChunk.includes('reasoning_content') && !needsClosing) {
        const lines = rawChunk.split('\n')
        for (const line of lines) {
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            try {
              const parsed = JSON.parse(line.slice(6))
              const content = parsed.choices?.[0]?.delta?.content
              if (content) {
                fullResponseText += content
                yield content
              }
            } catch { /* skip */ }
          }
        }
        continue
      }

      // 慢路径：处理 reasoning_content
      const lines = rawChunk.split('\n')
      for (const line of lines) {
        if (line.startsWith('data: ') && line !== 'data: [DONE]') {
          try {
            const parsed = JSON.parse(line.slice(6))
            const delta = parsed.choices?.[0]?.delta
            if (delta) {
              if (delta.content) fullResponseText += delta.content
              const hasReasoning = delta.reasoning_content != null && delta.reasoning_content !== ''
              if (hasReasoning) {
                if (!thinkingOpen) { thinkingOpen = true; delta.content = (delta.content || '') + '<think>' }
                delta.content = (delta.content || '') + delta.reasoning_content
                delta.reasoning_content = undefined
                lastHadReasoning = true
              } else if (needsClosing) {
                delta.content = '</think>' + (delta.content || '')
                thinkingOpen = false; lastHadReasoning = false
              } else { lastHadReasoning = false }
            }
            const content = delta?.content
            if (content) yield content
          } catch { /* skip */ }
        }
      }
    }

    if (thinkingOpen) {
      yield '</think>'
    }

    // Post-reply regex scripts
    if (fullResponseText && character) {
      const processed = runPostReplyScripts(fullResponseText, character)
      if (processed !== fullResponseText) {
        yield { __replace: true, content: processed } as any
      }
    }
  }

  // ====== Conversations ======
  async function getConversations() {
    const db = await getDb()
    const result = db.exec(`
      SELECT c.*, ch.name as character_name, ch.avatar as character_avatar
      FROM conversations c
      LEFT JOIN characters ch ON c.character_id = ch.id
      ORDER BY c.updated_at DESC
    `)
    const conversations = resultToObjects(result)
    for (const conv of conversations) {
      const msgResult = db.exec('SELECT content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1', [conv.id])
      conv.lastMessage = msgResult.length > 0 && msgResult[0].values.length > 0
        ? msgResult[0].values[0][0] as string : null
    }
    return conversations
  }

  async function getConversation(id: string) {
    const db = await getDb()
    return resultToObject(db.exec(`
      SELECT c.*, ch.name as character_name, ch.avatar as character_avatar
      FROM conversations c
      LEFT JOIN characters ch ON c.character_id = ch.id
      WHERE c.id = ?
    `, [id]))
  }

  async function createConversation(data: { character_id: string; title?: string; preset_id?: string; world_book_ids?: string[]; is_group?: boolean; group_members?: string[] }) {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    db.run(
      `INSERT INTO conversations (id, character_id, title, world_book_ids, local_world_book, preset_id, created_at, updated_at, is_group, group_members)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.character_id, data.title || '新对话', JSON.stringify(data.world_book_ids || []), null, data.preset_id || null, now, now, data.is_group ? 1 : 0, JSON.stringify(data.group_members || [])]
    )

    // 自动创建开场白
    if (data.character_id) {
      const charResult = db.exec('SELECT data FROM characters WHERE id = ?', [data.character_id])
      if (charResult.length > 0 && charResult[0].values.length > 0) {
        try {
          const charData = JSON.parse(charResult[0].values[0][0] as string)
          if (charData.first_mes) {
            db.run('INSERT INTO messages (id, conversation_id, role, content, character_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
              [uuidv4(), id, 'assistant', charData.first_mes, data.character_id, now])
          }
        } catch { /* ignore */ }
      }
    }
    saveDb()
    return { id }
  }

  async function deleteConversation(id: string) {
    const db = await getDb()
    db.run('DELETE FROM messages WHERE conversation_id = ?', [id])
    db.run('DELETE FROM conversations WHERE id = ?', [id])
    saveDb()
  }

  async function updateConversation(id: string, data: { world_book_ids?: string[]; preset_id?: string; title?: string }) {
    const db = await getDb()
    const now = new Date().toISOString()
    const updates: string[] = ['updated_at = ?']
    const params: any[] = [now]
    if (data.world_book_ids !== undefined) { updates.push('world_book_ids = ?'); params.push(JSON.stringify(data.world_book_ids)) }
    if (data.preset_id !== undefined) { updates.push('preset_id = ?'); params.push(data.preset_id || null) }
    if (data.title !== undefined) { updates.push('title = ?'); params.push(data.title) }
    params.push(id)
    db.run(`UPDATE conversations SET ${updates.join(', ')} WHERE id = ?`, params)
    saveDb()
  }

  // ====== Messages ======
  async function getMessages(conversationId: string) {
    const db = await getDb()
    const msgs = resultToObjects(db.exec('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC', [conversationId]))
    // Parse images JSON
    for (const m of msgs) {
      if (typeof m.images === 'string') {
        try { m.images = JSON.parse(m.images) } catch { m.images = null }
      }
    }
    return msgs
  }

  async function createMessage(conversationId: string, data: { role: string; content: string; character_id?: string; parent_id?: string; branch_id?: string; images?: string[] }) {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    db.run(
      'INSERT INTO messages (id, conversation_id, role, content, character_id, parent_id, branch_id, created_at, images) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, conversationId, data.role, data.content, data.character_id || null, data.parent_id || null, data.branch_id || 'main', now, data.images ? JSON.stringify(data.images) : null]
    )
    db.run('UPDATE conversations SET updated_at = ? WHERE id = ?', [now, conversationId])
    saveDb()
    return { id }
  }

  async function updateMessage(conversationId: string, messageId: string, data: { content: string }) {
    const db = await getDb()
    db.run('UPDATE messages SET content = ? WHERE id = ? AND conversation_id = ?', [data.content, messageId, conversationId])
    saveDb()
  }

  async function deleteMessage(conversationId: string, messageId: string) {
    const db = await getDb()
    db.run('DELETE FROM messages WHERE id = ? AND conversation_id = ?', [messageId, conversationId])
    saveDb()
  }

  async function batchCreateMessages(conversationId: string, messages: any[]) {
    const db = await getDb()
    const now = new Date().toISOString()
    for (const msg of messages) {
      db.run(
        'INSERT OR REPLACE INTO messages (id, conversation_id, role, content, character_id, parent_id, branch_id, created_at, images) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [msg.id, conversationId, msg.role, msg.content, msg.character_id || null, msg.parent_id || null, msg.branch_id || 'main', msg.created_at || now, msg.images ? JSON.stringify(msg.images) : null]
      )
    }
    db.run('UPDATE conversations SET updated_at = ? WHERE id = ?', [now, conversationId])
    saveDb()
  }

  // ====== PNG Import ======
  async function importCharacterPng(file: File) {
    try {
      const { parseCharacterPng } = await import('../services/png-parser')
      const characterData = await parseCharacterPng(file)
      return await createCharacter(characterData)
    } catch (err: any) {
      throw new Error(err.message || 'PNG 解析失败')
    }
  }

  // ====== Backup ======
  async function exportData() {
    const db = await getDb()
    const characters = resultToObjects(db.exec('SELECT * FROM characters'))
    const conversations = resultToObjects(db.exec('SELECT * FROM conversations'))
    const messages = resultToObjects(db.exec('SELECT * FROM messages'))
    const worldBooks = resultToObjects(db.exec('SELECT * FROM world_books'))
    const presets = resultToObjects(db.exec('SELECT * FROM presets'))
    const settings = resultToObjects(db.exec('SELECT * FROM settings'))
    return { characters, conversations, messages, worldBooks, presets, settings }
  }

  async function importData(data: any) {
    const db = await getDb()
    if (data.characters) for (const c of data.characters) {
      db.run('INSERT OR REPLACE INTO characters (id, name, data, character_book, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [c.id, c.name, c.data, c.character_book, c.avatar, c.created_at, c.updated_at])
    }
    if (data.conversations) for (const c of data.conversations) {
      db.run('INSERT OR REPLACE INTO conversations (id, character_id, title, world_book_ids, local_world_book, preset_id, created_at, updated_at, is_group, group_members) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [c.id, c.character_id, c.title, c.world_book_ids, c.local_world_book, c.preset_id, c.created_at, c.updated_at, c.is_group, c.group_members])
    }
    if (data.messages) for (const m of data.messages) {
      db.run('INSERT OR REPLACE INTO messages (id, conversation_id, role, content, character_id, parent_id, branch_id, created_at, images) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [m.id, m.conversation_id, m.role, m.content, m.character_id, m.parent_id, m.branch_id, m.created_at, m.images])
    }
    if (data.worldBooks) for (const wb of data.worldBooks) {
      db.run('INSERT OR REPLACE INTO world_books (id, name, entries, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [wb.id, wb.name, wb.entries, wb.enabled, wb.created_at, wb.updated_at])
    }
    if (data.presets) for (const p of data.presets) {
      db.run('INSERT OR REPLACE INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [p.id, p.name, p.is_builtin, p.params, p.prompts, p.created_at, p.updated_at])
    }
    if (data.settings) for (const s of data.settings) {
      db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [s.key, s.value])
    }
    saveDb()
  }

  // ====== Models ======
  async function fetchModels() {
    return [
      { id: 'deepseek-v4-flash', name: 'deepseek-v4-flash', provider: 'DeepSeek' },
      { id: 'deepseek-v4-pro', name: 'deepseek-v4-pro', provider: 'DeepSeek' }
    ]
  }

  // ====== Suggestions ======
  async function getSuggestions(conversationId: string): Promise<string[]> {
    const { url: apiUrl, key: apiKey, model } = getApiConfig()
    if (!apiKey) return []

    const db = await getDb()
    const conv = resultToObject(db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId]))
    if (!conv) return []

    // 加载角色卡完整信息
    const charResult = db.exec('SELECT * FROM characters WHERE id = ?', [conv.character_id])
    let charName = '角色'
    let charDesc = ''
    if (charResult.length > 0 && charResult[0].values.length > 0) {
      try {
        const charData = JSON.parse(charResult[0].values[0][2] as string)
        if (charData.name) charName = charData.name
        const parts: string[] = []
        if (charData.personality) parts.push(`性格：${charData.personality}`)
        if (charData.scenario) parts.push(`场景：${charData.scenario}`)
        if (charData.description) parts.push(`描述：${charData.description.substring(0, 300)}`)
        charDesc = parts.join('\n')
      } catch { /* ignore */ }
    }

    // 加载更多消息 + 角色区分
    const msgResult = db.exec('SELECT role, content, character_id FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 12', [conversationId])
    const recentMessages: any[] = []
    if (msgResult.length > 0) {
      const { columns, values } = msgResult[0]
      for (const row of values) {
        const obj: any = {}
        columns.forEach((col: string, i: number) => { obj[col] = row[i] })
        recentMessages.push(obj)
      }
      recentMessages.reverse()
    }

    // 加载群聊成员名称
    let memberNames: Record<string, string> = {}
    if (conv.is_group === 1 || conv.is_group === '1') {
      const memberIds: string[] = typeof conv.group_members === 'string' ? JSON.parse(conv.group_members) : (conv.group_members || [])
      for (const mid of memberIds) {
        const mc = db.exec('SELECT data FROM characters WHERE id = ?', [mid])
        if (mc.length > 0 && mc[0].values.length > 0) {
          try {
            const md = JSON.parse(mc[0].values[0][0] as string)
            memberNames[mid] = md.name || ''
          } catch { /* ignore */ }
        }
      }
    }

    const historyText = recentMessages.map(m => {
      if (m.role === 'user') return `用户：${m.content.substring(0, 200)}`
      const name = m.character_id ? (memberNames[m.character_id] || charName) : charName
      return `${name}：${m.content.substring(0, 200)}`
    }).join('\n')

    // 最后一条 AI 回复
    const lastAiMsg = recentMessages.filter((m: any) => m.role === 'assistant').pop()
    const lastAiContent = lastAiMsg ? (lastAiMsg as any).content.substring(0, 300) : ''

    const contextInfo = charDesc ? `${charName}\n${charDesc}` : charName

    const prompt = [
      {
        role: 'system',
        content: `你是建议工具，不是角色。你绝不参与对话，只输出用户可用的回复建议。

当前角色信息：
${contextInfo}

为用户生成 3 条回复建议。每条 8-25 字，贴合角色性格和当前语境。
禁止用角色口吻说话，禁止分析剧情，禁止评价对话。只输出 3 条建议。

格式：
1. 建议一
2. 建议二
3. 建议三`
      },
      {
        role: 'user',
        content: `对话记录：\n${historyText}\n\n${charName}刚刚说：${lastAiContent}\n\n用户现在可以回复什么？生成 3 条建议：`
      }
    ]

    try {
      const response = await fetch(`${apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ messages: prompt, model, max_tokens: 300, temperature: 0.8, stream: false })
      })
      if (!response.ok) return []
      const data = await response.json()
      const content = data.choices?.[0]?.message?.content || ''

      let suggestions: string[] = []
      try {
        const parsed = JSON.parse(content)
        if (Array.isArray(parsed)) suggestions = parsed
        else if (parsed.suggestions) suggestions = parsed.suggestions
      } catch {
        const lines = content.split('\n').filter((l: string) => /^\d+[\.\)、]\s*/.test(l.trim()))
        if (lines.length > 0) suggestions = lines.map((l: string) => l.replace(/^\d+[\.\)、]\s*/, '').replace(/^\[|\]$/g, '').trim())
      }
      return suggestions.map((s: string) => String(s).trim()).filter((s: string) => s.length > 0).slice(0, 3)
    } catch {
      return []
    }
  }

  // ====== Summarize ======
  async function summarizeContext(conversationId: string): Promise<string> {
    const { url: apiUrl, key: apiKey, model } = getApiConfig()
    if (!apiKey) return ''

    const db = await getDb()
    const conv = resultToObject(db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId]))
    if (!conv) return ''

    let charName = '角色'
    const charResult = db.exec('SELECT data FROM characters WHERE id = ?', [conv.character_id])
    if (charResult.length > 0 && charResult[0].values.length > 0) {
      try {
        const charData = JSON.parse(charResult[0].values[0][0] as string)
        if (charData.name) charName = charData.name
      } catch { /* ignore */ }
    }

    const msgResult = db.exec('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 50', [conversationId])
    const messages: any[] = []
    if (msgResult.length > 0) {
      const { columns, values } = msgResult[0]
      for (const row of values) {
        const obj: any = {}
        columns.forEach((col: string, i: number) => { obj[col] = row[i] })
        messages.push(obj)
      }
    }

    const existingSummary = conv.summary || ''
    const summaryPrompt = existingSummary
      ? `之前的总结：\n${existingSummary}\n\n请基于之前的总结和以下新对话，更新并合并总结为一整段文字。`
      : '请根据以下对话，生成一段简洁的总结。'

    const prompt = [
      { role: 'system', content: `你是${charName}故事的记录者。${summaryPrompt}\n总结要求：\n- 用中文写成一段连续文字\n- 记录关键事件、角色关系变化、重要设定\n- 不超过 300 字` },
      { role: 'user', content: messages.map((m: any) => `${m.role === 'user' ? '用户' : charName}: ${m.content.substring(0, 300)}`).join('\n') }
    ]

    try {
      const response = await fetch(`${apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ messages: prompt, model, max_tokens: 500, temperature: 0.5, stream: false })
      })
      if (!response.ok) return ''
      const data = await response.json()
      const summary = data.choices?.[0]?.message?.content || ''
      if (summary) {
        db.run('UPDATE conversations SET summary = ? WHERE id = ?', [summary, conversationId])
        saveDb()
      }
      return summary
    } catch {
      return ''
    }
  }

  return {
    loading,
    error,
    getSettings,
    updateSettings,
    getCharacters,
    getCharacter,
    createCharacter,
    updateCharacter,
    deleteCharacter,
    updateCharacterWorldBook,
    getWorldBooks,
    getWorldBook,
    createWorldBook,
    updateWorldBook,
    deleteWorldBook,
    getPresets,
    getPreset,
    createPreset,
    updatePreset,
    deletePreset,
    importPreset,
    streamChat,
    getConversations,
    getConversation,
    createConversation,
    deleteConversation,
    updateConversation,
    getMessages,
    createMessage,
    updateMessage,
    deleteMessage,
    batchCreateMessages,
    importCharacterPng,
    exportData,
    importData,
    fetchModels,
    getSuggestions,
    summarizeContext
  }
}
