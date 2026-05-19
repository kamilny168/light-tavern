import { getDb } from './database'

interface WorldBookEntry {
  uid: number
  key: string[]
  keysecondary: string[]
  comment: string
  content: string
  constant: boolean
  selective: boolean
  selectiveLogic: number
  order: number
  position: number
  disable: boolean
  probability: number
  useProbability: boolean
  depth: number
  scanDepth: number | null
  caseSensitive: boolean | null
  matchWholeWords: boolean | null
  useRegex: boolean
}

interface ScanResult {
  entries: WorldBookEntry[]
  totalTokens: number
}

// 辅助函数：将 sql.js 查询结果转换为单个对象
function resultToObject(result: any): any | null {
  if (result.length === 0 || result[0].values.length === 0) return null
  const { columns, values } = result[0]
  const obj: any = {}
  columns.forEach((col, i) => { obj[col] = values[0][i] })
  return obj
}

// 兼容 SillyTavern 格式和内部格式
function normalizeEntry(e: any): WorldBookEntry {
  const keys = e.key || e.keys || []
  const keysecondary = e.keysecondary || e.secondary_keys || []
  const order = e.order ?? e.insertion_order ?? 100
  let position = e.position ?? 0
  if (typeof position === 'string') {
    position = position === 'after_char' ? 1 : 0
  }
  const disable = e.disable ?? !(e.enabled ?? true)
  const ext = e.extensions || {}

  return {
    uid: e.uid ?? e.id ?? 0,
    key: Array.isArray(keys) ? keys : [],
    keysecondary: Array.isArray(keysecondary) ? keysecondary : [],
    comment: e.comment || '',
    content: e.content || '',
    constant: e.constant ?? false,
    selective: e.selective ?? false,
    selectiveLogic: e.selectiveLogic ?? ext.selectiveLogic ?? 0,
    order,
    position,
    probability: e.probability ?? ext.probability ?? 100,
    depth: e.depth ?? ext.depth ?? 0,
    caseSensitive: e.caseSensitive ?? ext.case_sensitive ?? null,
    matchWholeWords: e.matchWholeWords ?? ext.match_whole_words ?? null,
    useRegex: e.use_regex ?? false,
    disable,
    scanDepth: e.scanDepth ?? null
  }
}

export async function scanWorldBook(
  conversation: any,
  messages: any[]
): Promise<ScanResult> {
  const db = await getDb()
  const entries: WorldBookEntry[] = []

  // 获取全局世界书（enabled=1 的对所有对话生效）
  const allWbResult = db.exec('SELECT * FROM world_books WHERE enabled = 1')
  if (allWbResult.length > 0 && allWbResult[0].values.length > 0) {
    const { columns, values } = allWbResult[0]
    for (const row of values) {
      const wb: any = {}
      columns.forEach((col: string, i: number) => { wb[col] = row[i] })
      try {
        const wbEntries = JSON.parse(wb.entries)
        entries.push(...(Object.values(wbEntries) as any[]).map(normalizeEntry))
      } catch { /* 条目格式错误 */ }
    }
  }

  // 获取本地世界书
  if (conversation.local_world_book) {
    const localEntries = JSON.parse(conversation.local_world_book)
    entries.push(...(Object.values(localEntries) as any[]).map(normalizeEntry))
  }

  // 获取角色卡嵌入的世界书
  const charResult = db.exec('SELECT * FROM characters WHERE id = ?', [conversation.character_id])
  const character = resultToObject(charResult)
  if (character?.character_book) {
    const charBook = JSON.parse(character.character_book)
    console.log('[WorldBook] charBook type:', Array.isArray(charBook.entries) ? 'array' : typeof charBook.entries, 'count:', charBook.entries ? Object.keys(charBook.entries).length : 0)
    if (charBook.entries) {
      entries.push(...(Object.values(charBook.entries) as any[]).map(normalizeEntry))
    }
  }

  // 扫描匹配：使用各条目 depth 的最大值
  const maxDepth = Math.max(4, ...entries.map(e => e.depth || 4))
  const scanMessages = messages.slice(-maxDepth)

  console.log(`[WorldBook] Total entries: ${entries.length}, maxDepth=${maxDepth}, scanning last ${scanMessages.length} msgs`)

  const matchedEntries: WorldBookEntry[] = []

  for (const entry of entries) {
    if (entry.disable) continue

    // 常驻条目始终注入
    if (entry.constant) {
      matchedEntries.push(entry)
      continue
    }

    // 按条目 depth 扫描
    const entryDepth = entry.depth || 4
    const entryScanMessages = scanMessages.slice(-entryDepth)
    const textToScan = entryScanMessages.map(m => m.content).join('\n')

    // 关键词匹配
    const matched = matchKeywords(textToScan, entry)
    if (matched) {
      // 概率检查
      if (entry.useProbability && entry.probability < 100) {
        if (Math.random() * 100 > entry.probability) continue
      }
      matchedEntries.push(entry)
    }
  }
  console.log(`[WorldBook] Matched ${matchedEntries.length}/${entries.length} entries`)

  // 按 order 排序
  matchedEntries.sort((a, b) => a.order - b.order)

  // 估算 token 数（简化：1 中文 ≈ 2 tokens）
  const totalTokens = matchedEntries.reduce((sum, e) => sum + e.content.length * 2, 0)

  return {
    entries: matchedEntries,
    totalTokens
  }
}

function matchKeywords(text: string, entry: WorldBookEntry): boolean {
  // 防御性检查：key 必须是数组
  if (!Array.isArray(entry.key) || entry.key.length === 0) return false

  const caseSensitive = entry.caseSensitive ?? false
  const matchWholeWords = entry.matchWholeWords ?? false
  const useRegex = entry.useRegex

  const searchText = caseSensitive ? text : text.toLowerCase()

  // 检查主关键词
  const keyMatch = entry.key.some(keyword => {
    const k = caseSensitive ? keyword : keyword.toLowerCase()

    if (useRegex) {
      try {
        const regex = new RegExp(k, caseSensitive ? 'g' : 'gi')
        return regex.test(searchText)
      } catch {
        return false
      }
    }

    if (matchWholeWords) {
      const regex = new RegExp(`\\b${escapeRegex(k)}\\b`, caseSensitive ? 'g' : 'gi')
      return regex.test(searchText)
    }

    return searchText.includes(k)
  })

  // 如果不需要 selective，主键匹配即可
  if (!entry.selective) return keyMatch

  // 防御性检查：keysecondary 必须是数组
  if (!Array.isArray(entry.keysecondary)) return keyMatch

  // 检查次关键词
  const secondaryMatch = entry.keysecondary.some(keyword => {
    const k = caseSensitive ? keyword : keyword.toLowerCase()

    if (useRegex) {
      try {
        const regex = new RegExp(k, caseSensitive ? 'g' : 'gi')
        return regex.test(searchText)
      } catch {
        return false
      }
    }

    if (matchWholeWords) {
      const regex = new RegExp(`\\b${escapeRegex(k)}\\b`, caseSensitive ? 'g' : 'gi')
      return regex.test(searchText)
    }

    return searchText.includes(k)
  })

  // 根据 selectiveLogic 决定
  switch (entry.selectiveLogic) {
    case 0: // AND — 主键和次键都匹配
      return keyMatch && secondaryMatch
    case 1: // AND NOT — 主键匹配且次键不匹配
      return keyMatch && !secondaryMatch
    case 2: // NOT AND — 主键不匹配但次键匹配
      return !keyMatch && secondaryMatch
    default:
      return keyMatch && secondaryMatch
  }
}

function escapeRegex(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
