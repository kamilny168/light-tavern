<template>
  <div class="characters-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-title">角色卡</div>
      <div class="top-bar-actions">
        <button class="action-btn" @click="enterGroupMode" title="创建群聊">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
        </button>
        <button class="action-btn" @click="triggerImport" title="导入 PNG">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </button>
        <button class="action-btn primary" @click="goCreate" title="新建角色卡">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Group mode bar -->
    <div v-if="groupMode" class="group-bar">
      <span class="group-bar-count">已选 {{ selectedChars.size }} 个角色</span>
      <button class="group-bar-cancel" @click="exitGroupMode">取消</button>
      <button class="group-bar-create" :disabled="selectedChars.size < 2" @click="createGroupChat">
        创建群聊
      </button>
    </div>

    <!-- Hidden file input for PNG import -->
    <input
      ref="fileInput"
      type="file"
      accept="*/*"
      style="display: none"
      @change="handleImport"
    />

    <!-- Content -->
    <div class="content">
      <!-- Empty State -->
      <div v-if="characters.length === 0 && !loading" class="empty-state">
        <div class="empty-icon">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
        </div>
        <div class="empty-title">暂无角色卡</div>
        <div class="empty-desc">点击右上角 + 创建角色卡，或导入 PNG 角色卡</div>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <div class="loading-text">加载中...</div>
      </div>

      <!-- Character Grid -->
      <div v-else>
        <!-- 用户资料卡（置顶） -->
        <div v-if="userProfile" class="user-profile-card" @click="goEditProfile">
          <div class="user-avatar">
            <img v-if="userProfile.avatar" :src="userProfile.avatar" alt="我">
            <div v-else class="user-avatar-placeholder">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
            </div>
          </div>
          <div class="user-info">
            <div class="user-label">我</div>
            <div class="user-name">{{ getUserDisplayName() }}</div>
          </div>
          <svg class="user-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </div>

        <div class="character-grid">
          <div
            v-for="char in characters"
            :key="char.id"
            class="character-card"
            :class="{ selected: groupMode && selectedChars.has(char.id) }"
            @click="groupMode ? toggleSelect(char) : startConversation(char)"
          >
            <div class="card-avatar">
              <img v-if="char.avatar" :src="char.avatar" :alt="getCharName(char)">
              <div v-else class="avatar-placeholder">{{ getCharName(char).charAt(0) }}</div>
            </div>
            <div class="card-info">
              <div class="card-name">{{ getCharName(char) }}</div>
              <div class="card-desc">{{ getCharDesc(char) }}</div>
            </div>
            <button class="card-edit" @click.stop="goEdit(char)" title="编辑">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="card-delete" @click.stop="confirmDelete(char)" title="删除">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Dialog -->
    <div v-if="deleteTarget" class="dialog-overlay" @click="deleteTarget = null">
      <div class="dialog" @click.stop>
        <div class="dialog-title">确认删除</div>
        <div class="dialog-desc">确定要删除角色卡「{{ getCharName(deleteTarget) }}」吗？此操作不可撤销。</div>
        <div class="dialog-actions">
          <button class="dialog-btn cancel" @click="deleteTarget = null">取消</button>
          <button class="dialog-btn confirm" @click="doDelete">删除</button>
        </div>
      </div>
    </div>

    <!-- Import Progress -->
    <div v-if="importing" class="dialog-overlay">
      <div class="dialog">
        <div class="spinner" style="margin: 0 auto 12px"></div>
        <div class="dialog-title">导入中...</div>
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

const characters = ref<any[]>([])
const userProfile = ref<any>(null)
const loading = ref(true)
const deleteTarget = ref<any>(null)
const importing = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

onMounted(async () => {
  try {
    const allChars = await api.getCharacters() as any[]
    // 分离用户资料卡和普通角色卡
    userProfile.value = allChars.find(c => c.is_user === 1) || null
    characters.value = allChars.filter(c => !c.is_user)
  } catch (err) {
    console.error('Failed to load characters:', err)
  } finally {
    loading.value = false
  }
})

function getCharName(char: any): string {
  try {
    const data = typeof char.data === 'string' ? JSON.parse(char.data) : char.data
    return data?.name || char.name || '未命名'
  } catch {
    return char.name || '未命名'
  }
}

function getUserDisplayName(): string {
  if (!userProfile.value) return '未设置'
  try {
    const data = typeof userProfile.value.data === 'string' ? JSON.parse(userProfile.value.data) : userProfile.value.data
    const name = data?.name
    return name && name !== '我' ? name : '点击设置用户名'
  } catch {
    return '点击设置用户名'
  }
}

function getCharDesc(char: any): string {
  try {
    const data = typeof char.data === 'string' ? JSON.parse(char.data) : char.data
    const desc = data?.description || data?.short_description || ''
    return desc.length > 60 ? desc.substring(0, 60) + '...' : desc || '暂无描述'
  } catch {
    return '暂无描述'
  }
}

function goBack() {
  router.replace('/')
}

function goCreate() {
  router.push('/characters/new')
}

function goEdit(char: any) {
  router.push(`/characters/edit/${char.id}`)
}

function goEditProfile() {
  router.push('/characters/edit/user_profile')
}

function triggerImport() {
  fileInput.value?.click()
}

