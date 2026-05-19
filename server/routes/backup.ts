import { Router, Request, Response } from 'express'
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

// 导出所有数据
router.get('/export', async (req: Request, res: Response) => {
  const db = await getDb()

  const characters = resultToObjects(db.exec('SELECT * FROM characters'))
  const worldBooks = resultToObjects(db.exec('SELECT * FROM world_books'))
  const conversations = resultToObjects(db.exec('SELECT * FROM conversations'))
  const messages = resultToObjects(db.exec('SELECT * FROM messages'))
  const presets = resultToObjects(db.exec('SELECT * FROM presets WHERE is_builtin = 0'))

  const exportData = {
    version: '1.0',
    exported_at: new Date().toISOString(),
    characters,
    world_books: worldBooks,
    conversations,
    messages,
    presets
  }

  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Content-Disposition', `attachment; filename="light-tavern-backup-${Date.now()}.json"`)
  res.json(exportData)
})

// 导入数据
router.post('/import', async (req: Request, res: Response) => {
  try {
    const { characters, world_books, conversations, messages, presets } = req.body

    const db = await getDb()

    // 导入角色卡
    if (characters) {
      for (const char of characters) {
        db.run(
          'INSERT OR REPLACE INTO characters (id, name, data, character_book, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [char.id, char.name, char.data, char.character_book, char.avatar, char.created_at, char.updated_at]
        )
      }
    }

    // 导入世界书
    if (world_books) {
      for (const wb of world_books) {
        db.run(
          'INSERT OR REPLACE INTO world_books (id, name, entries, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          [wb.id, wb.name, wb.entries, wb.created_at, wb.updated_at]
        )
      }
    }

    // 导入对话
    if (conversations) {
      for (const conv of conversations) {
        db.run(
          'INSERT OR REPLACE INTO conversations (id, character_id, world_book_ids, local_world_book, preset_id, title, created_at, updated_at, is_group, group_members) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [conv.id, conv.character_id, conv.world_book_ids, conv.local_world_book, conv.preset_id, conv.title, conv.created_at, conv.updated_at, conv.is_group, conv.group_members]
        )
      }
    }

    // 导入消息
    if (messages) {
      for (const msg of messages) {
        db.run(
          'INSERT OR REPLACE INTO messages (id, conversation_id, role, content, character_id, parent_id, branch_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [msg.id, msg.conversation_id, msg.role, msg.content, msg.character_id, msg.parent_id, msg.branch_id, msg.created_at]
        )
      }
    }

    // 导入自定义预设
    if (presets) {
      for (const preset of presets) {
        db.run(
          'INSERT OR REPLACE INTO presets (id, name, is_builtin, config) VALUES (?, ?, 0, ?)',
          [preset.id, preset.name, preset.config]
        )
      }
    }

    saveDb()

    res.json({ message: 'Data imported successfully' })
  } catch (error) {
    console.error('Import error:', error)
    res.status(500).json({ error: 'Failed to import data' })
  }
})

export default router
