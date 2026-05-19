import { runPrePromptScripts, runPromptOnlyScripts } from './regex-engine'

interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
}

interface WorldBookEntry {
  content: string
  position: number
  addMemo: boolean
  comment: string
}

interface PresetConfig {
  system_prompt?: string
  post_history_instructions?: string
}

function replacePlaceholders(text: string, userName?: string, charName?: string, stVars?: Map<string, string>): string {
  if (!text) return text
  let result = text
  if (userName) result = result.replace(/\{\{user\}\}/g, userName)
  if (charName) result = result.replace(/\{\{char\}\}/g, charName)
  // 处理 SillyTavern 宏（兼容酒馆生态）
  result = processSTMacros(result, stVars)
  return result
}

// SillyTavern 宏处理器
function processSTMacros(text: string, stVars?: Map<string, string>): string {
  const vars = stVars || new Map<string, string>()
  let result = text
  // {{// 注释 }} — 移除注释（支持多行）
  result = result.replace(/\{\{\/\/[\s\S]*?\}\}/g, '')
  // {{trim}} — 移除宏标签本身
  result = result.replace(/\{\{trim\}\}/gi, '')
  // {{random::opt1::opt2::...}} — 随机选一个
  result = result.replace(/\{\{random::([^}]+)\}\}/gi, (_, opts: string) => {
    const options = opts.split('::').filter((o: string) => o.trim())
    return options.length > 0 ? options[Math.floor(Math.random() * options.length)].trim() : ''
  })
  // {{getvar::name}} — 获取变量值
  result = result.replace(/\{\{getvar::([^}]+)\}\}/gi, (_, name: string) => {
    return vars.get(name.trim()) || ''
  })
  // {{setvar::name::value}} — 设置变量，输出 value 到 prompt
  result = result.replace(/\{\{setvar::([^:]+)::([^}]*)\}\}/gi, (_, name: string, value: string) => {
    vars.set(name.trim(), value.trim())
    return value.trim()
  })
  return result
}

export function buildPrompt(
  character: any,
  messages: any[],
  worldBookEntries: WorldBookEntry[],
  preset: any,
  userName?: string,
  summary?: string | null
): Message[] {
  const fullMessages: Message[] = []
  const stVars = new Map<string, string>()
  const characterData = character?.data ? JSON.parse(character.data) : null
  const charName = characterData?.name

  // 1. System prompt（按 injection_position 分组）
  const pos0Prompts: any[] = []  // 在最前面
  const pos1Prompts: any[] = []  // 在最后一条用户消息之前
  const pos2Prompts: any[] = []  // 在对话历史之后

  if (Array.isArray(preset?.prompts)) {
    for (const p of preset.prompts) {
      if (p.role !== 'system' || p.enabled === false) continue

      // 标记型 prompt：自动填充角色数据
      let content = p.content
      if (!content && p.marker && characterData) {
        content = fillMarkerContent(p.id, characterData, userName)
      }

      if (content) {
        const pos = p.injection_position ?? 0
        const msg = { role: 'system' as const, content: replacePlaceholders(content, userName, charName, stVars) }
        if (pos === 1) pos1Prompts.push(msg)
        else if (pos === 2) pos2Prompts.push(msg)
        else pos0Prompts.push(msg)
      }
    }
  }

  // 注入 position=0 的提示词（最前面）
  for (const m of pos0Prompts) fullMessages.push(m)

  // 2. 世界书条目（position = 0，主 prompt 前）
  const position0Entries = worldBookEntries.filter(e => e.position === 0)
  if (position0Entries.length > 0) {
    const worldInfo = position0Entries.map(e => {
      const content = replacePlaceholders(e.content, userName, charName, stVars)
      if (e.addMemo && e.comment) {
        return `[${e.comment}]\n${content}`
      }
      return content
    }).join('\n\n')

    fullMessages.push({
      role: 'system',
      content: `[World Info]\n${worldInfo}`
    })
  }

  // 3. 角色设定
  const charPrompt = characterData ? buildCharacterPrompt(characterData, userName, charName, stVars) : null
  if (charPrompt) {
    fullMessages.push({
      role: 'system',
      content: charPrompt
    })
  }

  // 3.5 对话摘要（注入在角色设定之后、对话历史之前）
  if (summary) {
    fullMessages.push({
      role: 'system',
      content: `[Conversation Summary - 之前的故事]\n${summary}`
    })
  }

  // 4. 对话历史
  for (const msg of messages) {
    fullMessages.push({
      role: msg.role as 'user' | 'assistant',
      content: msg.content
    })
  }

  // 5. injection_position=1 的 prompt + 世界书（插入到最后一条用户消息之前）
  const position1Entries = worldBookEntries.filter(e => e.position === 1)
  const inChatMessages: any[] = []

  // 世界书 position=1
  if (position1Entries.length > 0) {
    const worldInfo = position1Entries.map(e => {
      const content = replacePlaceholders(e.content, userName, charName, stVars)
      if (e.addMemo && e.comment) {
        return `[${e.comment}]\n${content}`
      }
      return content
    }).join('\n\n')
    inChatMessages.push({ role: 'system', content: `[World Info]\n${worldInfo}` })
  }

  // 预设 position=1 prompt
  for (const m of pos1Prompts) inChatMessages.push(m)

  // 插入
  const lastUserIndex = fullMessages.findLastIndex(m => m.role === 'user')
  if (lastUserIndex !== -1) {
    fullMessages.splice(lastUserIndex, 0, ...inChatMessages)
  } else {
    fullMessages.push(...inChatMessages)
  }

  // 6. injection_position=2 prompt（对话历史之后）
  for (const m of pos2Prompts) {
    fullMessages.push(m)
  }

  // 6.5 Post-history instructions（如果有的话）
  if (preset?.config?.post_history_instructions) {
    fullMessages.push({
      role: 'system',
      content: replacePlaceholders(preset.config.post_history_instructions, userName, charName, stVars)
    })
  }

  // 7. 执行角色卡 regex 脚本（pre-prompt）
  for (const msg of fullMessages) {
    msg.content = runPrePromptScripts(msg.content, character)
    msg.content = runPromptOnlyScripts(msg.content, character)
  }

  return fullMessages
}

