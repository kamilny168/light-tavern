<template>
  <div class="worldbook-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-title">全局世界书</div>
      <div class="top-bar-actions">
        <button class="action-btn" @click="triggerImport" title="导入 JSON">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </button>
        <button class="action-btn" @click="showCreate = true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </div>
    </div>

    <input ref="fileInput" type="file" accept=".json" style="display:none" @change="handleImport" />

    <div class="content">
      <div v-if="worldBooks.length === 0 && !loading" class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
        </svg>
        <div class="empty-title">暂无全局世界书</div>
        <div class="empty-desc">点击右上角 + 创建全局世界书</div>
      </div>

      <div v-for="wb in worldBooks" :key="wb.id" class="wb-card" @click="openWorldBook(wb)">
        <div class="wb-info">
          <div class="wb-name">{{ wb.name }}</div>
          <div class="wb-count">{{ getEntryCount(wb) }} 个条目</div>
        </div>
        <label class="wb-toggle" @click.stop>
          <input type="checkbox" :checked="wb.enabled" @change="toggleEnabled(wb)" />
          <span class="wb-toggle-slider"></span>
        </label>
        <button class="wb-delete" @click.stop="confirmDelete(wb)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Edit Panel -->
    <div v-if="editingWb" class="edit-panel">
      <div class="edit-top-bar">
        <div class="top-bar-back" @click="closeEditor">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </div>
        <div class="top-bar-title">{{ editingWb.name }}</div>
        <button class="save-btn" @click="saveWorldBook">保存</button>
      </div>

      <div class="edit-content">
        <div v-if="Object.keys(editingEntries).length === 0" class="empty-entries">
          暂无条目，点击下方按钮添加
        </div>

        <div v-for="(entry, uid) in editingEntries" :key="uid" class="entry-card" @click="editEntry(entry, uid as string)">
          <div class="entry-header">
            <div class="entry-keywords">
              <template v-if="(entry.key || entry.keys || []).length > 0">
                <span v-for="k in (entry.key || entry.keys || []).slice(0, 3)" :key="k" class="keyword-tag">{{ k }}</span>
                <span v-if="(entry.key || entry.keys || []).length > 3" class="keyword-tag more">+{{ (entry.key || entry.keys).length - 3 }}</span>
              </template>
              <span v-else class="keyword-tag label">{{ entry.comment || '无备注' }}</span>
            </div>
            <div class="entry-badges">
              <div class="entry-constant" v-if="entry.constant">常驻</div>
              <label class="entry-toggle" @click.stop>
                <input type="checkbox" :checked="entry.enabled !== false && !entry.disable" @change="toggleEntry(entry, uid as string)" />
                <span class="entry-toggle-slider"></span>
              </label>
            </div>
          </div>
          <div class="entry-comment">{{ entry.comment || '无备注' }}</div>
          <div class="entry-content">{{ (entry.content || '').substring(0, 80) }}{{ (entry.content || '').length > 80 ? '...' : '' }}</div>
          <button class="entry-delete" @click.stop="removeEntry(uid as string)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <button class="add-entry-btn" @click="addEntry">+ 添加条目</button>
      </div>
    </div>

    <!-- Entry Editor -->
    <div v-if="editingEntry" class="edit-panel">
      <div class="edit-top-bar">
        <div class="top-bar-back" @click="editingEntry = null">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </div>
        <div class="top-bar-title">编辑条目</div>
        <button class="save-btn" @click="saveEntry">保存</button>
      </div>

      <div class="edit-content">
        <div class="form-group">
          <label class="form-label">主关键词</label>
          <input v-model="entryForm.keyStr" class="form-input" placeholder="用逗号分隔，如： keyword1,keyword2" />
        </div>
        <div class="form-group">
          <label class="form-label">次关键词（Selective 模式）</label>
          <input v-model="entryForm.keysecondaryStr" class="form-input" placeholder="用逗号分隔" />
        </div>
        <div class="form-group">
          <label class="form-label">备注</label>
          <input v-model="entryForm.comment" class="form-input" placeholder="条目备注（可选）" />
        </div>
        <div class="form-group">
          <label class="form-label">内容</label>
          <textarea v-model="entryForm.content" class="form-textarea" placeholder="注入到 prompt 的内容" rows="5"></textarea>
        </div>
        <div class="form-row">
          <label class="form-label">常驻条目</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.constant" />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="form-row">
          <label class="form-label">启用 Selective</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.selective" />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="form-group" v-if="entryForm.selective">
          <label class="form-label">Selective 逻辑</label>
          <select v-model="entryForm.selectiveLogic" class="form-select">
            <option :value="0">AND（主+次关键词都匹配）</option>
            <option :value="1">AND NOT（主匹配+次不匹配）</option>
            <option :value="2">NOT AND（主不匹配+次匹配）</option>
          </select>
        </div>
        <div class="form-row">
          <label class="form-label">插入位置</label>
          <select v-model="entryForm.position" class="form-select" style="flex:1">
            <option :value="0">Prompt 前</option>
            <option :value="1">Prompt 后</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">排序 (越小越靠前)</label>
          <input v-model.number="entryForm.order" type="number" class="form-input" />
        </div>
        <div class="form-row">
          <label class="form-label">使用概率</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.useProbability" />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="form-group" v-if="entryForm.useProbability">
          <label class="form-label">概率 (%)</label>
          <input v-model.number="entryForm.probability" type="number" min="0" max="100" class="form-input" />
        </div>
        <div class="form-row">
          <label class="form-label">大小写敏感</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.caseSensitive" />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="form-row">
          <label class="form-label">全词匹配</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.matchWholeWords" />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="form-row">
          <label class="form-label">正则匹配</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.useRegex" />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="form-row">
          <label class="form-label">禁用</label>
          <label class="toggle">
            <input type="checkbox" v-model="entryForm.disable" />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
    </div>

    <!-- Create Dialog -->
    <div v-if="showCreate" class="dialog-overlay" @click="showCreate = false">
      <div class="dialog" @click.stop>
        <div class="dialog-title">新建全局世界书</div>
        <input v-model="newName" class="dialog-input" placeholder="全局世界书名称" @keydown.enter="doCreate" />
        <div class="dialog-actions">
          <button class="dialog-btn cancel" @click="showCreate = false">取消</button>
          <button class="dialog-btn confirm" @click="doCreate" :disabled="!newName.trim()">创建</button>
        </div>
      </div>
    </div>

    <!-- Delete Dialog -->
    <div v-if="deleteTarget" class="dialog-overlay" @click="deleteTarget = null">
      <div class="dialog" @click.stop>
        <div class="dialog-title">确认删除</div>
        <div class="dialog-desc">确定要删除「{{ deleteTarget.name }}」吗？</div>
        <div class="dialog-actions">
          <button class="dialog-btn cancel" @click="deleteTarget = null">取消</button>
          <button class="dialog-btn confirm" @click="doDelete">删除</button>
        </div>
      </div>
    </div>


    <!-- Toast -->
    <div v-if="toastMsg" class="toast">{{ toastMsg }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useApi } from '../composables/useApi'

