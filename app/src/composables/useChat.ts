import { ref, computed } from 'vue'
import { useApi } from './useApi'

interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  character_id?: string
  parent_id?: string
  branch_id?: string
  images?: string[]
  error?: boolean
  created_at: string
}

export function useChat() {
  const api = useApi()
  const messages = ref<Message[]>([])
  const isStreaming = ref(false)
  const currentConversationId = ref<string | null>(null)

  const lastMessage = computed(() => {
    return messages.value[messages.value.length - 1]
  })

  // 加载对话消息
  async function loadMessages(conversationId: string) {
    try {
      const result = await api.getMessages(conversationId) as Message[]
      messages.value = result
    } catch (err) {
      console.error('Failed to load messages:', err)
    }
  }

  async function sendMessage(content: string, conversationId?: string, options?: { skipUserMessage?: boolean; parentId?: string; branchId?: string; images?: string[]; onChunk?: (text: string) => void; streamId?: string }) {
    if (!content.trim() && !options?.skipUserMessage && (!options?.images || options.images.length === 0)) return
    if (isStreaming.value) return

    const convId = conversationId || currentConversationId.value
    if (!convId) {
      console.error('No conversation ID')
      return
    }

    // 添加用户消息（除非是重新生成）
    if (!options?.skipUserMessage) {
      const userMessage: Message = {
        id: 'u_' + Date.now().toString(),
        role: 'user',
        content: content.trim(),
        images: options?.images,
        created_at: new Date().toISOString()
      }
      messages.value = [...messages.value, userMessage]

      api.createMessage(convId, {
        role: 'user',
        content: content.trim(),
        images: options?.images
      }).catch(err => console.error('Failed to save user message:', err))
    }

    // 创建 AI 消息占位
    const aiMessage: Message = {
      id: options?.streamId || ('a_' + Date.now().toString()),
      role: 'assistant',
      content: '',
      parent_id: options?.parentId,
      branch_id: options?.branchId || 'main',
      created_at: new Date().toISOString()
    }
    messages.value = [...messages.value, aiMessage]

    // 开始流式输出
    isStreaming.value = true
    const sendTime = Date.now()
    let chunkCount = 0
    const msgsToSend = messages.value.slice(0, -1)
    try {
      const stream = api.streamChat(convId, msgsToSend)
      for await (const chunk of stream) {
        chunkCount++
        if (typeof chunk === 'object' && (chunk as any).__replace) {
          aiMessage.content = (chunk as any).content
        } else {
          aiMessage.content += chunk
        }
        // 使用回调更新 UI，避免重建整个 messages 数组
        if (options?.onChunk) {
          options.onChunk(aiMessage.content)
        } else {
          messages.value = [...messages.value]
        }
      }

      api.createMessage(convId, {
        role: 'assistant',
        content: aiMessage.content,
        character_id: undefined,
        parent_id: aiMessage.parent_id,
        branch_id: aiMessage.branch_id
      }).catch(err => console.error('Failed to save AI message:', err))
    } catch (err) {
      console.error('Stream error:', err)
      const errMsg = err instanceof Error ? err.message : '未知错误'
      aiMessage.content = aiMessage.content || `[请求失败: ${errMsg}]`
      aiMessage.error = true
      messages.value = [...messages.value]
      // 弹出错误提示
      if (options?.onChunk) {
        options.onChunk(aiMessage.content)
      }
    } finally {
      isStreaming.value = false
      // 流式结束，最终同步一次
      messages.value = [...messages.value]
    }
  }

  function clearMessages() {
    messages.value = []
  }

  function setConversation(id: string) {
    currentConversationId.value = id
  }

  return {
    messages,
    isStreaming,
    currentConversationId,
    lastMessage,
    loadMessages,
    sendMessage,
    clearMessages,
    setConversation
  }
}
