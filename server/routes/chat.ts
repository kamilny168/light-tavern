import { Router, Request, Response } from 'express'
import { getDb } from '../db/database.js'
import { buildPrompt, buildGroupPrompt } from '../services/prompt-builder.js'
import { scanWorldBook } from '../services/worldbook-scanner.js'
import { runPostReplyScripts } from '../services/regex-engine.js'

const router = Router()

// 流式代理到 LLM API
router.post('/completions', async (req: Request, res: Response) => {
  try {
    const { conversationId, messages, stream = true } = req.body

    // 获取对话配置
    const db = await getDb()
    const convResult = db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId])

    if (convResult.length === 0 || convResult[0].values.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' })
    }

    const convRow = convResult[0].values[0]
    const convColumns = convResult[0].columns
    const conversation: any = {}
    convColumns.forEach((col, i) => { conversation[col] = convRow[i] })

    // 获取角色卡
    const charResult = db.exec('SELECT * FROM characters WHERE id = ?', [conversation.character_id])
    let character = null
    if (charResult.length > 0 && charResult[0].values.length > 0) {
      const charRow = charResult[0].values[0]
      const charColumns = charResult[0].columns
      character = {}
      charColumns.forEach((col, i) => { character[col] = charRow[i] })
    }

    // 群聊：加载所有群成员
    const isGroup = conversation.is_group === 1 || conversation.is_group === '1'
    let groupCharacters: any[] = []
    if (isGroup && conversation.group_members) {
      const memberIds: string[] = typeof conversation.group_members === 'string'
        ? JSON.parse(conversation.group_members)
        : conversation.group_members
      if (Array.isArray(memberIds) && memberIds.length > 0) {
        for (const mid of memberIds) {
          const gcr = db.exec('SELECT * FROM characters WHERE id = ?', [mid])
          if (gcr.length > 0 && gcr[0].values.length > 0) {
            const gc: any = {}
            gcr[0].columns.forEach((col: string, i: number) => { gc[col] = gcr[0].values[0][i] })
            groupCharacters.push(gc)
          }
        }
      }
    }

    // 获取预设
    let preset: any = null
    if (conversation.preset_id) {
      const presetResult = db.exec('SELECT * FROM presets WHERE id = ?', [conversation.preset_id])
      if (presetResult.length > 0 && presetResult[0].values.length > 0) {
        const presetRow = presetResult[0].values[0]
        const presetColumns = presetResult[0].columns
        preset = {}
        presetColumns.forEach((col, i) => { preset[col] = presetRow[i] })
        // 解析 JSON 字段
        if (typeof preset.prompts === 'string') {
          try { preset.prompts = JSON.parse(preset.prompts) } catch { preset.prompts = [] }
        }
        if (typeof preset.params === 'string') {
          try { preset.params = JSON.parse(preset.params) } catch { preset.params = {} }
        }
      }
    }

    // 扫描世界书
    const worldBookResult = await scanWorldBook(conversation, messages)

    // 获取用户名（从 user_profile 角色卡）
    let userName: string | undefined
    const userResult = db.exec('SELECT data FROM characters WHERE is_user = 1 LIMIT 1')
    if (userResult.length > 0 && userResult[0].values.length > 0) {
      try {
        const userData = JSON.parse(userResult[0].values[0][0] as string)
        if (userData.name) {
          userName = userData.name
        }
      } catch { /* ignore */ }
    }

    // 预处理消息：提取附件中的文件文本内容
    const processedMessages = messages.map((m: any) => {
      let content = m.content || ''
      let images = m.images
      if (typeof images === 'string') {
        try { images = JSON.parse(images) } catch { images = null }
      }
      if (Array.isArray(images)) {
        for (const att of images) {
          if (att.type === 'file' && att.data) {
            content = `[附件: ${att.name}]\n${att.data}\n\n${content}`
            console.log('[Chat] Attached file:', att.name, 'size:', att.data.length)
          }
        }
      }
      return { ...m, content }
    })

    // 构建完整 prompt（群聊用 buildGroupPrompt，单人用 buildPrompt）
    const fullMessages = isGroup && groupCharacters.length > 0
      ? buildGroupPrompt(groupCharacters, processedMessages, worldBookResult.entries, preset, userName, conversation.summary)
      : buildPrompt(character, processedMessages, worldBookResult.entries, preset, userName, conversation.summary)

    // 调试日志：查看 prompt 结构
    const charData = character?.data ? JSON.parse(character.data) : null
    console.log('[Chat] Prompt messages count:', fullMessages.length)
    console.log('[Chat] userName:', userName, 'charName:', charData?.name)
    fullMessages.forEach((m, i) => {
      const preview = m.content.substring(0, 100).replace(/\n/g, ' ')
      console.log(`[Chat] msg[${i}] role=${m.role}: ${preview}...`)
    })

    // 获取 API 配置（从 settings 表）
    const settingsResult = db.exec('SELECT key, value FROM settings WHERE key IN (?, ?, ?)', ['apiUrl', 'apiKey', 'model'])
    const settings: Record<string, string> = {}
    if (settingsResult.length > 0) {
      settingsResult[0].values.forEach(row => {
        settings[row[0] as string] = row[1] as string
      })
    }

    const apiUrl = settings.apiUrl || 'https://api.openai.com/v1'
    const apiKey = settings.apiKey || ''
    const model = settings.model || 'gpt-4o'

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key not configured' })
    }

    // 转发到 LLM API
    const llmBody: any = {
      messages: fullMessages,
      stream,
      model
    }
    // 合并预设参数
    console.log('[Chat] preset_id:', conversation.preset_id, 'preset loaded:', !!preset)
    if (preset?.params) {
      const p = preset.params
      console.log('[Chat] Preset params:', JSON.stringify(p))
      if (p.temperature != null) llmBody.temperature = Number(p.temperature)
      if (p.top_p != null) llmBody.top_p = Number(p.top_p)
      if (p.top_k != null) llmBody.top_k = Number(p.top_k)
      if (p.min_p != null) llmBody.min_p = Number(p.min_p)
      if (p.max_tokens != null) llmBody.max_tokens = Number(p.max_tokens)
      if (p.frequency_penalty != null) llmBody.frequency_penalty = Number(p.frequency_penalty)
      if (p.presence_penalty != null) llmBody.presence_penalty = Number(p.presence_penalty)
      if (p.repetition_penalty != null) llmBody.repetition_penalty = Number(p.repetition_penalty)
    }
    console.log('[Chat] LLM request keys:', Object.keys(llmBody).filter(k => k !== 'messages'))

    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(llmBody)
    })

    if (!response.ok) {
      const error = await response.text()
      return res.status(response.status).json({ error })
    }

    // 流式转发
    if (stream && response.body) {
      console.log('[Chat] Streaming response, Content-Type:', response.headers.get('content-type'))
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no')

      // 立即发送一个空 chunk 建立连接
      res.write(':ok\n\n')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let chunkCount = 0
      let thinkingOpen = false
      let lastHadReasoning = false
      let fullResponseText = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const rawChunk = decoder.decode(value)
        chunkCount++

        // 快速路径：无 reasoning_content 且无需闭合标签，直接透传
        const needsClosing = lastHadReasoning && thinkingOpen
        if (!rawChunk.includes('reasoning_content') && !needsClosing) {
          res.write(rawChunk)
          continue
        }

        // 慢路径：需要处理 reasoning_content 或插入闭合标签
        const lines = rawChunk.split('\n')
        const modifiedLines: string[] = []
        for (const line of lines) {
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            try {
              const data = JSON.parse(line.slice(6))
              const delta = data.choices?.[0]?.delta
              if (delta) {
                // 累积内容文本
                if (delta.content) fullResponseText += delta.content
                const hasReasoning = delta.reasoning_content != null && delta.reasoning_content !== ''
                if (hasReasoning) {
                  if (!thinkingOpen) {
                    thinkingOpen = true
                    delta.content = (delta.content || '') + '<think>'
                  }
                  delta.content = (delta.content || '') + delta.reasoning_content
                  delta.reasoning_content = undefined
                  lastHadReasoning = true
                } else if (needsClosing) {
                  delta.content = '</think>' + (delta.content || '')
                  thinkingOpen = false
                  lastHadReasoning = false
                } else {
                  lastHadReasoning = false
                }
              }
              modifiedLines.push(`data: ${JSON.stringify(data)}`)
            } catch {
              modifiedLines.push(line)
            }
          } else {
            modifiedLines.push(line)
          }
        }
        res.write(modifiedLines.join('\n'))
      }

      if (thinkingOpen) {
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '</think>' } }] })}\n\n`)
      }

      // 对完整回复执行 post-reply regex 脚本
      if (fullResponseText && character) {
        const processed = runPostReplyScripts(fullResponseText, character)
        if (processed !== fullResponseText) {
          console.log('[Chat] Post-reply scripts modified response')
          res.write(`data: ${JSON.stringify({ script_processed: processed })}\n\n`)
        }
      }

      console.log('[Chat] Stream complete, total chunks:', chunkCount)
      res.end()
    } else {
      console.log('[Chat] Non-streaming response, body:', !!response.body)
      const data = await response.json()
      let content = data.choices?.[0]?.message?.content || ''
      if (content && character) {
        content = runPostReplyScripts(content, character)
        if (data.choices?.[0]?.message) {
          data.choices[0].message.content = content
        }
      }
      res.json(data)
    }
  } catch (error) {
    console.error('Chat completion error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// 诊断：查看预设应用情况
router.post('/diagnose', async (req: Request, res: Response) => {
  try {
    const { conversationId } = req.body
    const db = await getDb()
    const convResult = db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId])
    if (convResult.length === 0 || convResult[0].values.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' })
    }
    const convRow = convResult[0].values[0]
    const convColumns = convResult[0].columns
    const conversation: any = {}
    convColumns.forEach((col, i) => { conversation[col] = convRow[i] })

    let preset: any = null
    if (conversation.preset_id) {
      const presetResult = db.exec('SELECT * FROM presets WHERE id = ?', [conversation.preset_id])
      if (presetResult.length > 0 && presetResult[0].values.length > 0) {
        const presetRow = presetResult[0].values[0]
        const presetColumns = presetResult[0].columns
        preset = {}
        presetColumns.forEach((col, i) => { preset[col] = presetRow[i] })
        if (typeof preset.prompts === 'string') {
          try { preset.prompts = JSON.parse(preset.prompts) } catch { preset.prompts = [] }
        }
        if (typeof preset.params === 'string') {
          try { preset.params = JSON.parse(preset.params) } catch { preset.params = {} }
        }
      }
    }

    const activeSystemPrompts = preset?.prompts
      ? preset.prompts.filter((p: any) => p.role === 'system' && p.content && p.enabled !== false)
      : []

    res.json({
      preset_id: conversation.preset_id || null,
      preset_name: preset?.name || null,
      preset_params: preset?.params || null,
      total_prompts: preset?.prompts?.length || 0,
      active_system_prompts: activeSystemPrompts.map((p: any) => ({ name: p.name, preview: p.content.substring(0, 100) }))
    })
  } catch (error) {
    res.status(500).json({ error: 'Diagnose failed' })
  }
})

// 推荐回复
router.post('/suggestions', async (req: Request, res: Response) => {
  try {
    const { conversationId } = req.body
    const db = await getDb()

    // 加载对话
    const convResult = db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId])
    if (convResult.length === 0 || convResult[0].values.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' })
    }
    const convRow = convResult[0].values[0]
    const convColumns = convResult[0].columns
    const conversation: any = {}
    convColumns.forEach((col, i) => { conversation[col] = convRow[i] })

    // 加载角色卡
    const charResult = db.exec('SELECT * FROM characters WHERE id = ?', [conversation.character_id])
    let character = null
    if (charResult.length > 0 && charResult[0].values.length > 0) {
      const charRow = charResult[0].values[0]
      const charColumns = charResult[0].columns
      character = {}
      charColumns.forEach((col, i) => { character[col] = charRow[i] })
    }

    // 加载最近 10 条消息
    const msgResult = db.exec(
      'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 10',
      [conversationId]
    )
    let recentMessages: any[] = []
    if (msgResult.length > 0) {
      const { columns, values } = msgResult[0]
      recentMessages = values.map(row => {
        const obj: any = {}
        columns.forEach((col, i) => { obj[col] = row[i] })
        return obj
      }).reverse()
    }

    // 构建 prompt
    const charData = character?.data ? JSON.parse(character.data) : null
    const charName = charData?.name || '角色'

    // 最近对话
    const recentMsgs = recentMessages.slice(-6)
    const historyText = recentMsgs.map(m => {
      const role = m.role === 'user' ? '用户' : charName
      return `${role}: ${m.content.substring(0, 200)}`
    }).join('\n')

    const prompt = [
      {
        role: 'system',
        content: `你不是角色，你是一个建议生成器。你的任务是根据角色扮演对话，为用户推荐接下来可以发送的消息。

