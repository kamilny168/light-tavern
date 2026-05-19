<template>
  <div class="home-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-menu" @click="showSidebar = true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </div>
      <div class="top-bar-title">轻酒馆</div>
      <div v-if="conversations.length > 0" class="top-bar-manage" @click="toggleManageMode">
        {{ manageMode ? '完成' : '管理' }}
      </div>
    </div>

    <!-- Content -->
    <div class="content">
      <!-- Empty State -->
      <div v-if="conversations.length === 0" class="empty-state">
        <div class="empty-logo">🏠</div>
        <div class="empty-title">欢迎使用轻酒馆</div>
        <div class="empty-desc">点击侧边栏开始创建角色卡和对话</div>
      </div>

      <!-- Conversation List -->
      <div v-else class="conversation-list">
        <div
          v-for="conv in conversations"
          :key="conv.id"
          class="conversation-item"
          :class="{ selected: selectedIds.has(conv.id) }"
          @click="onConvClick(conv)"
          @contextmenu.prevent="!manageMode && startRename(conv)"
          @touchstart="!manageMode && onTouchStart($event, conv)"
          @touchend="!manageMode && onTouchEnd()"
          @touchmove="!manageMode && onTouchMove()"
        >
          <div v-if="manageMode" class="conv-check">
            <div class="checkbox" :class="{ checked: selectedIds.has(conv.id) }">
              <svg v-if="selectedIds.has(conv.id)" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
          </div>
          <div class="conv-avatar">
            <img v-if="conv.character_avatar" :src="conv.character_avatar" :alt="conv.title">
            <div v-else class="conv-avatar-placeholder">{{ conv.title?.charAt(0) || '?' }}</div>
          </div>
          <div class="conv-info">
            <div class="conv-title">
              <svg v-if="conv.is_group === 1 || conv.is_group === '1'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:4px;flex-shrink:0;opacity:0.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              {{ conv.title || conv.character_name || '新对话' }}
            </div>
            <div class="conv-preview">{{ conv.lastMessage || '暂无消息' }}</div>
          </div>
          <div class="conv-time">{{ formatTime(conv.updated_at) }}</div>
        </div>
      </div>
    </div>

    <!-- Manage bottom bar -->
    <div v-if="manageMode" class="manage-bar">
      <span class="manage-count">已选 {{ selectedIds.size }} 项</span>
      <button class="manage-btn" @click="selectAll">全选</button>
      <button class="manage-btn danger" :disabled="selectedIds.size === 0" @click="confirmBatchDelete">删除所选</button>
    </div>

    <!-- Rename Dialog -->
    <div v-if="renameTarget" class="dialog-overlay" @click="renameTarget = null">
      <div class="dialog rename-dialog" @click.stop>
        <div class="dialog-title">重命名</div>
        <input v-model="renameText" class="rename-input" @keydown.enter="doRename" autofocus />
        <div class="dialog-actions">
          <button class="dialog-btn cancel" @click="renameTarget = null">取消</button>
          <button class="dialog-btn confirm" @click="doRename">确定</button>
        </div>
      </div>
    </div>

    <!-- Sidebar Overlay -->
    <div class="sidebar-overlay" :class="{ show: showSidebar }" @click="showSidebar = false">
      <div class="sidebar" @click.stop>
        <div class="sidebar-header">
          <div class="sidebar-title">轻酒馆</div>
        </div>
        <div class="sidebar-menu">
          <div class="menu-item" @click="navigateTo('/characters')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            角色卡
          </div>
          <div class="menu-item" @click="navigateTo('/worldbook')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            </svg>
            全局世界书
          </div>
          <div class="menu-item" @click="navigateTo('/presets')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
            预设
          </div>
          <div class="menu-divider"></div>
          <div class="menu-item" @click="navigateTo('/settings')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
            设置
          </div>
          <div class="menu-item" @click="toggleTheme">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
            {{ isDark ? '浅色模式' : '暗色模式' }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useApi } from '../composables/useApi'

const router = useRouter()
const api = useApi()
const showSidebar = ref(false)

