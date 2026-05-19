<template>
  <div class="chat-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-info">
        <div class="top-bar-avatar" v-if="conversation?.character_avatar">
          <img :src="conversation.character_avatar" :alt="conversation.title">
        </div>
        <div class="top-bar-avatar placeholder" v-else>
          {{ (conversation?.title || '?').charAt(0) }}
        </div>
        <div class="top-bar-text">
          <div class="top-bar-title">{{ conversation?.title || conversation?.character_name || '聊天' }}</div>
          <div class="top-bar-subtitle" v-if="conversation?.character_name && conversation?.title !== conversation?.character_name">
            {{ conversation.character_name }}
          </div>
        </div>
      </div>
      <div class="top-bar-delete" @click="confirmDeleteConversation" title="删除对话">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
      </div>
      <div class="top-bar-more" @click="showMoreOptions" title="更多">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>
        </svg>
      </div>
      <div class="top-bar-wb" @click="goWorldBook" title="世界书">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        </svg>
      </div>
      <div class="top-bar-preset" @click="showPresetSheet = true" title="预设">
        <span class="top-bar-preset-label">{{ currentPresetName || '预设' }}</span>
      </div>
    </div>

    <!-- Delete Confirmation Dialog -->
    <div v-if="showDeleteDialog" class="dialog-overlay" @click="showDeleteDialog = false">
      <div class="dialog" @click.stop>
        <div class="dialog-title">确认删除</div>
        <div class="dialog-desc">确定要删除这个对话吗？所有消息将被清除。</div>
        <div class="dialog-actions">
          <button class="dialog-btn cancel" @click="showDeleteDialog = false">取消</button>
          <button class="dialog-btn confirm" @click="doDeleteConversation">删除</button>
        </div>
      </div>
    </div>

    <!-- 上下文总结 -->
    <div v-if="conversation?.summary" class="summary-banner">
      <div class="summary-header" @click="showSummary = !showSummary">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="summary-chevron" :class="{ expanded: showSummary }">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
        <span>前情提要</span>
        <span class="summary-hint">{{ summarizing ? '更新中...' : '点击展开' }}</span>
      </div>
      <div class="summary-body" :class="{ expanded: showSummary }">
        {{ conversation.summary }}
      </div>
    </div>

    <!-- Messages -->
    <div class="messages" ref="messagesContainer" @click="activeMessageId = null">
      <div v-if="messages.length === 0 && !loading" class="empty-state">
        <div class="empty-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <div class="empty-title">开始对话</div>
        <div class="empty-desc">在下方输入消息开始聊天</div>
      </div>

      <template v-for="(msg, idx) in displayMessages" :key="msg.id">
        <!-- 日期分隔线 -->
        <div v-if="showDateSeparator(idx)" class="date-separator">
          <span>{{ formatDate(msg.created_at) }}</span>
        </div>

        <div class="message" :class="msg.role">
          <!-- AI 消息头像：群聊时显示对应角色头像，非群聊显示主角色头像 -->
          <template v-if="msg.role === 'assistant'">
            <div v-if="getMsgCharacter(msg)" class="message-avatar">
              <img v-if="getMsgCharacter(msg)?.avatar" :src="getMsgCharacter(msg)!.avatar" :alt="getMsgCharacter(msg)!.name">
              <div v-else class="avatar-placeholder">{{ getMsgCharacter(msg)!.name.charAt(0) }}</div>
            </div>
            <div class="message-avatar" v-else-if="conversation?.character_avatar">
              <img :src="conversation.character_avatar" :alt="conversation.title">
            </div>
            <div class="message-avatar placeholder" v-else>
              {{ (conversation?.title || '?').charAt(0) }}
            </div>
          </template>
          <div class="message-body">
            <!-- 群聊角色名标签 -->
            <div v-if="msg.role === 'assistant' && getMsgCharacter(msg)" class="msg-char-name">{{ getMsgCharacter(msg)!.name }}</div>
            <div class="message-content" @click.stop="toggleActions(msg.id)">
              <!-- 附件 -->
              <div v-if="msg.images && msg.images.length > 0" class="msg-attachments">
                <template v-for="(att, ai) in msg.images" :key="ai">
                  <img v-if="att.type === 'image' || att.startsWith || typeof att === 'string'" :src="typeof att === 'string' ? att : att.data" class="msg-image" @click.stop="previewImage = (typeof att === 'string' ? att : att.data)" />
                  <div v-else class="msg-file-card" @click.stop>
                    <div class="msg-file-icon">TXT</div>
                    <div class="msg-file-info">
                      <div class="msg-file-name">{{ att.name }}</div>
                      <div class="msg-file-size">{{ (att.data || '').length }} 字</div>
                    </div>
                  </div>
                </template>
              </div>
              <!-- 思考过程 -->
              <template v-if="msg.role === 'assistant' && extractThinking(streamingMsgId === msg.id ? streamingContent : msg.content)">
                <div class="thinking-toggle" :class="{ expanded: expandedThinking[msg.id] }" @click.stop="toggleThinking(msg.id)">
                  <span class="thinking-toggle-arrow">▶</span>
                  <span>思考过程</span>
                </div>
                <div class="thinking-block" :class="{ expanded: expandedThinking[msg.id] }">
                  {{ extractThinking(streamingMsgId === msg.id ? streamingContent : msg.content) }}
                </div>
              </template>
              <span v-html="formatMessage(streamingMsgId === msg.id ? streamingContent : msg.content)"></span>
              <span v-if="isStreaming && msg.role === 'assistant' && msg.id === displayMessages[displayMessages.length - 1]?.id" class="cursor"></span>
              <div v-if="msg.error" class="msg-error">发送失败 <span class="msg-retry" @click.stop="regenerateLastMessage">重试</span></div>
            </div>
            <!-- 操作栏 -->
            <div class="msg-actions" :class="{ show: activeMessageId === msg.id }">
              <div class="msg-action-btn" title="编辑" @click.stop="showEditSheetForMsg(msg)">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </div>
              <div class="msg-action-btn" title="复制" @click.stop="copyMessage(msg)">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </div>
              <div class="msg-action-btn" title="删除" @click.stop="deleteMessage(msg)">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </div>
              <!-- 分支导航 -->
              <div v-if="msg.role === 'assistant' && getBranchCount(msg) > 1" class="branch-nav">
                <button @click.stop="switchBranch(msg, 'prev')">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <span>{{ getCurrentBranchIndex(msg) }}/{{ getBranchCount(msg) }}</span>
                <button @click.stop="switchBranch(msg, 'next')">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                </button>
              </div>
            </div>
            <!-- 结构化数据折叠面板 -->
            <div v-if="extractMeta(streamingMsgId === msg.id ? streamingContent : msg.content).length > 0" class="meta-panel">
              <div class="meta-toggle" @click="toggleMeta(msg.id)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
                <span>{{ extractMeta(streamingMsgId === msg.id ? streamingContent : msg.content).length }} 条结构化数据</span>
              </div>
              <div v-if="expandedMeta[msg.id]" class="meta-content">
                <div v-for="(block, bi) in extractMeta(streamingMsgId === msg.id ? streamingContent : msg.content)" :key="bi" class="meta-block">
                  <div class="meta-block-header">&lt;{{ block.tag }}&gt;</div>
                  <pre class="meta-block-body">{{ block.content }}</pre>
                </div>
              </div>
            </div>
            <div class="message-time" v-if="msg.content">{{ formatTime(msg.created_at) }}</div>
          </div>
        </div>
      </template>
    </div>

    <!-- 推荐回复 -->
    <div v-if="suggestions.length > 0 || loadingSuggestions" class="suggestions-bar">
      <div v-if="loadingSuggestions" class="suggestions-loading">生成中...</div>
      <div v-for="(s, i) in suggestions" :key="i" class="suggestion-chip" @click="applySuggestion(s)">
        {{ s }}
      </div>
    </div>

    <!-- Input Card -->
    <div class="input-card">
      <!-- 附件预览 -->
      <div v-if="attachments.length > 0" class="attachment-preview">
        <div v-for="(att, i) in attachments" :key="i" class="attachment-item">
          <img v-if="att.type === 'image'" :src="att.data" class="attachment-thumb" />
          <span v-else class="attachment-txt-icon">{{ att.name.endsWith('.txt') ? 'TXT' : 'FILE' }}</span>
          <span class="attachment-name">{{ att.name }}</span>
          <div class="attachment-remove" @click="removeAttachment(i)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </div>
        </div>
      </div>
      <div class="input-card-top">
        <textarea
          ref="textareaRef"
          v-model="inputText"
          class="input-box"
          placeholder="输入消息..."
          rows="1"
          @keydown.enter.exact.prevent="handleSend"
          @input="autoResize"
          :disabled="isStreaming"
        ></textarea>
        <button class="send-btn" @click="handleSend" :disabled="isStreaming || !inputText.trim()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>
      <div class="input-card-bottom">
        <div class="bottom-action-btn" title="附件" @click="triggerFileInput">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
        </div>
        <div class="bottom-action-btn" title="重新生成" @click="regenerateLastMessage">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
        </div>
        <div class="bottom-action-btn" title="总结上下文" @click="handleSummarize">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
        </div>
        <div class="bottom-action-btn" title="推荐回复" @click="fetchSuggestions">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
      </div>
    </div>

    <!-- Edit Bottom Sheet -->
    <div v-if="showEditSheet" class="bottom-sheet-overlay show" @click="hideEditSheet">
      <div class="edit-sheet" @click.stop>
        <div class="edit-sheet-title">重新编辑内容</div>
        <textarea v-model="editText"></textarea>
        <button class="edit-sheet-btn secondary" @click="saveEditedMessage">保存</button>
        <button class="edit-sheet-btn primary" @click="saveAndResend">保存并发送</button>
      </div>
    </div>

    <!-- Preset Picker Bottom Sheet -->
    <div v-if="showPresetSheet" class="bottom-sheet-overlay show" @click="showPresetSheet = false">
      <div class="more-sheet" @click.stop>
        <div class="more-sheet-title">选择预设</div>
        <div
          class="more-sheet-item"
          :class="{ active: !conversation?.preset_id }"
          @click="selectPreset(null)"
        >无预设</div>
        <div
          v-for="p in presets"
          :key="p.id"
          class="more-sheet-item"
          :class="{ active: conversation?.preset_id === p.id }"
          @click="selectPreset(p.id)"
        >{{ p.name }}</div>
      </div>
    </div>

    <!-- More Bottom Sheet -->
    <div v-if="showMoreSheet" class="bottom-sheet-overlay show" @click="hideMoreOptions">
      <div class="more-sheet" @click.stop>
        <div class="more-sheet-item" @click="exportChat">导出聊天</div>
        <div class="more-sheet-item" @click="newChat">新聊天</div>
        <div class="more-sheet-item danger" @click="deleteChat">删除聊天</div>
      </div>
    </div>

    <!-- Hidden file input for attachments -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*,.txt"
      style="display: none"
      @change="onFileSelected"
    />

    <!-- Image preview overlay -->
    <div v-if="previewImage" class="image-overlay" @click="previewImage = null">
      <img :src="previewImage" class="image-overlay-img" @click.stop />
    </div>

    <!-- Toast 通知 -->
    <div v-if="toastVisible" class="toast">{{ toastMessage }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useChat } from '../composables/useChat'