const router = useRouter()
const api = useApi()

const worldBooks = ref<any[]>([])
const loading = ref(true)
const showCreate = ref(false)
const newName = ref('')
const deleteTarget = ref<any>(null)
const fileInput = ref<HTMLInputElement | null>(null)

// Editor state
const editingWb = ref<any>(null)
const editingEntries = ref<Record<string, any>>({})
const editingEntry = ref<any>(null)
const editingEntryUid = ref<string | null>(null)

const entryForm = ref({
  keyStr: '',
  keysecondaryStr: '',
  comment: '',
  content: '',
  constant: false,
  selective: false,
  selectiveLogic: 0,
  position: 0,
  order: 100,
  useProbability: false,
  probability: 100,
  caseSensitive: false,
  matchWholeWords: false,
  useRegex: false,
  disable: false
})

onMounted(async () => {
  try {
    worldBooks.value = await api.getWorldBooks() as any[]
  } catch (err) {
    console.error('Failed to load world books:', err)
  } finally {
    loading.value = false
  }
})

function goBack() {
  router.push('/')
}

function triggerImport() {
  fileInput.value?.click()
}

async function handleImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    const text = await file.text()
    const data = JSON.parse(text)

    // 兼容 SillyTavern 格式和直接 entries 格式
    const entries = data.entries || data
    const name = data.name || file.name.replace(/\.json$/i, '')

    await api.createWorldBook({ name, entries })
    worldBooks.value = await api.getWorldBooks() as any[]
  } catch (err: any) {
    alert('导入失败: ' + (err.message || '无法解析 JSON 文件'))
  } finally {
    input.value = ''
  }
}