规则：
- 生成恰好 3 条建议
- 每条 10-25 个中文字符
- 建议应该多样化（不同的方向、情绪或话题）
- 贴合对话语境和角色性格
- 严格按以下格式输出，不要加任何解释：

1. [建议]
2. [建议]
3. [建议]`
      },
      {
        role: 'user',
        content: `对话：\n${historyText}\n\n给用户接下来发什么的 3 条建议：`
      }
    ]

    // 获取 API 配置
    const settingsResult = db.exec('SELECT key, value FROM settings WHERE key IN (?, ?, ?)', ['apiUrl', 'apiKey', 'model'])
    const settings: Record<string, string> = {}
    if (settingsResult.length > 0) {
      settingsResult[0].values.forEach(row => {
        settings[row[0] as string] = row[1] as string
      })
    }

    const apiUrl = settings.apiUrl || 'https://api.openai.com/v1'
    const apiKey = settings.apiKey || ''
    const model = settings.model || 'gpt-4o'

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key not configured' })
    }

    // 调用 LLM（非流式）
    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        messages: prompt,
        model,
        max_tokens: 256,
        temperature: 0.7,
        stream: false
      })
    })

    if (!response.ok) {
      return res.status(response.status).json({ error: await response.text() })
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content || ''
    console.log('[Suggestions] Raw LLM response:', content.substring(0, 300))

    // 解析回复（支持多种格式）
    let suggestions: string[] = []
    // 格式 1: JSON 数组
    try {
      const parsed = JSON.parse(content)
      if (Array.isArray(parsed)) suggestions = parsed
      else if (parsed.suggestions) suggestions = parsed.suggestions
    } catch {
      // 格式 2: 编号列表 "1. xxx\n2. xxx\n3. xxx"
      const lines = content.split('\n').filter(l => /^\d+[\.\)、]\s*/.test(l.trim()))
      if (lines.length > 0) {
        suggestions = lines.map(l => l.replace(/^\d+[\.\)、]\s*/, '').replace(/^\[|\]$/g, '').trim())
      }
      // 格式 3: 从文本中提取 JSON 数组
      if (suggestions.length === 0) {
        const arrMatch = content.match(/\[([\s\S]*)\]/)
        if (arrMatch) {
          try { suggestions = JSON.parse(arrMatch[0]) } catch { /* ignore */ }
        }
      }
    }
    suggestions = suggestions.map(s => String(s).trim()).filter(s => s.length > 0).slice(0, 3)

    res.json({ suggestions })
  } catch (error) {
    console.error('Suggestions error:', error)
    res.status(500).json({ error: 'Failed to generate suggestions' })
  }
})

// 总结上下文
router.post('/summarize', async (req: Request, res: Response) => {
  try {
    const { conversationId } = req.body
    const db = await getDb()

    // 加载对话
    const convResult = db.exec('SELECT * FROM conversations WHERE id = ?', [conversationId])
    if (convResult.length === 0 || convResult[0].values.length === 0) {
      return res.status(404).json({ error: 'Conversation not found' })
    }
    const convRow = convResult[0].values[0]
    const convColumns = convResult[0].columns
    const conversation: any = {}
    convColumns.forEach((col, i) => { conversation[col] = convRow[i] })

    // 加载角色卡
    const charResult = db.exec('SELECT * FROM characters WHERE id = ?', [conversation.character_id])
    let charName = '角色'
    if (charResult.length > 0 && charResult[0].values.length > 0) {
      const charData = JSON.parse(charResult[0].values[0][2] as string)
      if (charData.name) charName = charData.name
    }

    // 加载所有消息（最近 50 条，避免超出 token 限制）
    const msgResult = db.exec(
      'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 50',
      [conversationId]
    )
    const messages: any[] = []
    if (msgResult.length > 0) {
      const { columns, values } = msgResult[0]
      for (const row of values) {
        const obj: any = {}
        columns.forEach((col, i) => { obj[col] = row[i] })
        messages.push(obj)
      }
    }

    const existingSummary = conversation.summary || ''

    // 构建总结 prompt
    const summaryPrompt = existingSummary
      ? `之前的总结：\n${existingSummary}\n\n请基于之前的总结和以下新对话，更新并合并总结为一整段文字。`
      : '请根据以下对话，生成一段简洁的总结。'

    const prompt = [
      {
        role: 'system',
        content: `你是${charName}故事的记录者。${summaryPrompt}
