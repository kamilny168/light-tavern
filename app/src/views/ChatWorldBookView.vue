<template>
  <div class="chat-wb-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-title">{{ charName }} 世界书</div>
      <button class="save-btn" @click="save">保存</button>
    </div>

    <div class="content">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
      </div>

      <template v-else>
        <div v-if="entries.length === 0" class="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
          <div class="empty-title">暂无世界书条目</div>
          <div class="empty-desc">点击下方按钮添加</div>
        </div>

        <div v-for="(entry, idx) in entries" :key="idx" class="entry-card">
          <div class="entry-header" @click="entry._open = !entry._open">
            <div class="entry-keywords">
              <template v-if="entry.key && entry.key.length > 0">
                <span v-for="k in entry.key.slice(0, 3)" :key="k" class="keyword-tag">{{ k }}</span>
                <span v-if="entry.key.length > 3" class="keyword-tag more">+{{ entry.key.length - 3 }}</span>
              </template>
              <span v-else class="keyword-tag label">{{ entry.comment || '无备注' }}</span>
            </div>
            <div class="entry-badges">
              <span v-if="entry.constant" class="badge-constant">常驻</span>
              <label class="entry-toggle" @click.stop>
                <input type="checkbox" :checked="!entry.disable" @change="entry.disable = !$event.target.checked" />
                <span class="entry-toggle-slider"></span>
              </label>
              <svg class="entry-arrow" :class="{ open: entry._open }" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </div>
            <button class="entry-del" @click.stop="removeEntry(idx)" title="删除">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div v-if="entry._open" class="entry-body">
            <div class="field">
              <label class="field-label">主关键词（逗号分隔）</label>
              <input :value="(entry.key || []).join(', ')" class="field-input" placeholder="关键词1, 关关键词2"
                @input="entry.key = ($event.target as HTMLInputElement).value.split(/[,，]/).map(s => s.trim()).filter(Boolean)" />
            </div>
            <div class="field">
              <label class="field-label">次关键词（逗号分隔）</label>
              <input :value="(entry.keysecondary || []).join(', ')" class="field-input" placeholder="次关键词1, 次关键词2"
                @input="entry.keysecondary = ($event.target as HTMLInputElement).value.split(/[,，]/).map(s => s.trim()).filter(Boolean)" />
            </div>
            <div class="field">
              <label class="field-label">备注</label>
              <input v-model="entry.comment" class="field-input" placeholder="条目备注（可选）" />
            </div>
            <div class="field">
              <label class="field-label">内容</label>
              <textarea v-model="entry.content" class="field-textarea" rows="4" placeholder="注入到 prompt 的内容"></textarea>
            </div>
            <div class="field-row">
              <label class="field-check"><input type="checkbox" v-model="entry.constant" /> 常驻</label>
              <label class="field-check"><input type="checkbox" v-model="entry.selective" /> 选择性</label>
            </div>
            <div class="field-row" v-if="entry.selective">
              <label class="field-label" style="margin:0">逻辑</label>
              <select v-model="entry.selectiveLogic" class="field-select">
                <option :value="0">AND（主+次）</option>
                <option :value="1">AND NOT（主且无次）</option>
                <option :value="2">NOT AND（无主且有次）</option>
              </select>
            </div>
            <div class="field-row">
              <div class="field-half">
                <label class="field-label">位置</label>
                <select v-model="entry.position" class="field-select">
                  <option :value="0">Prompt 前</option>
                  <option :value="1">Prompt 后</option>
                </select>
              </div>
              <div class="field-half">
                <label class="field-label">顺序</label>
                <input v-model.number="entry.order" type="number" class="field-input" min="0" max="9999" />
              </div>
            </div>
            <div class="field-row">
              <div class="field-half">
                <label class="field-label">概率 (%)</label>
                <input v-model.number="entry.probability" type="number" class="field-input" min="0" max="100" />
              </div>
              <div class="field-half">
                <label class="field-label">扫描深度</label>
                <input v-model.number="entry.depth" type="number" class="field-input" min="0" max="10" />
              </div>
            </div>
            <div class="field-row">
              <label class="field-check"><input type="checkbox" v-model="entry.caseSensitive" /> 大小写</label>
              <label class="field-check"><input type="checkbox" v-model="entry.matchWholeWords" /> 全词</label>
              <label class="field-check"><input type="checkbox" v-model="entry.useRegex" /> 正则</label>
            </div>
          </div>
        </div>

        <button class="add-btn" @click="addEntry">+ 添加条目</button>
      </template>
    </div>

    <div v-if="showSaved" class="toast">已保存</div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useApi } from '../composables/useApi'