import { useApi } from '../composables/useApi'

const router = useRouter()
const api = useApi()
const { messages, isStreaming, sendMessage, setConversation, loadMessages } = useChat()

const inputText = ref('')
const messagesContainer = ref<HTMLElement | null>(null)
const conversation = ref<any>(null)
const loading = ref(true)
const showDeleteDialog = ref(false)
const expandedMeta = ref<Record<string, boolean>>({})
const activeMessageId = ref<string | null>(null)
const expandedThinking = ref<Record<string, boolean>>({})
const activeBranch = ref<Record<string, number>>({}) // parentId → 当前显示的分支索引
const streamingMsgId = ref<string | null>(null) // 当前正在流式输出的消息 ID
const streamingContent = ref('') // 流式输出的实时内容
const showEditSheet = ref(false)
const editingMessage = ref<any>(null)
const editText = ref('')
const showMoreSheet = ref(false)
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const suggestions = ref<string[]>([])
const loadingSuggestions = ref(false)
const summarizing = ref(false)
const showSummary = ref(false)
const toastVisible = ref(false)
const toastMessage = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)
const attachments = ref<{ name: string; data: string; type: 'image' | 'txt' }[]>([])
const previewImage = ref<string | null>(null)
const groupMembers = ref<any[]>([]) // 群聊成员角色卡
const showPresetSheet = ref(false)
const presets = ref<any[]>([])
const currentPresetName = ref('')