function getEntryCount(wb: any): number {
  try {
    const entries = typeof wb.entries === 'string' ? JSON.parse(wb.entries) : wb.entries
    return Object.keys(entries || {}).length
  } catch { return 0 }
}

function openWorldBook(wb: any) {
  editingWb.value = wb
  try {
    editingEntries.value = typeof wb.entries === 'string' ? JSON.parse(wb.entries) : (wb.entries || {})
  } catch { editingEntries.value = {} }
}

function closeEditor() {
  editingWb.value = null
  editingEntries.value = {}
  editingEntry.value = null
}

function addEntry() {
  const uid = Date.now().toString()
  editingEntry.value = null
  editingEntryUid.value = null
  entryForm.value = {
    keyStr: '', keysecondaryStr: '', comment: '', content: '',
    constant: false, selective: false, selectiveLogic: 0, position: 0,
    order: 100, useProbability: false, probability: 100,
    caseSensitive: false, matchWholeWords: false, useRegex: false, disable: false
  }
  editingEntry.value = entryForm.value
  editingEntryUid.value = uid
}

function editEntry(entry: any, uid: string) {
  editingEntryUid.value = uid
  entryForm.value = {
    keyStr: (entry.key || entry.keys || []).join(','),
    keysecondaryStr: (entry.keysecondary || entry.secondary_keys || []).join(','),
    comment: entry.comment || '',
    content: entry.content || '',
    constant: entry.constant || false,
    selective: entry.selective || false,
    selectiveLogic: entry.selectiveLogic ?? 0,
    position: entry.position ?? 0,
    order: entry.order ?? entry.insertion_order ?? 100,
    useProbability: entry.useProbability || false,
    probability: entry.probability ?? 100,
    caseSensitive: entry.caseSensitive || false,
    matchWholeWords: entry.matchWholeWords || false,
    useRegex: entry.useRegex || entry.use_regex || false,
    disable: entry.disable ?? !(entry.enabled ?? true)
  }
  editingEntry.value = entryForm.value
}

function saveEntry() {
  if (!editingEntryUid.value) return
  const entry = {
    uid: parseInt(editingEntryUid.value) || 0,
    key: entryForm.value.keyStr.split(',').map((s: string) => s.trim()).filter(Boolean),
    keysecondary: entryForm.value.keysecondaryStr.split(',').map((s: string) => s.trim()).filter(Boolean),
    comment: entryForm.value.comment,
    content: entryForm.value.content,
    constant: entryForm.value.constant,
    selective: entryForm.value.selective,
    selectiveLogic: entryForm.value.selectiveLogic,
    position: entryForm.value.position,
    order: entryForm.value.order,
    useProbability: entryForm.value.useProbability,
    probability: entryForm.value.probability,
    caseSensitive: entryForm.value.caseSensitive,
    matchWholeWords: entryForm.value.matchWholeWords,
    useRegex: entryForm.value.useRegex,
    disable: entryForm.value.disable,
    depth: 4,
    scanDepth: null
  }
  // 强制替换整个对象以触发 Vue 响应式更新
  editingEntries.value = { ...editingEntries.value, [editingEntryUid.value]: entry }
  editingEntry.value = null
  editingEntryUid.value = null
  showToast('条目已保存')
}

const toastMsg = ref('')
function showToast(msg: string) {
  toastMsg.value = msg
  setTimeout(() => { toastMsg.value = '' }, 1500)
}

function removeEntry(uid: string) {
  const next = { ...editingEntries.value }
  delete next[uid]
  editingEntries.value = next
}

function toggleEntry(entry: any, uid: string) {
  // 兼容 SillyTavern (enabled) 和内部 (disable) 格式
  if (entry.enabled !== undefined) {
    entry.enabled = !entry.enabled
  } else {
    entry.disable = !entry.disable
  }
}

async function saveWorldBook() {
  if (!editingWb.value) return
  try {
    await api.updateWorldBook(editingWb.value.id, {
      name: editingWb.value.name,
      entries: editingEntries.value
    })
    // 更新本地数据
    const idx = worldBooks.value.findIndex(w => w.id === editingWb.value.id)
    if (idx !== -1) {
      worldBooks.value[idx].entries = JSON.stringify(editingEntries.value)
    }
    closeEditor()
  } catch (err) {
    console.error('Failed to save world book:', err)
  }
}

