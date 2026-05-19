// 浏览器端 PNG 解析器 — 从 SillyTavern 角色卡 PNG 提取 chara_card_v2 数据

async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsArrayBuffer(file)
  })
}

// Base64 → UTF-8 字符串（atob 只能处理 Latin-1）
function b64ToUtf8(str: string): string {
  const binary = atob(str)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new TextDecoder('utf-8').decode(bytes)
}

export async function parseCharacterPng(file: File): Promise<any> {
  // 同时读取为 base64 头像
  const avatarPromise = new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => resolve('')
    reader.readAsDataURL(file)
  })

  const buffer = await readFileAsArrayBuffer(file)
  const bytes = new Uint8Array(buffer)

  // 验证 PNG 头
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== signature[i]) throw new Error('Invalid .png file header')
  }

  // 解析所有 PNG 文本 chunks
  let offset = 8
  let mainData: any = null
  let worldBookData: any = null
  const foundChunks: string[] = []

  while (offset < bytes.length) {
    const length = (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])

    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      const dataBytes = bytes.slice(offset + 8, offset + 8 + length)
      const text = new TextDecoder('latin1').decode(dataBytes)
      const nullIdx = text.indexOf('\0')
      if (nullIdx !== -1) {
        const keyword = text.slice(0, nullIdx)
        const value = text.slice(nullIdx + 1)
        foundChunks.push(type + ':' + keyword)
        if (keyword === 'chara') {
          try { mainData = JSON.parse(b64ToUtf8(value)) } catch { mainData = JSON.parse(value) }
          console.log('[PNG Parser] chara chunk size:', value.length, 'keys:', Object.keys(mainData).slice(0,10).join(','))
        } else if (keyword === 'ccv3') {
          try {
            const decoded = b64ToUtf8(value)
            const parsed = JSON.parse(decoded)
            console.log('[PNG Parser] ccv3 chunk size:', value.length, 'keys:', Object.keys(parsed).slice(0,10).join(','), 'has entries:', !!parsed.entries)
            if (parsed.entries) worldBookData = parsed
            else mainData = parsed
          } catch (e) { console.log('[PNG Parser] ccv3 parse error:', e) }
        }
      }
    }

    if (type === 'IEND') break
    offset += 12 + length
  }

  console.log('[PNG Parser] Found chunks:', foundChunks.join(', '))

  if (!mainData) throw new Error('No character data found in PNG')

  // 从数据中提取 character_book（支持多种嵌套结构）
  function extractCharBook(data: any): any {
    if (!data) return null
    if (data.character_book?.entries) return data.character_book
    if (data.data?.character_book?.entries) return data.data.character_book
    if (data.extensions?.world_book?.entries) return data.extensions.world_book
    if (data.data?.extensions?.world_book?.entries) return data.data.extensions.world_book
    // ccv3 chunk 本身就是世界书数据
    if (data.entries) return data
    return null
  }

  const avatar = await avatarPromise
  const charBook = extractCharBook(mainData) || extractCharBook(worldBookData)
  console.log('[PNG Parser] charBook entries:', charBook?.entries ? Object.keys(charBook.entries).length : 0)

  // SillyTavern chara_card_v2 格式
  if (mainData.spec === 'chara_card_v2' && mainData.data) {
    return {
      name: mainData.data.name || '未命名',
      data: mainData.data,
      character_book: charBook,
      avatar
    }
  }
  // 旧格式
  return {
    name: mainData.name || '未命名',
    data: mainData,
    character_book: charBook,
    avatar
  }
}