// 暗色模式
const isDark = ref(localStorage.getItem('theme') === 'dark')
if (isDark.value) document.documentElement.setAttribute('data-theme', 'dark')
function toggleTheme() {
  isDark.value = !isDark.value
  if (isDark.value) {
    document.documentElement.setAttribute('data-theme', 'dark')
    localStorage.setItem('theme', 'dark')
  } else {
    document.documentElement.removeAttribute('data-theme')
    localStorage.setItem('theme', 'light')
  }
}

const conversations = ref<any[]>([])

// 多选管理
const manageMode = ref(false)
const selectedIds = ref(new Set<string>())

function toggleManageMode() {
  manageMode.value = !manageMode.value
  if (!manageMode.value) selectedIds.value = new Set()
}

function onConvClick(conv: any) {
  if (manageMode.value) {
    const s = new Set(selectedIds.value)
    if (s.has(conv.id)) s.delete(conv.id)
    else s.add(conv.id)
    selectedIds.value = s
  } else {
    openConversation(conv.id)
  }
}

function selectAll() {
  if (selectedIds.value.size === conversations.value.length) {
    selectedIds.value = new Set()
  } else {
    selectedIds.value = new Set(conversations.value.map(c => c.id))
  }
}

async function confirmBatchDelete() {
  if (selectedIds.value.size === 0) return
  if (!confirm(`确定删除 ${selectedIds.value.size} 个对话吗？此操作不可撤销。`)) return
  const ids = Array.from(selectedIds.value)
  let deleted = 0
  for (const id of ids) {
    try {
      await api.deleteConversation(id)
      deleted++
    } catch (err) {
      console.error('Failed to delete conversation:', id, err)
    }
  }
  conversations.value = conversations.value.filter(c => !ids.includes(c.id))
  selectedIds.value = new Set()
  manageMode.value = false
}

onMounted(async () => {
  try {
    conversations.value = await api.getConversations() as any[]
  } catch (err) {
    console.error('Failed to load conversations:', err)
  }
})

function navigateTo(path: string) {
  showSidebar.value = false
  router.push(path)
}

// 长按重命名
const renameTarget = ref<any>(null)
const renameText = ref('')
let longPressTimer: any = null
let longPressTriggered = false

function onTouchStart(e: TouchEvent, conv: any) {
  longPressTriggered = false
  longPressTimer = setTimeout(() => {
    longPressTriggered = true
    startRename(conv)
  }, 600)
}

function onTouchMove() {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
}

function onTouchEnd() {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
  // 短按由 @click 处理
}

function startRename(conv: any) {
  renameTarget.value = conv
  renameText.value = conv.title || conv.character_name || ''
}

async function doRename() {
  if (!renameTarget.value || !renameText.value.trim()) return
  try {
    await api.updateConversation(renameTarget.value.id, { title: renameText.value.trim() })
    renameTarget.value.title = renameText.value.trim()
    renameTarget.value = null
  } catch (err) {
    console.error('Rename failed:', err)
  }
}

function openConversation(id: string) {
  router.push(`/chat/${id}`)
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))

  if (days === 0) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  } else if (days === 1) {
    return '昨天'
  } else if (days < 7) {
    return `${days}天前`
  } else {
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }
}
</script>

<style scoped>
.home-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

.top-bar {
  height: 52px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  flex-shrink: 0;
  background: var(--bg-white);
  border-bottom: 1px solid var(--border);
}

.top-bar-menu {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 10px;
}

.top-bar-menu:active {
  background: var(--border);
}

.top-bar-title {
  flex: 1;
  text-align: left;
  font-size: 17px;
  font-weight: 600;
}

.content {
  flex: 1;
  overflow-y: auto;
}

.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px;
}

.empty-logo {
  font-size: 64px;
  margin-bottom: 16px;
  opacity: 0.6;
}

.empty-title {
  font-size: 20px;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--text-primary);
}

.empty-desc {
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.5;
}

.conversation-list {
  padding: 8px 0;
}

.conversation-item {
  display: flex;
  align-items: center;
  padding: 14px 16px;
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-out);
  border-bottom: 1px solid var(--border);
}

.conversation-item:last-child { border-bottom: none; }

.conversation-item:active {
  background: var(--blue-light);
  transform: scale(0.985);
}