async function doCreate() {
  if (!newName.value.trim()) return
  try {
    await api.createWorldBook({ name: newName.value.trim(), entries: {} })
    worldBooks.value = await api.getWorldBooks() as any[]
    showCreate.value = false
    newName.value = ''
  } catch (err) {
    console.error('Failed to create world book:', err)
  }
}

async function toggleEnabled(wb: any) {
  const newEnabled = wb.enabled ? 0 : 1
  try {
    await api.updateWorldBook(wb.id, { enabled: newEnabled })
    wb.enabled = newEnabled
  } catch (err) {
    console.error('Failed to toggle world book:', err)
  }
}

function confirmDelete(wb: any) { deleteTarget.value = wb }

async function doDelete() {
  if (!deleteTarget.value) return
  try {
    await api.deleteWorldBook(deleteTarget.value.id)
    worldBooks.value = worldBooks.value.filter(w => w.id !== deleteTarget.value.id)
  } catch (err) {
    console.error('Failed to delete world book:', err)
  } finally {
    deleteTarget.value = null
  }
}
</script>

<style scoped>
.worldbook-page { height: 100vh; display: flex; flex-direction: column; background: var(--bg); position: relative; }
.top-bar { height: 52px; display: flex; align-items: center; padding: 0 12px; flex-shrink: 0; background: var(--bg-white); border-bottom: 1px solid var(--border); }
.top-bar-back { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 10px; }
.top-bar-back:active { background: var(--border); }
.top-bar-title { flex: 1; font-size: 17px; font-weight: 600; }
.action-btn { width: 36px; height: 36px; border: none; background: transparent; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--blue); }
.action-btn:active { background: var(--border); }
.top-bar-actions { display: flex; gap: 4px; }
.content { flex: 1; overflow-y: auto; padding: 12px; }

.empty-state { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.empty-title { font-size: 18px; font-weight: 500; margin-top: 16px; margin-bottom: 8px; }
.empty-desc { font-size: 14px; color: var(--text-muted); }

.wb-card { display: flex; align-items: center; background: var(--bg-white); border-radius: 12px; padding: 16px; margin-bottom: 8px; cursor: pointer; }
.wb-card:active { background: var(--border); }
.wb-info { flex: 1; min-width: 0; }
.wb-name { font-size: 16px; font-weight: 500; margin-bottom: 2px; }
.wb-count { font-size: 13px; color: var(--text-muted); }
.wb-delete { width: 32px; height: 32px; border: none; background: transparent; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--text-muted); opacity: 0; transition: opacity 0.15s; }
.wb-card:hover .wb-delete { opacity: 1; }
.wb-delete:active { color: var(--red); }