总结要求：
- 用中文写成一段连续文字，不要用列表
- 记录关键事件、角色关系变化、重要设定和情节发展
- 保持客观，不要添加未发生的内容
- 不超过 300 字`
      },
      {
        role: 'user',
        content: messages.map(m => `${m.role === 'user' ? '用户' : charName}: ${m.content.substring(0, 300)}`).join('\n')
      }
    ]

    // 获取 API 配置
    const settingsResult = db.exec('SELECT key, value FROM settings WHERE key IN (?, ?, ?)', ['apiUrl', 'apiKey', 'model'])
    const settings: Record<string, string> = {}
    if (settingsResult.length > 0) {
      settingsResult[0].values.forEach((row: any) => {
        settings[row[0] as string] = row[1] as string
      })
    }

    const apiUrl = settings.apiUrl || 'https://api.openai.com/v1'
    const apiKey = settings.apiKey || ''
    const model = settings.model || 'gpt-4o'

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key not configured' })
    }

    // 调用 LLM（非流式）
    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        messages: prompt,
        model,
        max_tokens: 500,
        temperature: 0.5,
        stream: false
      })
    })

    if (!response.ok) {
      return res.status(response.status).json({ error: await response.text() })
    }

    const data = await response.json()
    const summary = data.choices?.[0]?.message?.content || ''

    // 存入数据库
    db.run('UPDATE conversations SET summary = ? WHERE id = ?', [summary, conversationId])

    // 手动持久化（saveDb 在 conversations 路由中定义，这里直接调用）
    const { saveDb } = await import('../db/database.js')
    saveDb()

    res.json({ summary })
  } catch (error) {
    console.error('Summarize error:', error)
    res.status(500).json({ error: 'Failed to summarize' })
  }
})

export default router
