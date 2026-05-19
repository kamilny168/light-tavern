import express from 'express'
import cors from 'cors'
import { join } from 'path'
import { mkdirSync } from 'fs'
import { getDb, closeDb } from './db/database.js'
import chatRouter from './routes/chat.js'
import charactersRouter from './routes/characters.js'
import worldbookRouter from './routes/worldbook.js'
import presetsRouter from './routes/presets.js'
import backupRouter from './routes/backup.js'
import settingsRouter from './routes/settings.js'
import modelsRouter from './routes/models.js'
import conversationsRouter from './routes/conversations.js'

const app = express()
const PORT = process.env.PORT || 3001

// 确保数据目录存在
mkdirSync(join(process.cwd(), 'data'), { recursive: true })

// 中间件
app.use(cors())
app.use(express.json({ limit: '50mb' }))

// 初始化数据库
getDb()

// 路由
app.use('/api/chat', chatRouter)
app.use('/api/characters', charactersRouter)
app.use('/api/worldbooks', worldbookRouter)
app.use('/api/presets', presetsRouter)
app.use('/api/backup', backupRouter)
app.use('/api/settings', settingsRouter)
app.use('/api/conversations', conversationsRouter)
app.use('/api/models', modelsRouter)

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// 启动服务器
app.listen(PORT, () => {
  console.log(`Light Tavern server running on http://localhost:${PORT}`)
})

// 防止未处理的 Promise rejection 导致进程崩溃
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason)
})

// 优雅退出
process.on('SIGINT', () => {
  closeDb()
  process.exit(0)
})

process.on('SIGTERM', () => {
  closeDb()
  process.exit(0)
})