.wb-toggle { position: relative; display: inline-block; width: 44px; height: 26px; cursor: pointer; flex-shrink: 0; margin-right: 4px; }
.wb-toggle input { opacity: 0; width: 0; height: 0; }
.wb-toggle-slider { position: absolute; inset: 0; background: #ccc; border-radius: 13px; transition: 0.2s; }
.wb-toggle-slider::before { content: ''; position: absolute; height: 20px; width: 20px; left: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.2s; }
.wb-toggle input:checked + .wb-toggle-slider { background: var(--blue); }
.wb-toggle input:checked + .wb-toggle-slider::before { transform: translateX(18px); }

/* Edit Panel */
.edit-panel { position: fixed; inset: 0; background: var(--bg); z-index: 100; display: flex; flex-direction: column; }
.edit-top-bar { height: 52px; display: flex; align-items: center; padding: 0 12px; flex-shrink: 0; background: var(--bg-white); border-bottom: 1px solid var(--border); }
.save-btn { height: 34px; padding: 0 16px; border: none; background: var(--blue); color: white; border-radius: 17px; font-size: 14px; font-weight: 500; cursor: pointer; }
.save-btn:active { opacity: 0.8; }
.edit-content { flex: 1; overflow-y: auto; padding: 12px; }

.empty-entries { text-align: center; padding: 40px; color: var(--text-muted); font-size: 14px; }

.entry-card { background: var(--bg-white); border-radius: 12px; padding: 14px; margin-bottom: 8px; cursor: pointer; position: relative; }
.entry-card:active { background: var(--border); }
.entry-header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.entry-keywords { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; }
.keyword-tag { padding: 2px 8px; background: #e3f2fd; color: var(--blue); border-radius: 8px; font-size: 12px; }
.keyword-tag.more { background: var(--border); color: var(--text-muted); }
.keyword-tag.label { background: var(--border); color: var(--text-secondary); font-style: normal; }
.entry-constant { font-size: 11px; color: var(--green); background: #e8f5e9; padding: 2px 6px; border-radius: 4px; }
.entry-badges { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.entry-toggle { position: relative; display: inline-block; width: 38px; height: 22px; cursor: pointer; }
.entry-toggle input { opacity: 0; width: 0; height: 0; }
.entry-toggle-slider { position: absolute; inset: 0; background: #ccc; border-radius: 11px; transition: 0.2s; }
.entry-toggle-slider::before { content: ''; position: absolute; height: 16px; width: 16px; left: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.2s; }
.entry-toggle input:checked + .entry-toggle-slider { background: var(--blue); }
.entry-toggle input:checked + .entry-toggle-slider::before { transform: translateX(16px); }
.entry-comment { font-size: 13px; color: var(--text-secondary); margin-bottom: 4px; }
.entry-content { font-size: 13px; color: var(--text-muted); line-height: 1.4; }
.entry-delete { position: absolute; top: 10px; right: 10px; width: 28px; height: 28px; border: none; background: transparent; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--text-muted); opacity: 0; }
.entry-card:hover .entry-delete { opacity: 1; }
.entry-delete:active { color: var(--red); background: rgba(229,57,53,0.1); }

.add-entry-btn { width: 100%; height: 44px; border: 2px dashed var(--border); background: transparent; border-radius: 12px; font-size: 15px; color: var(--text-muted); cursor: pointer; margin-top: 8px; }
.add-entry-btn:active { background: var(--border); }

/* Form */
.form-group { margin-bottom: 16px; }
.form-label { display: block; font-size: 14px; font-weight: 500; margin-bottom: 6px; }
.form-input { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: 12px; padding: 0 14px; font-size: 15px; font-family: var(--font); outline: none; box-sizing: border-box; }
.form-input:focus { border-color: var(--blue); }
.form-textarea { width: 100%; border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; font-size: 15px; font-family: var(--font); outline: none; resize: vertical; min-height: 80px; line-height: 1.5; box-sizing: border-box; }
.form-textarea:focus { border-color: var(--blue); }
.form-select { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: 12px; padding: 0 14px; font-size: 15px; font-family: var(--font); outline: none; background: var(--bg-white); }
.form-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--border); }
.form-row:last-child { border-bottom: none; }

/* Toggle */
.toggle { position: relative; display: inline-block; width: 48px; height: 28px; cursor: pointer; }
.toggle input { opacity: 0; width: 0; height: 0; }
.toggle-slider { position: absolute; inset: 0; background: #ccc; border-radius: 14px; transition: 0.3s; }
.toggle-slider::before { content: ''; position: absolute; height: 22px; width: 22px; left: 3px; bottom: 3px; background: var(--bg-white); border-radius: 50%; transition: 0.3s; }
.toggle input:checked + .toggle-slider { background: var(--blue); }
.toggle input:checked + .toggle-slider::before { transform: translateX(20px); }

/* Dialog */
.dialog-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.45); display: flex; align-items: center; justify-content: center; z-index: 200; }
.dialog { background: var(--bg-white); border-radius: 16px; padding: 24px; width: 280px; text-align: center; }
.dialog-title { font-size: 17px; font-weight: 600; margin-bottom: 12px; }
.dialog-input { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: 12px; padding: 0 14px; font-size: 15px; font-family: var(--font); outline: none; margin-bottom: 16px; box-sizing: border-box; }
.dialog-input:focus { border-color: var(--blue); }
.dialog-desc { font-size: 14px; color: var(--text-secondary); margin-bottom: 16px; }
.dialog-actions { display: flex; gap: 12px; }
.dialog-btn { flex: 1; height: 44px; border: none; border-radius: 12px; font-size: 15px; font-weight: 500; cursor: pointer; }
.dialog-btn:active { opacity: 0.8; }
.dialog-btn.cancel { background: var(--border); color: var(--text-primary); }
.dialog-btn.confirm { background: var(--blue); color: white; }
.dialog-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.toast {
  position: fixed;
  bottom: 80px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0,0,0,0.78);
  color: white;
  padding: 10px 22px;
  border-radius: 20px;
  font-size: 14px;
  z-index: 300;
  pointer-events: none;
}
</style>
