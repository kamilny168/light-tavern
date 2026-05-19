import { Router, Request, Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import multer from 'multer'
import { getDb, saveDb } from '../db/database.js'
import { parseCharacterPng } from '../services/png-parser.js'

const router = Router()
const upload = multer({ storage: multer.memoryStorage() })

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

// 获取所有角色卡
router.get('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM characters ORDER BY created_at DESC')
  res.json(resultToObjects(result))
})

// 获取单个角色卡
router.get('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM characters WHERE id = ?', [req.params.id])
  const character = resultToObject(result)

  if (!character) {
    return res.status(404).json({ error: 'Character not found' })
  }

  res.json(character)
})

// 创建角色卡
router.post('/', async (req: Request, res: Response) => {
  try {
    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()

    const { name, data, character_book, avatar } = req.body

    db.run(
      'INSERT INTO characters (id, name, data, character_book, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, name, JSON.stringify(data), character_book ? JSON.stringify(character_book) : null, avatar || null, now, now]
    )
    saveDb()

    res.json({ id, message: 'Character created' })
  } catch (err) {
    console.error('[Characters] Create error:', err)
    res.status(500).json({ error: 'Failed to create character' })
  }
})

// 更新角色卡
router.put('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const now = new Date().toISOString()
  const { name, data, character_book, avatar } = req.body

  db.run(
    'UPDATE characters SET name = ?, data = ?, character_book = ?, avatar = ?, updated_at = ? WHERE id = ?',
    [name, JSON.stringify(data), character_book ? JSON.stringify(character_book) : null, avatar, now, req.params.id]
  )

  const changes = db.getRowsModified()
  saveDb()

  if (changes === 0) {
    return res.status(404).json({ error: 'Character not found' })
  }

  res.json({ message: 'Character updated' })
})

// 更新角色世界书
router.put('/:id/worldbook', async (req: Request, res: Response) => {
  const db = await getDb()
  const now = new Date().toISOString()
  const { character_book } = req.body

  db.run(
    'UPDATE characters SET character_book = ?, updated_at = ? WHERE id = ?',
    [character_book ? JSON.stringify(character_book) : null, now, req.params.id]
  )

  const changes = db.getRowsModified()
  saveDb()

  if (changes === 0) {
    return res.status(404).json({ error: 'Character not found' })
  }

  res.json({ message: 'Character world book updated' })
})

// 删除角色卡
router.delete('/:id', async (req: Request, res: Response) => {
  const db = await getDb()

  // 不允许删除用户资料卡
  if (req.params.id === 'user_profile') {
    return res.status(400).json({ error: 'Cannot delete user profile' })
  }

  db.run('DELETE FROM characters WHERE id = ? AND is_user = 0', [req.params.id])

  const changes = db.getRowsModified()
  saveDb()

  if (changes === 0) {
    return res.status(404).json({ error: 'Character not found' })
  }

  res.json({ message: 'Character deleted' })
})

// 导入 PNG 角色卡
router.post('/import', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' })
    }

    console.log('[Import] File received:', req.file.originalname, 'size:', req.file.size)
    const characterData = await parseCharacterPng(req.file.buffer)
    console.log('[Import] Parsed character:', characterData.name)

    const db = await getDb()
    const id = uuidv4()
    const now = new Date().toISOString()

    // 保存角色卡
    db.run(
      'INSERT INTO characters (id, name, data, character_book, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, characterData.name, JSON.stringify(characterData.data), characterData.character_book ? JSON.stringify(characterData.character_book) : null, characterData.avatar, now, now]
    )

    saveDb()

    res.json({ id, message: 'Character imported successfully' })
  } catch (error) {
    console.error('Import error:', error)
    res.status(500).json({ error: 'Failed to parse character card' })
  }
})

export default router