function autoResize() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 120) + 'px'
}

// 过滤消息：只显示当前分支的 AI 消息
const displayMessages = computed(() => {
  // 先按 parent_id 分组 AI 消息
  const aiBranchGroups: Record<string, any[]> = {}
  const nonAiMessages: { msg: any; originalIdx: number }[] = []

  messages.value.forEach((msg, idx) => {
    if (msg.role === 'assistant') {
      const parentId = msg.parent_id || msg.id
      if (!aiBranchGroups[parentId]) aiBranchGroups[parentId] = []
      aiBranchGroups[parentId].push(msg)
    } else {
      nonAiMessages.push({ msg, originalIdx: idx })
    }
  })

  // 构建结果：按原始顺序插入非 AI 消息和每个分支组的当前分支
  const result: any[] = []
  let aiGroupIdx = 0
  const groupKeys = Object.keys(aiBranchGroups)

  // 按原始消息顺序交织插入
  for (const msg of messages.value) {
    if (msg.role !== 'assistant') {
      result.push(msg)
    } else {
      const parentId = msg.parent_id || msg.id
      const siblings = aiBranchGroups[parentId]
      if (!siblings) continue
      // 只处理一次这个分支组
      if (siblings[0]?.id !== msg.id) continue
      const activeIdx = activeBranch.value[parentId] ?? 0
      result.push(siblings[Math.min(activeIdx, siblings.length - 1)])
    }
  }

  return result
})

// 获取对话 ID 并加载数据
const route = router.currentRoute.value
const conversationId = route.params.id as string

async function loadConversation(id: string) {
  setConversation(id)
  loading.value = true
  try {
    conversation.value = await api.getConversation(id)
    if (conversation.value.is_group === 1 || conversation.value.is_group === '1') {
      const memberIds: string[] = typeof conversation.value.group_members === 'string'
        ? JSON.parse(conversation.value.group_members)
        : (conversation.value.group_members || [])
      if (memberIds.length > 0) {
        const allChars = await api.getCharacters() as any[]
        groupMembers.value = allChars.filter((c: any) => memberIds.includes(c.id))
      }
    }
    await loadPresets()
    if (conversation.value?.preset_id) {
      currentPresetName.value = presets.value.find(p => p.id === conversation.value.preset_id)?.name || '预设'
    }
    await loadMessages(id)
    splitGroupMessages()
  } catch (err) {
    console.error('Failed to load conversation:', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (conversationId) loadConversation(conversationId)
  else loading.value = false
})

// 监听路由参数变化（如同路由不同 ID 的跳转）
watch(() => router.currentRoute.value.params.id, (newId) => {
  if (newId && newId !== currentConversationId.value) {
    loadConversation(newId as string)
  }
})

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/')
}

function goWorldBook() {
  if (conversationId) {
    router.push(`/worldbook/chat/${conversationId}`)
  }
}

function confirmDeleteConversation() {
  showDeleteDialog.value = true
}

async function doDeleteConversation() {
  if (!conversationId) return
  try {
    await api.deleteConversation(conversationId)
    router.push('/')
  } catch (err) {
    console.error('Failed to delete conversation:', err)
  }
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr)
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

function formatMessage(content: string): string {
  let text = content
  // 移除 <think> 标签（由思考块单独处理）
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '')
  // 移除结构化元数据标签（UpdateVariable, SceneInfo, Analysis, JSONPatch）
  for (const tag of META_TAGS) {
    const re = new RegExp(`<${tag}>[\\s\\S]*?</${tag}>`, 'gi')
    text = text.replace(re, '')
  }
  // 移除启发式检测到的英文思考文本（英文行在中文行之前的部分）
  const lines = text.split('\n')
  let firstChineseIdx = -1
  for (let i = 0; i < lines.length; i++) {
    if (/[一-鿿]/.test(lines[i])) { firstChineseIdx = i; break }
  }
  if (firstChineseIdx > 0) {
    const beforeChinese = lines.slice(0, firstChineseIdx).join('\n').trim()
    const hasEnglishBefore = /[a-zA-Z]{3,}/.test(beforeChinese)
    if (hasEnglishBefore && beforeChinese.length > 20) {
      text = lines.slice(firstChineseIdx).join('\n').trim()
    }
  }
  // 提取叙事标签内容（Perspective_of_God, content, contacts, events 等）
  // 只保留标签内的文字，移除标签本身
  const narrativeTags = ['Perspective_of_God', 'content', 'contacts', 'events']
  for (const tag of narrativeTags) {
    const re = new RegExp(`<${tag}>[\\s\\S]*?</${tag}>`, 'gi')
    text = text.replace(re, (m) => {
      const inner = m.replace(new RegExp(`^<${tag}>|</${tag}>$`, 'gi'), '')
      return inner.trim()
    })
  }
  // 清理剩余未识别的 XML 标签对
  text = text.replace(/<\/?[a-zA-Z][a-zA-Z_0-9]*>/g, '')
  // Markdown 格式化
  text = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
  // 清理多余空行
  text = text.replace(/(<br>){3,}/g, '<br><br>')
  return text.trim()
}

// 已知的结构化标签
const META_TAGS = ['SceneInfo', 'UpdateVariable', 'Analysis', 'JSONPatch']

interface MetaBlock {
  tag: string
  content: string
}

