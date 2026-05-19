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

// 获取所有世界书
router.get('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM world_books ORDER BY created_at DESC')
  res.json(resultToObjects(result))
})

// 获取单个世界书
router.get('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM world_books WHERE id = ?', [req.params.id])
  const worldbook = resultToObject(result)

  if (!worldbook) {
    return res.status(404).json({ error: 'World book not found' })
  }

  res.json(worldbook)
})

// 创建世界书
router.post('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()

  const { name, entries = {}, enabled = true } = req.body

  db.run(
    'INSERT INTO world_books (id, name, entries, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, name, JSON.stringify(entries), enabled ? 1 : 0, now, now]
  )
  saveDb()

  res.json({ id, message: 'World book created' })
})

// 更新世界书
router.put('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  const now = new Date().toISOString()
  const { name, entries, enabled } = req.body

  const updates: string[] = ['updated_at = ?']
  const params: any[] = [now]

  if (name !== undefined) { updates.push('name = ?'); params.push(name) }
  if (entries !== undefined) { updates.push('entries = ?'); params.push(JSON.stringify(entries)) }
  if (enabled !== undefined) { updates.push('enabled = ?'); params.push(enabled ? 1 : 0) }

  params.push(req.params.id)
  db.run(`UPDATE world_books SET ${updates.join(', ')} WHERE id = ?`, params)

  const changes = db.getRowsModified()
  saveDb()

  if (changes === 0) {
    return res.status(404).json({ error: 'World book not found' })
  }

  res.json({ message: 'World book updated' })
})

// 删除世界书
router.delete('/:id', async (req: Request, res: Response) => {
  const db = await getDb()
  db.run('DELETE FROM world_books WHERE id = ?', [req.params.id])

  const changes = db.getRowsModified()
  saveDb()

  if (changes === 0) {
    return res.status(404).json({ error: 'World book not found' })
  }

  res.json({ message: 'World book deleted' })
})

export default router