// 群聊模式 prompt
export function buildGroupPrompt(
  characters: any[],
  messages: any[],
  worldBookEntries: WorldBookEntry[],
  preset: any,
  userName?: string,
  summary?: string | null
): Message[] {
  const fullMessages: Message[] = []
  const stVars = new Map<string, string>()

  // 构建群角色列表描述
  const charDescriptions = characters.map(c => {
    const data = typeof c.data === 'string' ? JSON.parse(c.data) : (c.data || {})
    return `- ${data.name || c.name}: ${(data.personality || data.description || '').substring(0, 200)}`
  }).join('\n')

  const charNames = characters.map(c => {
    const data = typeof c.data === 'string' ? JSON.parse(c.data) : (c.data || {})
    return data.name || c.name
  }).join('、')

  // 系统提示
  fullMessages.push({
    role: 'system',
    content: `你是一个群聊的叙事引擎。你需要同时扮演以下角色：

${charDescriptions}

用户扮演的是 ${userName || '用户'}。

OUTPUT FORMAT - YOU MUST FOLLOW THIS EXACTLY:
When generating character dialogue, you MUST prefix EVERY character's speech with their name in brackets, like this:

[${characters.map(c => { try { const d = typeof c.data === 'string' ? JSON.parse(c.data) : (c.data || {}); return d.name || c.name } catch { return '角色' } }).join(']: 对话...\n[')}]: 对话...

You MUST NOT write narrative prose or first-person perspective. Only output character dialogue with [name]: prefix.
You MUST NOT prefix the user's speech with [user] or describe what the user does.`
  })

  // 角色详细设定
  for (const c of characters) {
    const data = typeof c.data === 'string' ? JSON.parse(c.data) : (c.data || {})
    const charName = data.name || c.name
    const parts: string[] = []
    if (data.personality) parts.push(`性格: ${data.personality}`)
    if (data.scenario) parts.push(`背景: ${data.scenario}`)
    if (data.description) parts.push(`描述: ${data.description.substring(0, 200)}`)
    if (parts.length > 0) {
      fullMessages.push({
        role: 'system',
        content: `[${charName}的角色信息]\n${parts.join('\n')}`
      })
    }
  }

  // 摘要
  if (summary) {
    fullMessages.push({
      role: 'system',
      content: `[Conversation Summary - 之前的故事]\n${summary}`
    })
  }

  // 对话历史（按 character_id 区分发言人）
  for (const msg of messages) {
    if (msg.role === 'user') {
      fullMessages.push({ role: 'user', content: msg.content })
    } else if (msg.character_id && characters.length > 0) {
      const charData = characters.find(c => c.id === msg.character_id)
      if (charData) {
        const data = typeof charData.data === 'string' ? JSON.parse(charData.data) : (charData.data || {})
        const charName = data.name || charData.name
        // 去掉已有的 [角色名]: 前缀，避免重复
        const cleanContent = msg.content.replace(new RegExp(`^\\[${charName}\\]\\s*[：:]\\s*`), '').trim()
        fullMessages.push({
          role: 'assistant',
          content: `[${charName}]: ${cleanContent}`
        })
      }
    } else {
      fullMessages.push({ role: 'assistant', content: msg.content })
    }
  }

  // 在对话历史之后加一个强格式提醒
  fullMessages.push({
    role: 'system',
    content: `记住：用 [角色名]: 对话内容 的格式回复。每条对话必须独占一行，不同角色之间用空行分隔。`
  })

  // 执行 regex 脚本
  for (const msg of fullMessages) {
    for (const c of characters) {
      msg.content = runPrePromptScripts(msg.content, c)
      msg.content = runPromptOnlyScripts(msg.content, c)
    }
  }

  return fullMessages
}

// 自动填充标记型 prompt 内容
function fillMarkerContent(id: string, charData: any, userName?: string): string | null {
  switch (id) {
    case 'charDescription':
      return charData.description || null
    case 'charPersonality':
      return charData.personality || null
    case 'scenario':
      return charData.scenario || null
    case 'chatExamples':
      return charData.mes_example || null
    case 'personaDescription':
      return charData.persona_description || null
    default:
      return null
  }
}

function buildCharacterPrompt(data: any, userName?: string, charName?: string, stVars?: Map<string, string>): string {
  const parts: string[] = []

  if (data.name) {
    parts.push(`You are ${data.name}.`)
  }

  if (data.description) {
    parts.push(`[Description]\n${replacePlaceholders(data.description, userName, charName, stVars)}`)
  }

  if (data.personality) {
    parts.push(`[Personality]\n${replacePlaceholders(data.personality, userName, charName, stVars)}`)
  }

  if (data.scenario) {
    parts.push(`[Scenario]\n${replacePlaceholders(data.scenario, userName, charName, stVars)}`)
  }

  if (data.first_mes) {
    parts.push(`[First Message]\n${replacePlaceholders(data.first_mes, userName, charName, stVars)}`)
  }

  if (data.mes_example) {
    parts.push(`[Example Dialogue]\n${replacePlaceholders(data.mes_example, userName, charName, stVars)}`)
  }

  if (data.system_prompt) {
    parts.push(`[System]\n${replacePlaceholders(data.system_prompt, userName, charName, stVars)}`)
  }

  return parts.join('\n\n')
}
