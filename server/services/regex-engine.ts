// SillyTavern Regex 脚本引擎
// 兼容酒馆生态的角色卡内嵌 regex_scripts

interface RegexScript {
  id: string
  scriptName: string
  findRegex: string
  replaceString: string
  placement: number[]          // 0=prompt前, 1=回复后, 2=显示
  disabled: boolean
  promptOnly?: boolean
  runOnEdit?: boolean
  minDepth?: number
  maxDepth?: number
  substituteRegex?: number     // 0=禁用, 1=仅查找, 2=仅替换, 3=两者
  trimStrings?: string[]
  depth?: number
}

// 解析 /pattern/flags 格式的正则表达式
function parseRegex(pattern: string): RegExp | null {
  if (!pattern) return null
  // 标准 /pattern/flags 格式
  const match = pattern.match(/^\/(.+?)\/([gimsu]*)$/)
  if (match) {
    try {
      return new RegExp(match[1], match[2] || 'g')
    } catch { return null }
  }
  // 普通字符串（转义正则）
  try {
    return new RegExp(pattern, 'g')
  } catch { return null }
}

// 执行单个脚本的替换
function runScript(text: string, script: RegexScript): string {
  const regex = parseRegex(script.findRegex)
  if (!regex) return text

  let result = text
  result = result.replace(regex, script.replaceString || '')

  // trimStrings: 额外清理字符串
  if (script.trimStrings && Array.isArray(script.trimStrings)) {
    for (const trimStr of script.trimStrings) {
      result = result.split(trimStr).join('')
    }
  }

  return result
}

// 获取角色卡中的所有有效脚本
function getScripts(character: any): RegexScript[] {
  if (!character?.data) return []
  try {
    const charData = typeof character.data === 'string' ? JSON.parse(character.data) : character.data
    const scripts = charData?.extensions?.regex_scripts
    if (!Array.isArray(scripts)) return []
    return scripts.filter((s: RegexScript) => !s.disabled)
  } catch {
    return []
  }
}

// 对 prompt 执行（placement 包含 0，即 pre-prompt）
export function runPrePromptScripts(text: string, character: any): string {
  const scripts = getScripts(character)
  let result = text
  for (const script of scripts) {
    if (script.placement.includes(0) && !script.promptOnly) {
      const before = result.length
      result = runScript(result, script)
      if (result.length !== before) {
        console.log(`[Regex] Pre-prompt: ${script.scriptName}`)
      }
    }
  }
  return result
}

// 对 AI 回复执行（placement 包含 1，即 post-reply）
export function runPostReplyScripts(text: string, character: any): string {
  const scripts = getScripts(character)
  let result = text
  for (const script of scripts) {
    if (script.placement.includes(1)) {
      const before = result.length
      result = runScript(result, script)
      if (result.length !== before) {
        console.log(`[Regex] Post-reply: ${script.scriptName}`)
      }
    }
  }
  return result
}

// 对 prompt 专用脚本（placement 包含 0，且 promptOnly=true）
export function runPromptOnlyScripts(text: string, character: any): string {
  const scripts = getScripts(character)
  let result = text
  for (const script of scripts) {
    if (script.placement.includes(0) && script.promptOnly) {
      const before = result.length
      result = runScript(result, script)
      if (result.length !== before) {
        console.log(`[Regex] Prompt-only: ${script.scriptName}`)
      }
    }
  }
  return result
}