async function handleImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  importing.value = true
  try {
    await api.importCharacterPng(file)
    // 重新加载列表
    characters.value = await api.getCharacters() as any[]
  } catch (err: any) {
    alert('导入失败: ' + (err.message || '未知错误'))
  } finally {
    importing.value = false
    input.value = ''
  }
}

function confirmDelete(char: any) {
  deleteTarget.value = char
}

async function doDelete() {
  if (!deleteTarget.value) return
  try {
    await api.deleteCharacter(deleteTarget.value.id)
    characters.value = characters.value.filter(c => c.id !== deleteTarget.value.id)
  } catch (err) {
    console.error('Delete failed:', err)
  } finally {
    deleteTarget.value = null
  }
}

// Group mode
const groupMode = ref(false)
const selectedChars = ref(new Set<string>())

function enterGroupMode() {
  groupMode.value = true
  selectedChars.value = new Set()
}

function exitGroupMode() {
  groupMode.value = false
  selectedChars.value = new Set()
}

function toggleSelect(char: any) {
  const s = new Set(selectedChars.value)
  if (s.has(char.id)) {
    s.delete(char.id)
  } else {
    s.add(char.id)
  }
  selectedChars.value = s
}

async function createGroupChat() {
  if (selectedChars.value.size < 2) return
  const members = Array.from(selectedChars.value)
  const firstChar = characters.value.find((c: any) => c.id === members[0])
  try {
    const lastPresetId = localStorage.getItem('lastPresetId') || undefined
    const title = members.map((mid: string) => {
      const c = characters.value.find((ch: any) => ch.id === mid)
      return c ? getCharName(c) : ''
    }).filter(Boolean).join('、') || '群聊'
    const result = await api.createConversation({
      character_id: members[0],
      title,
      is_group: true,
      group_members: members,
      preset_id: lastPresetId
    }) as any
    exitGroupMode()
    router.push(`/chat/${result.id}`)
  } catch (err) {
    console.error('Failed to create group chat:', err)
  }
}

async function startConversation(char: any) {
  try {
    const lastPresetId = localStorage.getItem('lastPresetId') || undefined
    const result = await api.createConversation({
      character_id: char.id,
      title: getCharName(char),
      preset_id: lastPresetId
    }) as any
    router.push(`/chat/${result.id}`)
  } catch (err) {
    console.error('Failed to create conversation:', err)
  }
}
</script>

<style scoped>
.characters-page {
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

.top-bar-title {
  flex: 1;
  text-align: left;
  font-size: 17px;
  font-weight: 600;
}

.top-bar-actions {
  display: flex;
  gap: 4px;
}

.action-btn {
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-secondary);
}

.action-btn:active {
  background: var(--border);
}

.action-btn.primary {
  color: var(--blue);
}

.content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

/* User Profile Card */
.user-profile-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: linear-gradient(135deg, rgba(32, 142, 255, 0.08) 0%, rgba(102, 126, 234, 0.08) 100%);
  border: 1px solid rgba(32, 142, 255, 0.2);
  border-radius: 16px;
  margin-bottom: 16px;
  cursor: pointer;
  transition: transform 0.15s;
}

.user-profile-card:active {
  transform: scale(0.98);
}

.user-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
}

.user-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.user-avatar-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-label {
  font-size: 12px;
  color: var(--blue);
  font-weight: 500;
  margin-bottom: 2px;
}

.user-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-arrow {
  color: var(--text-muted);
  flex-shrink: 0;
}

/* Empty State */
.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px;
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
  line-height: 1.5;
}

/* Loading */
.loading-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--border);
  border-top-color: var(--blue);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text {
  margin-top: 12px;
  font-size: 14px;
  color: var(--text-muted);
}

/* Character Grid */
.character-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 12px;
}

.character-card {
  background: var(--bg-white);
  border-radius: 16px;
  padding: 16px;
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
  position: relative;
}

.character-card:active {
  transform: scale(0.97);
}

.card-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  overflow: hidden;
  margin: 0 auto 12px;
}

.card-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 28px;
  font-weight: 500;
}

.card-info {
  text-align: center;
}

.card-name {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-desc {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-edit,
.card-delete {
  position: absolute;
  top: 8px;
  width: 28px;
  height: 28px;
  border: none;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-muted);
  opacity: 0;
  transition: opacity 0.15s;
}

.card-edit {
  right: 40px;
}

.card-delete {
  right: 8px;
}

.character-card:hover .card-edit,
.character-card:hover .card-delete {
  opacity: 1;
}

.card-edit:active {
  background: rgba(32, 142, 255, 0.1);
  color: var(--blue);
}

.card-delete:active {
  background: rgba(229, 57, 53, 0.1);
  color: var(--red);
}

/* Dialog */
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
  transition: opacity 0.15s;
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

/* Group mode */
.group-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--bg-white);
  border-top: 1px solid var(--border);
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: 12px;
  z-index: 100;
  box-shadow: 0 -2px 10px rgba(0,0,0,0.06);
}

.group-bar-count {
  flex: 1;
  font-size: 15px;
  font-weight: 500;
}

.group-bar-cancel {
  padding: 10px 18px;
  border: none;
  background: var(--border);
  border-radius: 10px;
  font-size: 14px;
  cursor: pointer;
}

.group-bar-create {
  padding: 10px 18px;
  border: none;
  background: var(--blue);
  color: white;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.group-bar-create:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.character-card.selected {
  box-shadow: 0 0 0 2px var(--blue);
  background: rgba(32, 142, 255, 0.06);
}

</style>