function extractMeta(content: string): MetaBlock[] {
  const blocks: MetaBlock[] = []
  for (const tag of META_TAGS) {
    const regex = new RegExp(`<${tag}>[\\s\\S]*?</${tag}>`, 'gi')
    let match
    while ((match = regex.exec(content)) !== null) {
      blocks.push({ tag, content: match[0] })
    }
  }
  // 也提取任意未识别的 <XxxYyy>...</XxxYyy> 结构化标签
  const genericRegex = /<(?!SceneInfo|UpdateVariable|Analysis|JSONPatch)([A-Z]\w{2,})>([\s\S]*?)<\/\1>/g
  let gMatch
  while ((gMatch = genericRegex.exec(content)) !== null) {
    blocks.push({ tag: gMatch[1], content: gMatch[0] })
  }
  return blocks
}

function toggleMeta(msgId: string) {
  expandedMeta.value = {
    ...expandedMeta.value,
    [msgId]: !expandedMeta.value[msgId]
  }
}

// 消息操作栏
function toggleActions(msgId: string) {
  activeMessageId.value = activeMessageId.value === msgId ? null : msgId
}

function copyMessage(msg: any) {
  navigator.clipboard.writeText(msg.content)
  activeMessageId.value = null
}

async function deleteMessage(msg: any) {
  if (!conversationId) return
  try {
    await api.deleteMessage(conversationId, msg.id)
    messages.value = messages.value.filter(m => m.id !== msg.id)
    activeMessageId.value = null
  } catch (err) {
    console.error('Failed to delete message:', err)
  }
}

// 日期分隔线
function showDateSeparator(idx: number): boolean {
  if (idx === 0) return true
  const prevDate = new Date(messages.value[idx - 1].created_at).toDateString()
  const curDate = new Date(messages.value[idx].created_at).toDateString()
  return prevDate !== curDate
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

// 思考过程
function extractThinking(content: string): string | null {
  // <think> 标签
  const thinkMatch = content.match(/<think>([\s\S]*?)<\/think>/i)
  if (thinkMatch) return thinkMatch[1].trim()
  // <Analysis> 标签（部分模型用这个做推理）
  const analysisMatch = content.match(/<Analysis>([\s\S]*?)<\/Analysis>/i)
  if (analysisMatch) return analysisMatch[1].trim()
  // 启发式检测：如果内容开头有大段英文，后面跟着中文，将英文部分作为思考
  // （适用于不使用 thinking 标签的模型，如某些角色扮演模型）
  const lines = content.split('\n')
  let lastEnglishLine = -1
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    // 检测是否为英文行（包含英文字母且不含中文字符）
    const hasEnglish = /[a-zA-Z]{3,}/.test(line)
    const hasChinese = /[一-鿿]/.test(line)
    if (hasEnglish && !hasChinese) {
      lastEnglishLine = i
    } else if (hasChinese) {
      // 遇到中文行，如果之前有英文行，提取为思考
      if (lastEnglishLine >= 0) {
        const thinkingLines = lines.slice(0, i).filter(l => l.trim())
        const thinking = thinkingLines.join('\n').trim()
        // 确保思考内容有一定长度（至少 20 字符），避免误提取短英文
        if (thinking.length > 20) return thinking
      }
      break
    }
  }
  return null
}

function toggleThinking(msgId: string) {
  expandedThinking.value = {
    ...expandedThinking.value,
    [msgId]: !expandedThinking.value[msgId]
  }
}

// 获取群聊中某条消息的角色头像和名字
function getMsgCharacter(msg: any): { name: string; avatar: string | null } | null {
  if (!msg.character_id) return null
  const member = groupMembers.value.find((c: any) => c.id === msg.character_id)
  if (!member) return null
  try {
    const data = typeof member.data === 'string' ? JSON.parse(member.data) : (member.data || {})
    return { name: data.name || member.name, avatar: member.avatar || null }
  } catch { return { name: member.name, avatar: member.avatar } }
}

// 分支系统
function getBranchCount(msg: any): number {
  if (msg.role !== 'assistant') return 0
  const parentId = msg.parent_id || msg.id
  return messages.value.filter(m =>
    m.role === 'assistant' && (m.parent_id === parentId || m.id === parentId)
  ).length
}

function getCurrentBranchIndex(msg: any): number {
  const parentId = msg.parent_id || msg.id
  return (activeBranch.value[parentId] ?? 0) + 1
}

function switchBranch(msg: any, direction: 'prev' | 'next') {
  const parentId = msg.parent_id || msg.id
  const branches = messages.value.filter(m =>
    m.role === 'assistant' && (m.parent_id === parentId || m.id === parentId)
  )
  const currentIdx = activeBranch.value[parentId] ?? 0
  let newIdx = direction === 'next' ? currentIdx + 1 : currentIdx - 1
  if (newIdx < 0) newIdx = branches.length - 1
  if (newIdx >= branches.length) newIdx = 0

  activeBranch.value = { ...activeBranch.value, [parentId]: newIdx }
}

// 编辑消息面板
function showEditSheetForMsg(msg: any) {
  editingMessage.value = msg
  editText.value = msg.content
  showEditSheet.value = true
  activeMessageId.value = null
}

function hideEditSheet() {
  showEditSheet.value = false
  editingMessage.value = null
}

async function saveEditedMessage() {
  if (!editingMessage.value || !conversationId) return
  try {
    await api.updateMessage(conversationId, editingMessage.value.id, { content: editText.value })
    const msg = messages.value.find(m => m.id === editingMessage.value.id)
    if (msg) {
      msg.content = editText.value
      messages.value = [...messages.value]
    }
    hideEditSheet()
  } catch (err) {
    console.error('Failed to update message:', err)
  }
}

async function saveAndResend() {
  if (!editingMessage.value || !conversationId) return
  const msgId = editingMessage.value.id
  try {
    await api.updateMessage(conversationId, msgId, { content: editText.value })
    const msg = messages.value.find(m => m.id === msgId)
    if (msg) {
      msg.content = editText.value
      messages.value = [...messages.value]
    }
    hideEditSheet()
    // 删除该消息之后的所有消息，然后重新发送
    const msgIdx = messages.value.findIndex(m => m.id === msgId)
    if (msgIdx !== -1) {
      messages.value = messages.value.slice(0, msgIdx + 1)
      await sendMessage(editText.value)
    }
  } catch (err) {
    console.error('Failed to update and resend:', err)
  }
}

