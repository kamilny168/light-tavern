import { Router, Request, Response } from 'express'
import { getDb, saveDb } from '../db/database.js'

const router = Router()

// 获取所有设置
router.get('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT * FROM settings')

  const settings: Record<string, string> = {}
  if (result.length > 0) {
    result[0].values.forEach(row => {
      settings[row[0] as string] = row[1] as string
    })
  }

  res.json(settings)
})

// 获取单个设置
router.get('/:key', async (req: Request, res: Response) => {
  const db = await getDb()
  const result = db.exec('SELECT value FROM settings WHERE key = ?', [req.params.key])

  if (result.length === 0 || result[0].values.length === 0) {
    return res.status(404).json({ error: 'Setting not found' })
  }

  res.json({ key: req.params.key, value: result[0].values[0][0] })
})

// 更新设置
router.put('/:key', async (req: Request, res: Response) => {
  const db = await getDb()
  const { value } = req.body

  db.run(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
    [req.params.key, value]
  )
  saveDb()

  res.json({ message: 'Setting updated' })
})

// 批量更新设置
router.put('/', async (req: Request, res: Response) => {
  const db = await getDb()
  const settings = req.body

  for (const [key, value] of Object.entries(settings)) {
    db.run(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      [key, value as string]
    )
  }
  saveDb()

  res.json({ message: 'Settings updated' })
})

export default router
