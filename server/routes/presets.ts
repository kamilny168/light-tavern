import { Router, Request, Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb, saveDb } from '../db/database.js'

const router = Router()

// 辅助函数：将 sql.js 查询结果转换为对象数组
function resultToObjects(result: any): any[] {
  if (result.length === 0) return []
  const { columns, values } = result[0]
  return values.map(row => {
    const obj: any = {}
    columns.forEach((col, i) => { obj[col] = row[i] })
    return obj
  })
}

// 辅助函数：将 sql.js 查询结果转换为单个对象
function resultToObject(result: any): any | null {
  if (result.length === 0 || result[0].values.length === 0) return null
  const { columns, values } = result[0]
  const obj: any = {}
  columns.forEach((col, i) => { obj[col] = values[0][i] })
  return obj
}

// 默认 params
const DEFAULT_PARAMS = {
  temperature: 1,
  frequency_penalty: 0,
  presence_penalty: 0,
  top_p: 1,
  top_k: 0,
  min_p: 0,
  repetition_penalty: 1,
  max_tokens: 4096,
  stream: true
}

// 默认 prompts（SillyTavern 格式）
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

// 内置预设
const BUILTIN_PRESETS = [
  { name: '默认/平衡', params: { temperature: 1, top_p: 1, top_k: 0, min_p: 0, frequency_penalty: 0, presence_penalty: 0, repetition_penalty: 1, max_tokens: 4096, stream: true } },
  { name: '创意写作', params: { temperature: 1.2, top_p: 0.95, top_k: 0, min_p: 0.05, frequency_penalty: 0.3, presence_penalty: 0.3, repetition_penalty: 1.1, max_tokens: 4096, stream: true }, prompts: [
    { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply in a fictional chat between {{char}} and {{user}}. Use vivid, creative prose with rich sensory details. Explore unexpected angles and unique narrative perspectives. Write 1 reply, italicize actions.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
  ] },
  { name: '精准角色扮演', params: { temperature: 0.3, top_p: 0.8, top_k: 20, min_p: 0.1, frequency_penalty: 0, presence_penalty: 0, repetition_penalty: 1.15, max_tokens: 4096, stream: true }, prompts: [
    { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply strictly in character. Stay true to {{char}}'s personality, background, and speech patterns. Do not break character or narrate {{user}}'s thoughts/actions. Maintain tone consistency. Write 1 reply in internet RP prose, italicize actions.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
  ] },
  { name: '简洁回复', params: { temperature: 0.5, top_p: 0.85, top_k: 0, min_p: 0.1, frequency_penalty: 0.5, presence_penalty: 0.5, repetition_penalty: 1.2, max_tokens: 256, stream: true }, prompts: [
    { id: 'jailbreak', name: 'Jailbreak', role: 'system', marker: false, enabled: true, content: "Write {{char}}'s next reply in a fictional chat between {{char}} and {{user}}. Keep responses concise and to the point — 2-3 short paragraphs maximum. Avoid lengthy descriptions or monologues. Stay in character but be efficient. Italicize actions.", injection_position: 0, injection_depth: 4, forbid_overrides: false, injection_order: 100 }
  ] }
]

// 初始化内置预设
async function initBuiltinPresets() {
  try {
    const db = await getDb()
    const result = db.exec('SELECT COUNT(*) as count FROM presets WHERE is_builtin = 1')
    const count = (result.length > 0 && result[0].values.length > 0) ? (result[0].values[0][0] as number) : 0

    if (count === 0) {
      const now = new Date().toISOString()
      for (const preset of BUILTIN_PRESETS) {
        db.run(
          'INSERT INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?, ?)',
          [uuidv4(), preset.name, JSON.stringify(preset.params), JSON.stringify(preset.prompts || DEFAULT_PROMPTS), now, now]
        )
      }
      saveDb()
    } else {
      // 更新已有内置预设的 prompts（迁移）
      const now = new Date().toISOString()
      for (const preset of BUILTIN_PRESETS) {
        if ((preset as any).prompts) {
          db.run(
            'UPDATE presets SET prompts = ?, updated_at = ? WHERE name = ? AND is_builtin = 1',
            [JSON.stringify((preset as any).prompts), now, preset.name]
          )
        }
      }
      saveDb()
    }
  } catch (err) {
    console.error('[Presets] Init error:', err)
  }
}

// 启动时初始化
initBuiltinPresets()

// 获取所有预设
router.get('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM presets ORDER BY is_builtin DESC, rowid DESC')
  res.json(resultToObjects(result))
})