.conv-avatar {
  width: 54px;
  height: 54px;
  border-radius: var(--radius);
  overflow: hidden;
  margin-right: 14px;
  flex-shrink: 0;
  box-shadow: var(--shadow-sm);
}

.conv-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.conv-avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 20px;
  font-weight: 600;
}

.conv-avatar-placeholder:nth-child(1) { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
.conv-avatar-placeholder:nth-child(2) { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); }
.conv-avatar-placeholder:nth-child(3) { background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); }
.conv-avatar-placeholder:nth-child(4) { background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%); }
.conv-avatar-placeholder:nth-child(5) { background: linear-gradient(135deg, #fa709a 0%, #fee140 100%); }
.conv-avatar-placeholder:nth-child(6) { background: linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%); }

.conv-info {
  flex: 1;
  min-width: 0;
}

.conv-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 3px;
  letter-spacing: 0.01em;
}

.conv-preview {
  font-size: 13px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.4;
}

.conv-time {
  font-size: 11px;
  color: var(--text-muted);
  flex-shrink: 0;
  margin-left: 8px;
  font-weight: 500;
  letter-spacing: 0.02em;
}

/* Sidebar */
.sidebar-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0);
  z-index: 100;
  pointer-events: none;
  transition: background 0.3s ease;
}

.sidebar-overlay.show {
  background: rgba(0, 0, 0, 0.45);
  pointer-events: auto;
}

.sidebar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 280px;
  background: var(--bg-white);
  transform: translateX(-100%);
  transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1);
}

.sidebar-overlay.show .sidebar {
  transform: translateX(0);
}

.sidebar-header {
  padding: 60px 24px 24px;
  border-bottom: 1px solid var(--border);
}

.sidebar-title {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.sidebar-menu {
  padding: 12px 0;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 15px 24px;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--duration-fast) var(--ease-out);
  border-radius: 0;
  margin: 0 8px;
  border-radius: var(--radius);
}

.menu-item:active {
  background: var(--blue-light);
  transform: scale(0.98);
}

.menu-item svg {
  color: var(--text-secondary);
  width: 22px;
  height: 22px;
}

.menu-divider {
  height: 1px;
  background: var(--border);
  margin: 8px 0;
}

/* Dialog */
.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 300;
}

.dialog {
  background: var(--bg-white);
  border-radius: 16px;
  padding: 24px;
  text-align: center;
}

.dialog-title { font-size: 17px; font-weight: 600; margin-bottom: 8px; }
.dialog-actions { display: flex; gap: 12px; margin-top: 8px; }
.dialog-btn { flex: 1; height: 44px; border: none; border-radius: 12px; font-size: 15px; font-weight: 500; cursor: pointer; }
.dialog-btn:active { opacity: 0.8; }
.dialog-btn.cancel { background: var(--border); color: var(--text-primary); }
.dialog-btn.confirm { background: var(--blue); color: white; }

.rename-input {
  width: 240px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 15px;
  font-family: var(--font);
  color: var(--text-primary);
  background: var(--bg);
  outline: none;
}

.rename-input:focus { border-color: var(--blue); }

/* Top bar manage */
.top-bar-manage {
  font-size: 15px;
  color: var(--blue);
  font-weight: 500;
  cursor: pointer;
  padding: 8px;
}
.top-bar-manage:active { opacity: 0.7; }

/* Checkbox */
.conv-check {
  margin-right: 8px;
  display: flex;
  align-items: center;
}
.checkbox {
  width: 22px;
  height: 22px;
  border: 2px solid var(--border);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}
.checkbox.checked {
  background: var(--blue);
  border-color: var(--blue);
}

/* Selected conversation */
.conversation-item.selected {
  background: rgba(32, 142, 255, 0.06);
}

/* Manage bar */
.manage-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--bg-white);
  border-top: 1px solid var(--border);
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: 12px;
  z-index: 100;
}
.manage-count {
  flex: 1;
  font-size: 14px;
  color: var(--text-secondary);
}
.manage-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  background: var(--border);
  color: var(--text-primary);
}
.manage-btn:active { opacity: 0.8; }
.manage-btn.danger { background: var(--red); color: white; }
.manage-btn:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
