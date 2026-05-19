import { Router, Request, Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { getDb, saveDb } from '../db/database.js'

const router = Router()

function resultToObjects(result: any): any[] {
  if (result.length === 0) return []
  const { columns, values } = result[0]
  return values.map(row => {
    const obj: any = {}
    columns.forEach((col, i) => { obj[col] = row[i] })
    return obj
  })
}

function resultToObject(result: any): any | null {
  if (result.length === 0 || result[0].values.length === 0) return null
  const { columns, values } = result[0]
  const obj: any = {}
  columns.forEach((col, i) => { obj[col] = values[0][i] })
  return obj
}

// 获取所有对话
router.get('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec(`
    SELECT c.*, ch.name as character_name, ch.avatar as character_avatar
    FROM conversations c
    LEFT JOIN characters ch ON c.character_id = ch.id
    ORDER BY c.updated_at DESC
  `)
  const conversations = resultToObjects(result)

  // 获取每条对话的最后一条消息
  for (const conv of conversations) {
    const msgResult = db.exec(
      'SELECT content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1',
      [conv.id]
    )
    conv.lastMessage = msgResult.length > 0 && msgResult[0].values.length > 0
      ? msgResult[0].values[0][0] as string
      : null
  }

  res.json(conversations)
})

// 获取单个对话
router.get('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec(`
    SELECT c.*, ch.name as character_name, ch.avatar as character_avatar
    FROM conversations c
    LEFT JOIN characters ch ON c.character_id = ch.id
    WHERE c.id = ?
  `, [req.params.id])
  const conversation = resultToObject(result)

  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found' })
  }

  // 获取消息
  const msgResult = db.exec(
    'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
    [req.params.id]
  )
  conversation.messages = resultToObjects(msgResult)

  res.json(conversation)
})

// 创建对话
router.post('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()

  const character_id = req.body.character_id || null
  const title = req.body.title || '新对话'
  const world_book_ids = req.body.world_book_ids || []
  const local_world_book = req.body.local_world_book || null
  const preset_id = req.body.preset_id || null
  const is_group = req.body.is_group ? 1 : 0
  const group_members = req.body.group_members || []

  db.run(
    `INSERT INTO conversations (id, character_id, title, world_book_ids, local_world_book, preset_id, created_at, updated_at, is_group, group_members)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      character_id,
      title,
      JSON.stringify(world_book_ids),
      local_world_book ? JSON.stringify(local_world_book) : null,
      preset_id,
      now,
      now,
      is_group,
      JSON.stringify(group_members)
    ]
  )
  saveDb()

  // 如果角色卡有开场白，自动创建第一条 AI 消息
  if (character_id) {
    const charResult = db.exec('SELECT data FROM characters WHERE id = ?', [character_id])
    if (charResult.length > 0 && charResult[0].values.length > 0) {
      try {
        const charData = JSON.parse(charResult[0].values[0][0] as string)
        if (charData.first_mes) {
          const greetingId = uuidv4()
          db.run(
            'INSERT INTO messages (id, conversation_id, role, content, character_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            [greetingId, id, 'assistant', charData.first_mes, character_id, now]
          )
          saveDb()
        }
      } catch { /* 角色卡数据格式问题 */ }
    }
  }

  res.json({ id, message: 'Conversation created' })
})

// 更新对话设置（世界书绑定、预设等）
router.put('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const now = new Date().toISOString()
  const { world_book_ids, preset_id, title, is_group, group_members } = req.body

  const updates: string[] = ['updated_at = ?']
  const params: any[] = [now]

  if (world_book_ids !== undefined) {
    updates.push('world_book_ids = ?')
    params.push(JSON.stringify(world_book_ids))
  }
  if (preset_id !== undefined) {
    updates.push('preset_id = ?')
    params.push(preset_id || null)
  }
  if (title !== undefined) {
    updates.push('title = ?')
    params.push(title)
  }
  if (is_group !== undefined) {
    updates.push('is_group = ?')
    params.push(is_group ? 1 : 0)
  }
  if (group_members !== undefined) {
    updates.push('group_members = ?')
    params.push(JSON.stringify(group_members))
  }

  params.push(req.params.id)
  db.run(`UPDATE conversations SET ${updates.join(', ')} WHERE id = ?`, params)
  saveDb()

  res.json({ message: 'Conversation updated' })
})

// 删除对话
router.delete('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  db.run('DELETE FROM messages WHERE conversation_id = ?', [req.params.id])
  db.run('DELETE FROM conversations WHERE id = ?', [req.params.id])

  const changes = db.getRowsModified()
  saveDb()

  if (changes === 0) {
    return res.status(404).json({ error: 'Conversation not found' })
  }

  res.json({ message: 'Conversation deleted' })
})

// 获取对话消息
router.get('/:id/messages', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec(
    'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
    [req.params.id]
  )
  res.json(resultToObjects(result))
})

// 创建消息
router.post('/:id/messages', async (req: Request, res: Response) => {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()

  const { role, content, character_id, parent_id, branch_id = 'main', images } = req.body

  db.run(
    'INSERT INTO messages (id, conversation_id, role, content, character_id, parent_id, branch_id, created_at, images) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, req.params.id, role, content, character_id || null, parent_id || null, branch_id, now, images ? JSON.stringify(images) : null]
  )

  // 更新对话的 updated_at
  db.run('UPDATE conversations SET updated_at = ? WHERE id = ?', [now, req.params.id])
  saveDb()

  res.json({ id, message: 'Message created' })
})

// 更新消息内容
router.put('/:id/messages/:msgId', async (req: Request, res: Response) => {
  const db = await getDb()
  const { content } = req.body

  db.run(
    'UPDATE messages SET content = ? WHERE id = ? AND conversation_id = ?',
    [content, req.params.msgId, req.params.id]
  )
  saveDb()

  res.json({ message: 'Message updated' })
})

// 删除消息
router.delete('/:id/messages/:msgId', async (req: Request, res: Response) => {
  const db = await getDb()
  db.run(
    'DELETE FROM messages WHERE id = ? AND conversation_id = ?',
    [req.params.msgId, req.params.id]
  )
  saveDb()

  res.json({ message: 'Message deleted' })
})

// 批量创建消息（用于同步前端消息到后端）
router.post('/:id/messages/batch', async (req: Request, res: Response) => {
  const db = await getDb()
  const now = new Date().toISOString()
  const { messages } = req.body

  for (const msg of messages) {
    db.run(
      'INSERT OR REPLACE INTO messages (id, conversation_id, role, content, character_id, parent_id, branch_id, created_at, images) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [msg.id, req.params.id, msg.role, msg.content, msg.character_id || null, msg.parent_id || null, msg.branch_id || 'main', msg.created_at || now, msg.images ? JSON.stringify(msg.images) : null]
    )
  }

  db.run('UPDATE conversations SET updated_at = ? WHERE id = ?', [now, req.params.id])
  saveDb()

  res.json({ message: 'Messages saved' })
})

export default router