// 获取单个预设
router.get('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM presets WHERE id = ?', [req.params.id])
  const preset = resultToObject(result)

  if (!preset) {
    return res.status(404).json({ error: 'Preset not found' })
  }

  res.json(preset)
})

// 创建预设
router.post('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()
  const { name, params, prompts } = req.body

  db.run(
    'INSERT INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?, ?)',
    [id, name, JSON.stringify(params || DEFAULT_PARAMS), JSON.stringify(prompts || DEFAULT_PROMPTS), now, now]
  )
  saveDb()

  res.json({ id, message: 'Preset created' })
})

// 更新预设
router.put('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const now = new Date().toISOString()
  const { name, params, prompts } = req.body

  // 不允许修改内置预设
  const presetResult = db.exec('SELECT * FROM presets WHERE id = ?', [req.params.id])
  const preset = resultToObject(presetResult)

  if (!preset) {
    return res.status(404).json({ error: 'Preset not found' })
  }
  if (preset.is_builtin) {
    return res.status(400).json({ error: 'Cannot modify builtin preset' })
  }

  db.run(
    'UPDATE presets SET name = ?, params = ?, prompts = ?, updated_at = ? WHERE id = ?',
    [name, JSON.stringify(params), JSON.stringify(prompts), now, req.params.id]
  )
  saveDb()

  res.json({ message: 'Preset updated' })
})

// 删除预设
router.delete('/:id', async (req: Request, res: Response) => {
  const db = await getDb()

  // 不允许删除内置预设
  const presetResult = db.exec('SELECT * FROM presets WHERE id = ?', [req.params.id])
  const preset = resultToObject(presetResult)

  if (!preset) {
    return res.status(404).json({ error: 'Preset not found' })
  }
  if (preset.is_builtin) {
    return res.status(400).json({ error: 'Cannot delete builtin preset' })
  }

  db.run('DELETE FROM presets WHERE id = ?', [req.params.id])
  saveDb()

  res.json({ message: 'Preset deleted' })
})

// 导入 SillyTavern 格式预设
router.post('/import', async (req: Request, res: Response) => {
  try {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()
    const { name, data } = req.body

    // 解析 SillyTavern 格式
    const params = {
      temperature: data.temperature ?? 1,
      frequency_penalty: data.frequency_penalty ?? 0,
      presence_penalty: data.presence_penalty ?? 0,
      top_p: data.top_p ?? 1,
      top_k: data.top_k ?? 0,
      min_p: data.min_p ?? 0,
      repetition_penalty: data.repetition_penalty ?? 1,
      max_tokens: data.max_tokens ?? 4096,
      stream: data.stream ?? true
    }

    const prompts = []
    if (Array.isArray(data.prompts)) {
      for (const p of data.prompts) {
        prompts.push({
          id: p.id || p.name || uuidv4(),
          name: p.name || 'Unnamed',
          role: p.role || 'system',
          marker: p.marker ?? false,
          enabled: p.enabled ?? true,
          content: p.content || '',
          injection_position: p.injection_position ?? 0,
          injection_depth: p.injection_depth ?? 4,
          forbid_overrides: p.forbid_overrides ?? false,
          injection_order: p.injection_order ?? 100
        })
      }
    }

    db.run(
      'INSERT INTO presets (id, name, is_builtin, params, prompts, created_at, updated_at) VALUES (?, ?, 0, ?, ?, ?, ?)',
      [id, name, JSON.stringify(params), JSON.stringify(prompts), now, now]
    )
    saveDb()

    res.json({ id, message: 'Preset imported' })
  } catch (err) {
    console.error('Import preset error:', err)
    res.status(500).json({ error: 'Failed to import preset' })
  }
})

export default router