// 重新生成
async function regenerateLastMessage() {
  if (!conversationId || messages.value.length < 2) return
  if (isStreaming.value) return
  console.log('[Regenerate] Starting, messages:', messages.value.length)

  suggestions.value = []

  // 找到最后一条 AI 消息
  const lastAiIdx = messages.value.findLastIndex(m => m.role === 'assistant')
  if (lastAiIdx === -1) return
  const lastAiMsg = messages.value[lastAiIdx]

  // 计算分支信息
  const parentId = lastAiMsg.parent_id || lastAiMsg.id
  const existingBranches = messages.value.filter(m =>
    m.role === 'assistant' && (m.parent_id === parentId || m.id === parentId)
  )
  const newBranchId = `branch_${existingBranches.length + 1}`

  // 找到最后一条用户消息
  const lastUserMsg = messages.value.findLastIndex(m => m.role === 'user')
  if (lastUserMsg === -1) return
  const userMsg = messages.value[lastUserMsg]

  // 保留旧消息（不删除），创建新的分支消息
  const newBranchIdx = existingBranches.length
  // 立即切换到新分支，让 displayMessages 显示新消息
  activeBranch.value = { ...activeBranch.value, [parentId]: newBranchIdx }

  const regenMsgId = 'a_' + Date.now().toString()
  streamingMsgId.value = regenMsgId
  streamingContent.value = ''

  await sendMessage(userMsg.content, undefined, {
    skipUserMessage: true,
    parentId,
    branchId: newBranchId,
    streamId: regenMsgId,
    onChunk: (content) => { streamingContent.value = content }
  })
  streamingMsgId.value = null
  fetchSuggestions()
}

// 更多选项
// 推荐回复
async function fetchSuggestions() {
  if (!conversationId || loadingSuggestions.value) return
  loadingSuggestions.value = true
  suggestions.value = []
  try {
    const result = await api.getSuggestions(conversationId)
    suggestions.value = result
  } catch (err) {
    console.error('Failed to fetch suggestions:', err)
  } finally {
    loadingSuggestions.value = false
  }
}

function applySuggestion(text: string) {
  inputText.value = text
  suggestions.value = []
  nextTick(() => {
    textareaRef.value?.focus()
    autoResize()
  })
}

function showToast(msg: string) {
  toastMessage.value = msg
  toastVisible.value = true
  setTimeout(() => { toastVisible.value = false }, 2500)
}

async function loadPresets() {
  try {
    const result = await api.getPresets() as any[]
    presets.value = result
  } catch { /* ignore */ }
}

async function selectPreset(presetId: string | null) {
  if (!conversationId) return
  showPresetSheet.value = false
  try {
    await api.updateConversation(conversationId, { preset_id: presetId || undefined })
    if (conversation.value) {
      conversation.value.preset_id = presetId
    }
    currentPresetName.value = presetId
      ? (presets.value.find(p => p.id === presetId)?.name || '预设')
      : ''
    if (presetId) localStorage.setItem('lastPresetId', presetId)
    showToast(presetId ? '预设已切换' : '已取消预设')
  } catch (err) {
    console.error('Failed to update preset:', err)
  }
}

// 附件上传
function triggerFileInput() {
  fileInputRef.value?.click()
}

function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.files?.length) return
  const file = input.files[0]
  const isImage = file.type.startsWith('image/')
  const reader = new FileReader()
  reader.onload = () => {
    attachments.value = [...attachments.value, {
      name: file.name,
      data: reader.result as string,
      type: isImage ? 'image' : 'file'
    }]
  }
  if (isImage) {
    reader.readAsDataURL(file)
  } else {
    reader.readAsText(file)
  }
  input.value = ''
}

function removeAttachment(index: number) {
  attachments.value = attachments.value.filter((_, i) => i !== index)
}

async function handleSummarize() {
  if (!conversationId || summarizing.value) return
  summarizing.value = true
  try {
    const summary = await api.summarizeContext(conversationId)
    if (conversation.value) {
      conversation.value.summary = summary
    }
    showToast('上下文已总结')
  } catch (err) {
    console.error('Failed to summarize:', err)
    showToast('总结失败，请重试')
  } finally {
    summarizing.value = false
  }
}

function showMoreOptions() {
  showMoreSheet.value = true
}

function hideMoreOptions() {
  showMoreSheet.value = false
}