const router = useRouter()
const route = useRoute()
const api = useApi()

const conversationId = route.params.conversationId as string
const charName = ref('')
const characterId = ref('')
const entries = ref<any[]>([])
const loading = ref(true)
const showSaved = ref(false)

onMounted(async () => {
  try {
    const conv = await api.getConversation(conversationId) as any
    characterId.value = conv.character_id
    charName.value = conv.character_name || conv.title || '角色'

    if (!characterId.value) return

    const char = await api.getCharacter(characterId.value) as any
    if (char.character_book) {
      try {
        const book = typeof char.character_book === 'string' ? JSON.parse(char.character_book) : char.character_book
        const rawEntries = book?.entries || {}
        const list = Array.isArray(rawEntries) ? rawEntries : Object.values(rawEntries)
        entries.value = list.map((e: any) => normalizeEntry(e))
      } catch { /* ignore */ }
    }
  } catch (err) {
    console.error('Failed to load character world book:', err)
  } finally {
    loading.value = false
  }
})

// 兼容 SillyTavern 格式和内部格式
function normalizeEntry(e: any): any {
  // SillyTavern: keys (array), secondary_keys, insertion_order, position (string), enabled (bool)
  // 内部: key, keysecondary, order, position (number 0/1), disable (bool)
  const keys = e.key || e.keys || []
  const keysecondary = e.keysecondary || e.secondary_keys || []
  const order = e.order ?? e.insertion_order ?? 100
  let position = e.position ?? 0
  if (typeof position === 'string') {
    position = position === 'after_char' ? 1 : 0
  }
  const disable = e.disable ?? !(e.enabled ?? true)
  const ext = e.extensions || {}

  return {
    uid: e.uid ?? e.id ?? Date.now(),
    key: Array.isArray(keys) ? keys : [],
    keysecondary: Array.isArray(keysecondary) ? keysecondary : [],
    comment: e.comment || '',
    content: e.content || '',
    constant: e.constant ?? false,
    selective: e.selective ?? false,
    selectiveLogic: e.selectiveLogic ?? ext.selectiveLogic ?? 0,
    order,
    position,
    probability: e.probability ?? ext.probability ?? 100,
    depth: e.depth ?? ext.depth ?? 0,
    caseSensitive: e.caseSensitive ?? ext.case_sensitive ?? false,
    matchWholeWords: e.matchWholeWords ?? ext.match_whole_words ?? false,
    useRegex: e.use_regex ?? false,
    disable,
    _open: false
  }
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/')
}

function addEntry() {
  entries.value.push({
    uid: Date.now(),
    key: [],
    keysecondary: [],
    comment: '',
    content: '',
    constant: false,
    selective: false,
    selectiveLogic: 0,
    order: 100,
    position: 0,
    probability: 100,
    depth: 0,
    caseSensitive: false,
    matchWholeWords: false,
    useRegex: false,
    disable: false,
    _open: true
  })
}

function removeEntry(index: number) {
  entries.value.splice(index, 1)
}

async function save() {
  if (!characterId.value) return

  const bookEntries: Record<number, any> = {}
  entries.value.forEach((e, idx) => {
    bookEntries[idx] = {
      uid: e.uid,
      key: e.key,
      keysecondary: e.keysecondary,
      comment: e.comment,
      content: e.content,
      constant: e.constant,
      selective: e.selective,
      selectiveLogic: e.selectiveLogic,
      order: e.order,
      position: e.position,
      probability: e.probability,
      depth: e.depth,
      caseSensitive: e.caseSensitive,
      matchWholeWords: e.matchWholeWords,
      useRegex: e.useRegex,
      disable: e.disable
    }
  })

  const characterBook = entries.value.length > 0 ? {
    name: charName.value + '的世界书',
    description: '',
    scan_depth: 4,
    token_budget: 500,
    recursive_scanning: false,
    extensions: {},
    entries: bookEntries
  } : null

  try {
    await api.updateCharacterWorldBook(characterId.value, characterBook)
    showSaved.value = true
    setTimeout(() => { showSaved.value = false }, 1500)
  } catch (err) {
    console.error('Failed to save world book:', err)
  }
}
</script>

