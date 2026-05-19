import { Router, Request, Response } from 'express'
import { getDb } from '../db/database.js'

const router = Router()

// 获取可用模型列表
router.get('/', async (req: Request, res: Response) => {
  try {
    const db = await getDb()

    // 获取 API 配置
    const settingsResult = db.exec('SELECT key, value FROM settings WHERE key IN (?, ?)', ['apiUrl', 'apiKey'])
    const settings: Record<string, string> = {}
    if (settingsResult.length > 0) {
      settingsResult[0].values.forEach(row => {
        settings[row[0] as string] = row[1] as string
      })
    }

    const apiUrl = settings.apiUrl || 'https://api.openai.com/v1'
    const apiKey = settings.apiKey || ''

    if (!apiKey) {
      return res.status(400).json({ error: 'API Key not configured' })
    }

    // 调用 /v1/models 接口
    const response = await fetch(`${apiUrl}/models`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`
      }
    })

    if (!response.ok) {
      const error = await response.text()
      return res.status(response.status).json({ error })
    }

    const data = await response.json() as any

    // 提取模型列表（兼容 OpenAI 格式）
    const models = (data.data || []).map((m: any) => ({
      id: m.id,
      name: m.id,
      provider: detectProvider(m.id, apiUrl)
    }))

    // 按提供商分组排序
    models.sort((a: any, b: any) => {
      if (a.provider !== b.provider) return a.provider.localeCompare(b.provider)
      return a.name.localeCompare(b.name)
    })

    res.json({ models })
  } catch (error) {
    console.error('Fetch models error:', error)
    res.status(500).json({ error: 'Failed to fetch models' })
  }
})

function detectProvider(modelId: string, apiUrl: string): string {
  const url = apiUrl.toLowerCase()
  const model = modelId.toLowerCase()

  if (url.includes('openai') || model.startsWith('gpt-') || model.startsWith('o1-') || model.startsWith('o3-')) {
    return 'OpenAI'
  }
  if (url.includes('anthropic') || model.startsWith('claude-')) {
    return 'Anthropic'
  }
  if (url.includes('deepseek') || model.startsWith('deepseek-')) {
    return 'DeepSeek'
  }
  if (url.includes('google') || model.startsWith('gemini-')) {
    return 'Google'
  }
  if (url.includes('groq') || model.startsWith('llama-') || model.startsWith('mixtral-')) {
    return 'Groq'
  }

  return '其他'
}

export default router