function exportChat() {
  hideMoreOptions()
  if (!conversationId || !conversation.value) return
  const data = {
    conversation: conversation.value,
    messages: messages.value,
    exportedAt: new Date().toISOString()
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${conversation.value.title || 'chat'}_${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
  showToast('聊天记录已导出')
}

async function newChat() {
  hideMoreOptions()
  if (!conversation.value?.character_id) {
    router.push('/')
    return
  }
  try {
    const lastPresetId = localStorage.getItem('lastPresetId') || undefined
    const characterName = conversation.value.character_name || conversation.value.title || '新对话'
    const result = await api.createConversation({
      character_id: conversation.value.character_id,
      title: characterName,
      preset_id: lastPresetId
    }) as any
    // 先跳到首页再跳新对话，强制组件重新挂载
    await router.push('/')
    await router.push(`/chat/${result.id}`)
  } catch (err) {
    console.error('Failed to create new chat:', err)
    router.push('/')
  }
}

function deleteChat() {
  hideMoreOptions()
  showDeleteDialog.value = true
}

async function handleSend() {
  const hasText = inputText.value.trim()
  const hasAttachments = attachments.value.length > 0
  if ((!hasText && !hasAttachments) || isStreaming.value) return

  suggestions.value = []
  const text = inputText.value
  inputText.value = ''

  // Build attachment objects (image + file)
  const attachObjects = attachments.value.map(a => ({
    type: a.type,
    name: a.name,
    data: a.data
  }))
  attachments.value = []

  // Reset textarea height
  if (textareaRef.value) {
    textareaRef.value.style.height = 'auto'
  }

  // 获取新消息 ID 用于流式显示
  const newMsgId = 'a_' + Date.now().toString()
  streamingMsgId.value = newMsgId
  streamingContent.value = ''

  await sendMessage(text, undefined, {
    images: attachObjects.length > 0 ? attachObjects as any : undefined,
    streamId: newMsgId,
    onChunk: (content) => { streamingContent.value = content }
  })
  streamingMsgId.value = null
  // 群聊：拆分回复为独立气泡
  splitGroupMessages()
  // 保存拆分后的消息
  saveSplitMessages()
  fetchSuggestions()
}

function findMemberByName(name: string): any {
  return groupMembers.value.find((c: any) => {
    try {
      const d = typeof c.data === 'string' ? JSON.parse(c.data) : (c.data || {})
      return (d.name || c.name) === name
    } catch { return false }
  })
}

// 群聊回复拆分：将 [角色名]: 格式的单条回复拆成多个消息气泡
function splitGroupMessages() {
  const isGroup = conversation.value?.is_group === 1 || conversation.value?.is_group === '1'
  if (!isGroup || groupMembers.value.length === 0) return
  const toSplit: { idx: number; msg: any }[] = []
  messages.value.forEach((msg, idx) => {
    if (msg.role === 'assistant' && /\[([^\]]+)\][：:]/.test(msg.content)) {
      toSplit.push({ idx, msg })
    }
  })
  if (toSplit.length === 0) return

  const newMessages = [...messages.value]
  let offset = 0
  for (const { idx, msg } of toSplit) {
    const content = msg.content
    const pattern = /\[([^\]]+)\][：:]\s*/g
    const parts: { name: string; index: number }[] = []
    let match
    while ((match = pattern.exec(content)) !== null) {
      parts.push({ name: match[1].trim(), index: match.index })
    }
    if (parts.length === 0) continue

    const splitMsgs: any[] = []
    // 处理第一个 [角色名]: 之前的文本（如内心独白），附加到第一个角色
    let firstStart = parts[0].index
    if (firstStart > 0 && parts.length >= 1) {
      const prefixText = content.slice(0, firstStart).trim()
      if (prefixText) {
        // 尝试匹配角色
        const member = findMemberByName(parts[0].name)
        // 把前缀文本加到第一个角色内容中
        parts[0] = { ...parts[0], index: 0, prefixText }
      }
    }
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i] as any
      const start = firstStart > 0 && i === 0 ? 0 : p.index
      const end = i + 1 < parts.length ? parts[i + 1].index : content.length
      let partContent = content.slice(start, end)
      if (start === 0 && p.prefixText) {
        // 已经包含了前缀，只移除 [角色名]: 标记
        partContent = partContent.replace(/\[[^\]]+\][：:]\s*/, '\n').trim()
      } else {
        partContent = partContent.replace(/^\[[^\]]+\][：:]\s*/, '').trim()
      }
      if (!partContent) continue
      const member = findMemberByName(p.name)
      splitMsgs.push({
        ...msg,
        id: msg.id + '_' + i,
        content: partContent,
        character_id: member?.id
      })
    }
    if (splitMsgs.length > 0) {
      const actualIdx = idx + offset
      newMessages.splice(actualIdx, 1, ...splitMsgs)
      offset += splitMsgs.length - 1
    }
  }
  messages.value = newMessages
}

// 保存拆分后的群聊消息到数据库
async function saveSplitMessages() {
  if (!conversationId) return
  const groupMsgs = messages.value.filter(m => m.role === 'assistant' && m.character_id && m.id.includes('_'))
  if (groupMsgs.length === 0) return
  // 批量保存
  const toSave = groupMsgs.map(m => ({
    id: m.id,
    role: m.role,
    content: m.content,
    character_id: m.character_id,
    parent_id: m.parent_id,
    branch_id: m.branch_id || 'main',
    created_at: m.created_at
  }))
  try {
    await api.batchCreateMessages(conversationId, toSave)
  } catch (err) {
    console.error('Failed to save split messages:', err)
  }
}

// 自动滚动到底部
watch(
  () => messages.value.length,
  async () => {
    await nextTick()
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  }
)

// 流式输出时也自动滚动
watch(
  () => messages.value[messages.value.length - 1]?.content,
  async () => {
    await nextTick()
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  }
)
</script>

<style scoped>
.chat-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

.top-bar {
  height: 56px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  flex-shrink: 0;
  background: var(--bg-white);
  border-bottom: 1px solid var(--border);
}

.top-bar-back {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 10px;
}

.top-bar-back:active {
  background: var(--border);
}

.top-bar-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.top-bar-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
}

.top-bar-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.top-bar-avatar.placeholder {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 16px;
  font-weight: 500;
}

.top-bar-text {
  min-width: 0;
}

.top-bar-title {
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-bar-subtitle {
  font-size: 12px;
  color: var(--text-muted);
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  scroll-behavior: smooth;
  -webkit-overflow-scrolling: touch;
}

.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.empty-icon {
  margin-bottom: 16px;
}

.empty-title {
  font-size: 18px;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-primary);
}

.empty-desc {
  font-size: 14px;
  color: var(--text-muted);
}

.message {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
  max-width: 85%;
  animation: msg-in var(--duration) var(--ease-out) both;
}

@keyframes msg-in {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

.message.user {
  margin-left: auto;
  flex-direction: row-reverse;
}

.message.assistant {
  margin-right: auto;
}

.message-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  margin-top: 4px;
}

.message-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.message-avatar.placeholder {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 14px;
  font-weight: 500;
}

.message-body {
  min-width: 0;
}

.message-content {
  padding: 10px 14px;
  border-radius: 18px;
  font-size: 15px;
  line-height: 1.5;
  word-wrap: break-word;
}

.message.user .message-content {
  background: linear-gradient(135deg, #208eff 0%, #1a7de6 100%);
  color: white;
  border-bottom-right-radius: 4px;
}

.message.assistant .message-content {
  background: var(--bg-white);
  color: var(--text-primary);
  border-bottom-left-radius: 4px;
  border: 1px solid var(--border);
}

.msg-char-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--blue);
  margin-bottom: 2px;
  padding: 0 2px;
}