<style scoped>
.chat-wb-page { height: 100vh; display: flex; flex-direction: column; background: var(--bg); position: relative; }
.top-bar { height: 52px; display: flex; align-items: center; padding: 0 12px; flex-shrink: 0; background: var(--bg-white); border-bottom: 1px solid var(--border); }
.top-bar-back { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 10px; }
.top-bar-back:active { background: var(--border); }
.top-bar-title { flex: 1; font-size: 17px; font-weight: 600; }
.save-btn { height: 34px; padding: 0 16px; border: none; background: var(--blue); color: white; border-radius: 17px; font-size: 14px; font-weight: 500; cursor: pointer; }
.save-btn:active { opacity: 0.8; }

.content { flex: 1; overflow-y: auto; padding: 12px; }

.loading-state { height: 100%; display: flex; align-items: center; justify-content: center; }
.spinner { width: 32px; height: 32px; border: 3px solid var(--border); border-top-color: var(--blue); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.empty-state { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.empty-title { font-size: 18px; font-weight: 500; margin-top: 16px; margin-bottom: 8px; }
.empty-desc { font-size: 14px; color: var(--text-muted); }

.entry-card { background: var(--bg-white); border-radius: 12px; margin-bottom: 8px; overflow: hidden; border: 1px solid var(--border); }
.entry-header { display: flex; align-items: center; gap: 8px; padding: 12px 14px; cursor: pointer; }
.entry-header:active { background: #f9f9f9; }
.entry-keywords { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; min-width: 0; }
.keyword-tag { padding: 2px 8px; background: #e3f2fd; color: var(--blue); border-radius: 8px; font-size: 12px; }
.keyword-tag.more { background: var(--border); color: var(--text-muted); }
.keyword-tag.empty { background: var(--border); color: var(--text-muted); font-style: italic; }
.keyword-tag.label { background: var(--border); color: var(--text-secondary); font-style: normal; }
.entry-badges { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.badge-constant { font-size: 11px; color: var(--green); background: #e8f5e9; padding: 2px 6px; border-radius: 4px; }
.entry-toggle { position: relative; display: inline-block; width: 38px; height: 22px; cursor: pointer; flex-shrink: 0; }
.entry-toggle input { opacity: 0; width: 0; height: 0; }
.entry-toggle-slider { position: absolute; inset: 0; background: #ccc; border-radius: 11px; transition: 0.2s; }
.entry-toggle-slider::before { content: ''; position: absolute; height: 16px; width: 16px; left: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.2s; }
.entry-toggle input:checked + .entry-toggle-slider { background: var(--blue); }
.entry-toggle input:checked + .entry-toggle-slider::before { transform: translateX(16px); }
.entry-arrow { color: var(--text-muted); transition: transform 0.2s; }
.entry-arrow.open { transform: rotate(180deg); }
.entry-del { width: 28px; height: 28px; border: none; background: transparent; border-radius: 6px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--text-muted); flex-shrink: 0; }
.entry-del:active { color: var(--red); background: rgba(229,57,53,0.1); }

.entry-body { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--border); padding-top: 12px; }
.field { display: flex; flex-direction: column; gap: 4px; }
.field-label { font-size: 13px; color: var(--text-secondary); }
.field-input { height: 38px; border: 1px solid var(--border); border-radius: 8px; padding: 0 10px; font-size: 14px; font-family: var(--font); outline: none; }
.field-input:focus { border-color: var(--blue); }
.field-textarea { border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; font-size: 14px; font-family: var(--font); outline: none; resize: vertical; min-height: 50px; line-height: 1.5; }
.field-textarea:focus { border-color: var(--blue); }
.field-select { height: 38px; border: 1px solid var(--border); border-radius: 8px; padding: 0 8px; font-size: 14px; font-family: var(--font); outline: none; background: var(--bg-white); }
.field-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.field-half { flex: 1; min-width: 100px; display: flex; flex-direction: column; gap: 4px; }
.field-check { font-size: 13px; color: var(--text-secondary); display: flex; align-items: center; gap: 4px; cursor: pointer; white-space: nowrap; }
.field-check input { margin: 0; }

.add-btn { width: 100%; height: 44px; border: 2px dashed var(--border); background: transparent; border-radius: 12px; font-size: 15px; color: var(--text-muted); cursor: pointer; margin-top: 8px; }
.add-btn:active { background: var(--border); color: var(--blue); border-color: var(--blue); }

.toast { position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.8); color: white; padding: 8px 20px; border-radius: 20px; font-size: 14px; z-index: 300; animation: fadeInOut 1.5s; }
@keyframes fadeInOut { 0% { opacity: 0; } 10% { opacity: 1; } 80% { opacity: 1; } 100% { opacity: 0; } }
</style>
