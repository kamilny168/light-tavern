import extract from 'png-chunks-extract'
import text from 'png-chunk-text'

interface CharacterData {
  name: string
  data: any
  character_book: any | null
  avatar: string | null
}

export async function parseCharacterPng(buffer: Buffer): Promise<CharacterData> {
  return new Promise((resolve, reject) => {
    try {
      const chunks = extract(buffer)

      // 列出所有 chunk 名称（调试用）
      const chunkNames = chunks.map(c => c.name)
      console.log('[PNG Parser] Found chunks:', chunkNames)

      // 调试：列出所有 tEXt 块的关键词
      for (const chunk of chunks) {
        if (chunk.name === 'tEXt') {
          const decoded = text.decode(chunk.data)
          console.log('[PNG Parser] tEXt keyword:', decoded.keyword, 'text length:', decoded.text.length)
        }
      }

      // 查找 chara_card_v2 或 v3 数据
      // SillyTavern 在 tEXt 块中存储，关键词为 "chara" 或 "ccv3"
      // 数据是 Base64 编码的 JSON
      let characterJson: string | null = null

      for (const chunk of chunks) {
        if (chunk.name === 'tEXt') {
          const decoded = text.decode(chunk.data)
          if (decoded.keyword === 'chara' || decoded.keyword === 'ccv3') {
            // Base64 解码
            characterJson = Buffer.from(decoded.text, 'base64').toString('utf-8')
            console.log('[PNG Parser] Found character data, keyword:', decoded.keyword, 'decoded length:', characterJson.length)
            break
          }
        }
      }

      if (!characterJson) {
        throw new Error(`No character data found in PNG. Found chunks: ${chunkNames.join(', ')}`)
      }

      // 解析 JSON
      const characterData = JSON.parse(characterJson)

      // 验证 spec
      const spec = characterData.spec || characterData.data?.spec
      if (spec !== 'chara_card_v2' && spec !== 'chara_card_v3') {
        throw new Error(`Invalid character card spec: ${spec}`)
      }

      // 提取数据（兼容 v2 和 v3 格式）
      const data = characterData.data || characterData

      // 提取嵌入的世界书
      let characterBook = null
      if (data.character_book) {
        characterBook = data.character_book
      }

      // PNG 本身就是角色头像，转为 base64
      const avatar = `data:image/png;base64,${buffer.toString('base64')}`

      resolve({
        name: data.name || 'Unknown',
        data,
        character_book: characterBook,
        avatar
      })
    } catch (error) {
      reject(error)
    }
  })
}