.msg-error {
  font-size: 12px;
  color: var(--red);
  margin-top: 6px;
}

.msg-retry {
  color: var(--blue);
  cursor: pointer;
  text-decoration: underline;
  margin-left: 4px;
}



.message-time {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 4px;
  padding: 0 4px;
}

.message.user .message-time {
  text-align: right;
}

.message.assistant .message-time {
  text-align: left;
}

.meta-panel {
  margin-top: 4px;
}

.meta-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  background: rgba(0,0,0,0.04);
  border-radius: 8px;
  font-size: 11px;
  color: var(--text-muted);
  cursor: pointer;
  user-select: none;
}

.meta-toggle:active {
  background: rgba(0,0,0,0.08);
}

.meta-toggle svg {
  transition: transform 0.2s;
}

.meta-content {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.meta-block {
  background: rgba(0,0,0,0.03);
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(0,0,0,0.06);
}

.meta-block-header {
  font-size: 11px;
  font-weight: 600;
  color: var(--blue);
  padding: 4px 10px;
  background: rgba(0,0,0,0.02);
  font-family: monospace;
}

.meta-block-body {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
  font-family: monospace;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 200px;
  overflow-y: auto;
}

.streaming {
  display: inline-flex;
  align-items: center;
}

.cursor {
  display: inline-block;
  width: 2px;
  height: 1em;
  background: var(--text-primary);
  animation: blink 1s infinite;
  vertical-align: text-bottom;
  margin-left: 2px;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.send-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.15s;
  padding: 0;
}

.send-btn:active {
  transform: scale(0.92);
}

.send-btn svg {
  color: var(--blue);
}

.send-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  transform: none;
}

.top-bar-delete {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  color: var(--text-muted);
}

.top-bar-delete:active {
  background: rgba(229, 57, 53, 0.1);
  color: var(--red);
}

.top-bar-wb {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  color: var(--text-muted);
}

.top-bar-wb:active {
  background: rgba(32, 142, 255, 0.1);
  color: var(--blue);
}

.top-bar-more {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  color: var(--text-muted);
}

.top-bar-more:active {
  background: rgba(0,0,0,0.06);
  color: var(--text-secondary);
}

.top-bar-preset {
  height: 28px;
  display: flex;
  align-items: center;
  padding: 0 10px;
  cursor: pointer;
  border-radius: 8px;
  background: rgba(32, 142, 255, 0.08);
}

.top-bar-preset:active {
  background: rgba(32, 142, 255, 0.15);
}

.top-bar-preset-label {
  font-size: 12px;
  color: var(--blue);
  font-weight: 500;
  white-space: nowrap;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 日期分隔线 */
.date-separator {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 0;
}

.date-separator span {
  font-size: 12px;
  color: var(--text-muted);
  background: rgba(0,0,0,0.06);
  padding: 4px 12px;
  border-radius: 10px;
}

/* 消息操作栏 */
.msg-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0 0;
  max-height: 0;
  overflow: hidden;
  opacity: 0;
  transition: max-height 0.25s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease;
}

.msg-actions.show {
  max-height: 40px;
  opacity: 1;
}

.msg-action-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 6px;
  color: var(--text-muted);
  transition: all 0.15s;
}

.msg-action-btn:active {
  background: rgba(0,0,0,0.06);
  color: var(--text-secondary);
}

.msg-action-btn svg {
  width: 18px;
  height: 18px;
}

/* 分支导航 */
.branch-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  font-size: 13px;
  color: var(--text-muted);
}

.branch-nav button {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  border-radius: 6px;
  font-size: 14px;
  padding: 0;
}

.branch-nav button:active {
  background: rgba(0,0,0,0.06);
}

/* 思考过程 */
.thinking-toggle {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
  cursor: pointer;
  user-select: none;
  margin-bottom: 2px;
}

.thinking-toggle:active {
  opacity: 0.6;
}

.thinking-toggle-arrow {
  font-size: 10px;
  transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);
  display: inline-block;
}

.thinking-toggle.expanded .thinking-toggle-arrow {
  transform: rotate(90deg);
}

.thinking-block {
  max-height: 0;
  overflow: hidden;
  padding: 0 12px;
  background: rgba(0,0,0,0.04);
  border-left: 3px solid #e65100;
  border-radius: 0 8px 8px 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
  transition: max-height 0.3s cubic-bezier(0.32, 0.72, 0, 1), padding 0.3s ease, margin 0.3s ease;
  margin-top: 0;
}

.thinking-block.expanded {
  max-height: 600px;
  overflow-y: auto;
  padding: 10px 12px;
  margin-top: 6px;
}

/* 输入卡片 */
.input-card {
  flex-shrink: 0;
  margin: 0 16px 8px;
  background: var(--bg-white);
  border-radius: 20px;
  box-shadow: var(--shadow-lg);
  padding: 14px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border: 1px solid var(--border);
  transition: box-shadow var(--duration) var(--ease-out);
}

.input-card-top {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.input-box {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 15px;
  font-family: var(--font);
  color: var(--text-primary);
  outline: none;
  resize: none;
  min-height: 40px;
  max-height: 120px;
  padding: 0;
  line-height: 1.4;
}

.input-box::placeholder {
  color: var(--text-muted);
}

.input-card-bottom {
  display: flex;
  align-items: center;
  gap: 16px;
}

.bottom-action-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  color: var(--text-muted);
  transition: all 0.15s;
}

.bottom-action-btn:active {
  opacity: 0.6;
}

.bottom-action-btn svg {
  width: 22px;
  height: 22px;
}

/* 上下文总结 */
.summary-banner {
  flex-shrink: 0;
  margin: 8px 16px 0;
  background: rgba(245, 158, 11, 0.06);
  border: 1px solid rgba(245, 158, 11, 0.2);
  border-radius: 12px;
  overflow: hidden;
}

.summary-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  cursor: pointer;
  font-size: 13px;
  color: #b45309;
  user-select: none;
}

.summary-header:active {
  background: rgba(245, 158, 11, 0.06);
}

.summary-chevron {
  transition: transform 0.25s ease;
  flex-shrink: 0;
  color: #b45309;
}

.summary-chevron.expanded {
  transform: rotate(180deg);
}

.summary-hint {
  margin-left: auto;
  font-size: 11px;
  opacity: 0.6;
}

.summary-body {
  max-height: 0;
  overflow: hidden;
  padding: 0 14px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  transition: max-height 0.3s ease, padding 0.3s ease;
}

.summary-body.expanded {
  max-height: 300px;
  overflow-y: auto;
  padding: 0 14px 12px;
}

/* 附件预览 */
.attachment-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 4px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(0,0,0,0.04);
  padding: 6px 8px;
  border-radius: 10px;
  font-size: 13px;
}

.attachment-thumb {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  object-fit: cover;
}

.attachment-txt-icon {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
}

.attachment-name {
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-secondary);
}

.attachment-remove {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-muted);
  border-radius: 50%;
  flex-shrink: 0;
}

.attachment-remove:active {
  background: rgba(0,0,0,0.08);
}

/* 消息中的附件 */
.msg-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.msg-image {
  max-width: 200px;
  max-height: 200px;
  border-radius: 10px;
  cursor: pointer;
  object-fit: cover;
}

.msg-image:active {
  opacity: 0.8;
}

.msg-file-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: rgba(0,0,0,0.04);
  border-radius: 10px;
  border: 1px solid rgba(0,0,0,0.08);
  min-width: 160px;
  max-width: 220px;
}

.msg-file-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
  flex-shrink: 0;
}

.msg-file-info {
  min-width: 0;
}

.msg-file-name {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-file-size {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

/* 图片全屏预览 */
.image-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.85);
  z-index: 400;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.image-overlay-img {
  max-width: 95vw;
  max-height: 95vh;
  object-fit: contain;
  border-radius: 4px;
}

/* 推荐回复 */
.suggestions-bar {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
  padding: 4px 16px 8px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.suggestions-bar::-webkit-scrollbar {
  display: none;
}

.suggestions-loading {
  font-size: 13px;
  color: var(--text-muted);
  padding: 8px 0;
  white-space: nowrap;
}

.suggestion-chip {
  flex-shrink: 0;
  padding: 8px 14px;
  background: var(--bg-white);
  border: 1px solid var(--border);
  border-radius: 16px;
  font-size: 14px;
  color: var(--text-primary);
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--duration-fast) var(--ease-out);
  box-shadow: var(--shadow-sm);
}

.suggestion-chip:active {
  background: rgba(32, 142, 255, 0.08);
  border-color: var(--blue);
  transform: scale(0.96);
}

/* 编辑底部面板 */
.bottom-sheet-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0);
  z-index: 200;
  display: flex;
  align-items: flex-end;
  pointer-events: none;
  transition: background var(--duration) var(--ease-out);
}

.bottom-sheet-overlay.show {
  background: rgba(0,0,0,0.45);
  pointer-events: auto;
}

.edit-sheet {
  width: 100%;
  background: var(--bg-white);
  border-radius: 20px 20px 0 0;
  padding: 20px 16px 16px;
  transform: translateY(100%);
  transition: transform 0.4s var(--ease-spring);
}

.bottom-sheet-overlay.show .edit-sheet {
  transform: translateY(0);
}

.edit-sheet-title {
  font-size: 15px;
  color: var(--text-muted);
  margin-bottom: 12px;
}

.edit-sheet textarea {
  width: 100%;
  height: 120px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  font-size: 15px;
  font-family: var(--font);
  color: var(--text-primary);
  background: var(--bg);
  resize: none;
  outline: none;
  margin-bottom: 16px;
  scrollbar-color: var(--border) transparent;
}

.edit-sheet textarea:focus {
  border-color: var(--blue);
}

.edit-sheet-btn {
  width: 100%;
  padding: 13px;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  font-family: var(--font);
  cursor: pointer;
  transition: opacity 0.15s;
  margin-bottom: 8px;
}

.edit-sheet-btn:active {
  opacity: 0.7;
}

.edit-sheet-btn.primary {
  background: var(--blue);
  color: white;
}

.edit-sheet-btn.secondary {
  background: var(--border);
  color: var(--text-primary);
}

/* 更多选项面板 */
.more-sheet {
  width: 100%;
  background: var(--bg-white);
  border-radius: 20px 20px 0 0;
  padding: 8px 0 0;
  transform: translateY(100%);
  transition: transform 0.4s var(--ease-spring);
}

.bottom-sheet-overlay.show .more-sheet {
  transform: translateY(0);
}

.more-sheet-title {
  padding: 12px 16px 8px;
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}

.more-sheet-item {
  padding: 16px;
  font-size: 16px;
  color: var(--text-primary);
  cursor: pointer;
  transition: background 0.15s;
  text-align: center;
}

.more-sheet-item:active {
  background: var(--border);
}

.more-sheet-item.active {
  color: var(--blue);
  font-weight: 600;
}

.more-sheet-item.danger {
  color: #e65100;
}

.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.dialog {
  background: var(--bg-white);
  border-radius: 16px;
  padding: 24px;
  width: 280px;
  text-align: center;
}

.dialog-title {
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 8px;
}

.dialog-desc {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.5;
  margin-bottom: 20px;
}

.dialog-actions {
  display: flex;
  gap: 12px;
}

.dialog-btn {
  flex: 1;
  height: 44px;
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
}

.dialog-btn:active {
  opacity: 0.8;
}

.dialog-btn.cancel {
  background: var(--border);
  color: var(--text-primary);
}

.dialog-btn.confirm {
  background: var(--red);
  color: white;
}

/* Toast 通知 */
.toast {
  position: fixed;
  bottom: 120px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.78);
  color: white;
  padding: 10px 20px;
  border-radius: 20px;
  font-size: 14px;
  z-index: 300;
  pointer-events: none;
  animation: toast-in 0.3s ease;
}

@keyframes toast-in {
  from { opacity: 0; transform: translateX(-50%) translateY(8px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}
</style>
