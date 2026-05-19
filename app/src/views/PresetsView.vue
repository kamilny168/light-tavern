<template>
  <div class="presets-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-title" @click="showPresetListSheet">
        <span>预设 - {{ currentPreset?.name || '加载中...' }}</span>
        <span v-if="isModified" class="modified-dot"></span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="opacity:0.4"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
      <div class="top-bar-actions">
        <div class="top-bar-btn" @click="showImportSheet = true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </div>
        <div class="top-bar-btn" @click.stop="toggleMoreMenu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
        </div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="tab-bar">
      <div class="tab-item" :class="{ active: currentTab === 'params' }" @click="currentTab = 'params'">模型参数</div>
      <div class="tab-item" :class="{ active: currentTab === 'prompts' }" @click="currentTab = 'prompts'">Prompts</div>
    </div>

    <!-- Content -->
    <div class="content">
      <!-- Params Tab -->
      <template v-if="currentTab === 'params'">
        <div class="section-label">生成参数</div>
        <div class="param-card" v-for="p in generationParams" :key="p.key">
          <div class="param-row">
            <span class="param-label">{{ p.label }}</span>
            <span class="param-value">{{ formatParamValue(p) }}</span>
          </div>
          <input type="range" class="param-slider"
            :min="p.sliderMin" :max="p.sliderMax" :step="p.step"
            :value="getSliderValue(p)"
            @input="onSliderInput(p, $event)" />
        </div>
        <div class="section-label">上下文与输出</div>
        <div class="param-card" v-for="p in contextParams" :key="p.key">
          <div class="param-row">
            <span class="param-label">{{ p.label }}</span>
            <span class="param-value">{{ formatParamValue(p) }}</span>
          </div>
          <input type="range" class="param-slider"
            :min="p.sliderMin" :max="p.sliderMax" :step="p.step"
            :value="getSliderValue(p)"
            @input="onSliderInput(p, $event)" />
        </div>
      </template>

      <!-- Prompts Tab -->
      <template v-if="currentTab === 'prompts'">
        <div class="section-label">系统指令 ({{ enabledPrompts.length }})</div>
        <div v-for="(p, idx) in enabledPrompts" :key="p.id || idx" class="prompt-card" :class="{ expanded: expandedPrompt === p.id }">
          <div class="prompt-header" @click="toggleExpand(p.id)">
            <div class="prompt-toggle on" @click.stop="toggleEnabled(idx, true)"></div>
            <div class="prompt-info">
              <div class="prompt-name">{{ p.name }}</div>
              <div class="prompt-meta">
                <span class="prompt-badge" :class="p.role">{{ roleLabel(p.role) }}</span>
                <span v-if="p.marker" class="prompt-badge marker">Marker</span>
              </div>
            </div>
            <div class="prompt-arrow">&#9660;</div>
          </div>
          <div class="prompt-content">
            <div class="prompt-body">
              <div v-if="p.content" class="prompt-text">{{ p.content }}</div>
              <div v-else style="padding:12px 0;color:var(--text-muted);font-size:12px">内容由系统自动填充</div>
              <div v-if="!p.marker" class="prompt-edit-btn" @click.stop="openEditPrompt(p)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                编辑内容
              </div>
            </div>
          </div>
        </div>

        <div class="section-label">可开关指令 ({{ disabledPrompts.length }})</div>
        <div v-for="(p, idx) in disabledPrompts" :key="p.id || idx" class="prompt-card" :class="{ expanded: expandedPrompt === p.id }">
          <div class="prompt-header" @click="toggleExpand(p.id)">
            <div class="prompt-toggle" @click.stop="toggleEnabled(idx, false)"></div>
            <div class="prompt-info">
              <div class="prompt-name">{{ p.name }}</div>
              <div class="prompt-meta">
                <span class="prompt-badge" :class="p.role">{{ roleLabel(p.role) }}</span>
              </div>
            </div>
            <div class="prompt-arrow">&#9660;</div>
          </div>
          <div class="prompt-content">
            <div class="prompt-body">
              <div v-if="p.content" class="prompt-text">{{ p.content }}</div>
              <div v-else style="padding:12px 0;color:var(--text-muted);font-size:12px">内容由系统自动填充</div>
              <div class="prompt-edit-btn" @click.stop="openEditPrompt(p)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                编辑内容
              </div>
            </div>
          </div>
        </div>

        <div class="section-label">系统占位符 ({{ markerPrompts.length }})</div>
        <div v-for="p in markerPrompts" :key="p.id" class="prompt-card" :class="{ expanded: expandedPrompt === p.id }">
          <div class="prompt-header" @click="toggleExpand(p.id)">
            <div class="prompt-toggle"></div>
            <div class="prompt-info">
              <div class="prompt-name">{{ p.name }}</div>
              <div class="prompt-meta">
                <span class="prompt-badge" :class="p.role">{{ roleLabel(p.role) }}</span>
                <span class="prompt-badge marker">Marker</span>
              </div>
            </div>
            <div class="prompt-arrow">&#9660;</div>
          </div>
          <div class="prompt-content">
            <div class="prompt-body">
              <div v-if="p.content" class="prompt-text">{{ p.content }}</div>
              <div v-else style="padding:12px 0;color:var(--text-muted);font-size:12px">内容由系统自动填充</div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- More Menu -->
    <div v-if="showMoreMenu" class="more-menu" @click.stop>
      <div class="more-menu-item" @click="doSave(); showMoreMenu = false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
        保存
      </div>
      <div class="more-menu-item" @click="openSaveAs(); showMoreMenu = false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>
        另存为
      </div>
      <div class="more-menu-item" @click="doExport(); showMoreMenu = false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        导出 JSON
      </div>
      <div class="more-menu-divider"></div>
      <div v-if="!currentPreset?.is_builtin" class="more-menu-item danger" @click="openDeleteConfirm(); showMoreMenu = false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        删除预设
      </div>
    </div>

    <!-- Bottom Sheet Overlay (shared) -->
    <div v-if="showPresetList || showImportSheet || showEditPromptSheet || showSaveAsSheet" class="bottom-sheet-overlay" @click="closeAllSheets"></div>

    <!-- Preset List Sheet -->
    <div v-if="showPresetList" class="bottom-sheet-wrapper show">
      <div class="bottom-sheet" @click.stop style="max-height:75%">
        <div class="sheet-header">
          <div class="sheet-title">切换预设</div>
          <div class="sheet-close" @click="showPresetList = false">&times;</div>
        </div>
        <div class="sheet-body" style="padding:0">
          <div v-for="p in presets" :key="p.id" class="preset-item" :class="{ current: p.id === currentPresetId }" @click="switchPreset(p)">
            <div class="preset-item-icon">{{ p.is_builtin ? '⚙️' : '📋' }}</div>
            <div class="preset-item-info">
              <div class="preset-item-name">
                {{ p.name }}
                <span v-if="p.is_builtin" class="preset-tag">内置</span>
              </div>
              <div class="preset-item-meta">{{ getPrompts(p).length }} 个 Prompt</div>
            </div>
            <div v-if="p.id === currentPresetId" class="preset-item-check">✓</div>
            <div v-if="!p.is_builtin" class="preset-item-del" @click.stop="confirmDeletePreset(p)">&times;</div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:10px;border-top:1px solid var(--border)">
          <div class="sheet-btn secondary" style="flex:1" @click="doCreateEmpty">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:4px;vertical-align:-2px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            新建
          </div>
          <div class="sheet-btn secondary" style="flex:1" @click="showPresetList = false; showImportSheet = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right:4px;vertical-align:-2px"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            导入
          </div>
        </div>
      </div>
    </div>

    <!-- Import Sheet -->
    <div v-if="showImportSheet" class="bottom-sheet-wrapper show">
      <div class="bottom-sheet" @click.stop>
        <div class="sheet-header">
          <div class="sheet-title">导入预设</div>
          <div class="sheet-close" @click="showImportSheet = false">&times;</div>
        </div>
        <div class="sheet-body">
          <div class="import-drop-zone" @click="$refs.importFileInput?.click()"
            @dragover.prevent="$event.currentTarget.style.borderColor='var(--blue)'"
            @dragleave="$event.currentTarget.style.borderColor=''"
            @drop.prevent="$event.currentTarget.style.borderColor=''; handleImportFile($event.dataTransfer.files[0])">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color:var(--blue);margin-bottom:12px">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <div style="font-size:15px;font-weight:500;margin-bottom:4px">选择预设文件</div>
            <div style="font-size:13px;color:var(--text-muted)">支持 SillyTavern 预设 JSON 格式</div>
            <div v-if="importFileName" style="font-size:13px;color:var(--blue);margin-top:8px">{{ importFileName }}</div>
          </div>
          <input ref="importFileInput" type="file" accept=".json" style="display:none" @change="handleImportFile($event.target.files[0])" />
          <div style="margin-bottom:16px">
            <label style="display:block;font-size:14px;font-weight:500;color:var(--text-secondary);margin-bottom:6px">预设名称</label>
            <input type="text" v-model="importName" class="form-input" placeholder="输入预设名称" />
          </div>
          <div class="sheet-actions">
            <div class="sheet-btn secondary" @click="showImportSheet = false">取消</div>
            <div class="sheet-btn primary" @click="doImport">导入</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit Prompt Sheet -->
    <div v-if="showEditPromptSheet" class="bottom-sheet-wrapper show">
      <div class="bottom-sheet" @click.stop style="max-height:85%">
        <div class="sheet-header">
          <div class="sheet-title">{{ editingPrompt?.name || '编辑 Prompt' }}</div>
          <div class="sheet-close" @click="showEditPromptSheet = false">&times;</div>
        </div>
        <div class="sheet-body">
          <textarea v-model="editPromptContent"></textarea>
          <div class="sheet-actions">
            <div class="sheet-btn secondary" @click="showEditPromptSheet = false">取消</div>
            <div class="sheet-btn primary" @click="savePromptContent">保存</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Save As Sheet -->
    <div v-if="showSaveAsSheet" class="bottom-sheet-wrapper show">
      <div class="bottom-sheet" @click.stop>
        <div class="sheet-header">
          <div class="sheet-title">另存为新预设</div>
          <div class="sheet-close" @click="showSaveAsSheet = false">&times;</div>
        </div>
        <div class="sheet-body">
          <input class="save-as-input" v-model="saveAsName" placeholder="输入预设名称" />
          <div class="sheet-actions">
            <div class="sheet-btn secondary" @click="showSaveAsSheet = false">取消</div>
            <div class="sheet-btn primary" @click="doSaveAs">保存</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Confirm Dialog -->
    <div v-if="showConfirm" class="confirm-overlay" @click="showConfirm = false">
      <div class="confirm-box" @click.stop>
        <div class="confirm-title">{{ confirmTitle }}</div>
        <div class="confirm-msg">{{ confirmMsg }}</div>
        <div class="confirm-actions">
          <div class="confirm-btn cancel" @click="showConfirm = false">取消</div>
          <div class="confirm-btn danger" @click="confirmAction">删除</div>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useRouter } from 'vue-router'
import { useApi } from '../composables/useApi'

const router = useRouter()
const api = useApi()

// State
const presets = ref<any[]>([])
const currentPresetId = ref<string>('')
const currentTab = ref<'params' | 'prompts'>('params')
const isModified = ref(false)
const expandedPrompt = ref<string | null>(null)

// Sheets
const showPresetList = ref(false)
const showImportSheet = ref(false)
const showEditPromptSheet = ref(false)
const showSaveAsSheet = ref(false)
const showMoreMenu = ref(false)

// Import
const importFileName = ref('')
const importName = ref('')
const importData = ref<any>(null)
const importFileInput = ref<HTMLInputElement | null>(null)

// Edit Prompt
const editingPrompt = ref<any>(null)
const editPromptContent = ref('')

// Save As
const saveAsName = ref('')

// Confirm
const showConfirm = ref(false)
const confirmTitle = ref('')
const confirmMsg = ref('')
const confirmAction = ref(() => {})
const pendingDeleteId = ref('')

// Toast
const toast = ref('')

// Param definitions
const generationParams = [
  { key: 'temperature', label: 'Temperature', sliderMin: 0, sliderMax: 200, step: 1, decimals: 2, divisor: 100 },
  { key: 'top_p', label: 'Top P', sliderMin: 0, sliderMax: 100, step: 1, decimals: 2, divisor: 100 },
  { key: 'top_k', label: 'Top K', sliderMin: 0, sliderMax: 200, step: 1, decimals: 0, divisor: 1 },
  { key: 'min_p', label: 'Min P', sliderMin: 0, sliderMax: 100, step: 1, decimals: 2, divisor: 100 },
  { key: 'frequency_penalty', label: 'Frequency Penalty', sliderMin: 0, sliderMax: 200, step: 1, decimals: 2, divisor: 100 },
  { key: 'presence_penalty', label: 'Presence Penalty', sliderMin: 0, sliderMax: 200, step: 1, decimals: 2, divisor: 100 },
  { key: 'repetition_penalty', label: 'Repetition Penalty', sliderMin: 100, sliderMax: 200, step: 1, decimals: 2, divisor: 100 },
]

const contextParams = [
  { key: 'max_context', label: 'Max Context', sliderMin: 1000, sliderMax: 2000000, step: 1000, decimals: 0, divisor: 1, format: (v: number) => (v / 1000).toFixed(0) + 'K' },
  { key: 'max_tokens', label: 'Max Tokens', sliderMin: 64, sliderMax: 128000, step: 64, decimals: 0, divisor: 1 },
]

const allParams = [...generationParams, ...contextParams]

const DEFAULT_PARAMS = {
  temperature: 1, frequency_penalty: 0, presence_penalty: 0,
  top_p: 1, top_k: 0, min_p: 0,
  repetition_penalty: 1, max_context: 2000000, max_tokens: 4096, stream: true
}

// Computed
const currentPreset = computed(() => presets.value.find(p => p.id === currentPresetId.value))

const enabledPrompts = computed(() => {
  const prompts = getPrompts(currentPreset.value)
  return prompts.filter(p => !p.marker && p.enabled)
})

const disabledPrompts = computed(() => {
  const prompts = getPrompts(currentPreset.value)
  return prompts.filter(p => !p.marker && !p.enabled)
})

const markerPrompts = computed(() => {
  const prompts = getPrompts(currentPreset.value)
  return prompts.filter(p => p.marker)
})

// Helpers
function getPrompts(preset: any): any[] {
  if (!preset) return []
  try {
    const raw = preset.prompts
    return typeof raw === 'string' ? JSON.parse(raw) : (raw || [])
  } catch { return [] }
}

function getParams(preset: any): Record<string, any> {
  if (!preset) return { ...DEFAULT_PARAMS }
  try {
    const raw = preset.params
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : (raw || {})
    return { ...DEFAULT_PARAMS, ...parsed }
  } catch { return { ...DEFAULT_PARAMS } }
}

function setPrompts(preset: any, prompts: any[]) {
  if (!preset) return
  preset.prompts = JSON.stringify(prompts)
}

function setParams(preset: any, params: Record<string, any>) {
  if (!preset) return
  preset.params = JSON.stringify(params)
}

function getSliderValue(p: any): number {
  const params = getParams(currentPreset.value)
  const val = params[p.key] ?? 0
  return val * p.divisor
}

function formatParamValue(p: any): string {
  const params = getParams(currentPreset.value)
  const val = params[p.key] ?? 0
  if (p.format) return p.format(val)
  return val.toFixed(p.decimals)
}

function roleLabel(role: string): string {
  if (role === 'system') return 'System'
  if (role === 'user') return 'User'
  return 'Assistant'
}

// Slider input
function onSliderInput(p: any, event: Event) {
  const target = event.target as HTMLInputElement
  const rawVal = parseFloat(target.value)
  const actualVal = rawVal / p.divisor
  const params = getParams(currentPreset.value)
  params[p.key] = actualVal
  setParams(currentPreset.value, params)
  isModified.value = true
}

// Prompt interactions
function toggleExpand(id: string) {
  expandedPrompt.value = expandedPrompt.value === id ? null : id
}

function toggleEnabled(idx: number, currentlyEnabled: boolean) {
  const prompts = getPrompts(currentPreset.value)
  const nonMarker = prompts.filter((p: any) => !p.marker)
  const target = currentlyEnabled ? nonMarker.filter((p: any) => p.enabled)[idx] : nonMarker.filter((p: any) => !p.enabled)[idx]
  if (target) {
    target.enabled = !target.enabled
    setPrompts(currentPreset.value, prompts)
    isModified.value = true
  }
}

function openEditPrompt(prompt: any) {
  editingPrompt.value = prompt
  editPromptContent.value = prompt.content || ''
  showEditPromptSheet.value = true
}

function savePromptContent() {
  if (!editingPrompt.value) return
  const prompts = getPrompts(currentPreset.value)
  const p = prompts.find((x: any) => x.id === editingPrompt.value.id)
  if (p) {
    p.content = editPromptContent.value
    setPrompts(currentPreset.value, prompts)
    isModified.value = true
  }
  showEditPromptSheet.value = false
}

// Sheet management
function closeAllSheets() {
  showPresetList.value = false
  showImportSheet.value = false
  showEditPromptSheet.value = false
  showSaveAsSheet.value = false
}

function showPresetListSheet() {
  showMoreMenu.value = false
  showPresetList.value = true
}

function toggleMoreMenu() {
  showMoreMenu.value = !showMoreMenu.value
}

// Preset list
function switchPreset(preset: any) {
  if (isModified.value) {
    if (!confirm('当前预设有未保存的修改，切换后将丢失。确定切换吗？')) return
  }
  currentPresetId.value = preset.id
  localStorage.setItem('lastPresetId', preset.id)
  isModified.value = false
  expandedPrompt.value = null
  showPresetList.value = false
}

// Save
async function doSave() {
  if (!currentPreset.value) return
  try {
    await api.updatePreset(currentPreset.value.id, {
      name: currentPreset.value.name,
      params: getParams(currentPreset.value),
      prompts: getPrompts(currentPreset.value)
    })
    isModified.value = false
    showToast('已保存')
  } catch (err) {
    console.error('Save failed:', err)
    showToast('保存失败')
  }
}

// Save As
function openSaveAs() {
  saveAsName.value = (currentPreset.value?.name || '预设') + ' 副本'
  showSaveAsSheet.value = true
}

async function doSaveAs() {
  if (!saveAsName.value.trim()) { showToast('请输入名称'); return }
  try {
    const result = await api.createPreset({
      name: saveAsName.value.trim(),
      params: getParams(currentPreset.value),
      prompts: getPrompts(currentPreset.value)
    }) as any
    presets.value = await api.getPresets() as any[]
    currentPresetId.value = result.id
    isModified.value = false
    showSaveAsSheet.value = false
    showToast('已另存为')
  } catch (err) {
    console.error('Save as failed:', err)
    showToast('保存失败')
  }
}

// Create empty
async function doCreateEmpty() {
  try {
    const result = await api.createPreset({ name: '新建预设' }) as any
    presets.value = await api.getPresets() as any[]
    currentPresetId.value = result.id
    isModified.value = false
    expandedPrompt.value = null
    showPresetList.value = false
  } catch (err) {
    console.error('Create failed:', err)
  }
}

// Export
function doExport() {
  if (!currentPreset.value) return
  const params = getParams(currentPreset.value)
  const prompts = getPrompts(currentPreset.value)
  const exportData = {
    name: currentPreset.value.name,
    temperature: params.temperature,
    frequency_penalty: params.frequency_penalty,
    presence_penalty: params.presence_penalty,
    top_p: params.top_p,
    top_k: params.top_k,
    min_p: params.min_p,
    repetition_penalty: params.repetition_penalty,
    max_context: params.max_context,
    max_tokens: params.max_tokens,
    stream: params.stream,
    prompts: prompts.map((p: any) => ({
      name: p.name, role: p.role, content: p.content,
      marker: p.marker, enabled: p.enabled,
      injection_position: p.injection_position,
      injection_depth: p.injection_depth,
      forbid_overrides: p.forbid_overrides || false,
      injection_order: p.injection_order || 100
    }))
  }
  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = (currentPreset.value.name || 'preset') + '.json'
  a.click()
  URL.revokeObjectURL(url)
  showToast('已导出')
}

// Delete
function confirmDeletePreset(preset: any) {
  pendingDeleteId.value = preset.id
  confirmTitle.value = '确认删除'
  confirmMsg.value = `确定要删除预设「${preset.name}」吗？此操作不可撤销。`
  confirmAction.value = async () => {
    try {
      await api.deletePreset(pendingDeleteId.value)
      presets.value = presets.value.filter(p => p.id !== pendingDeleteId.value)
      if (currentPresetId.value === pendingDeleteId.value) {
        currentPresetId.value = presets.value[0]?.id || ''
        isModified.value = false
        expandedPrompt.value = null
      }
      showConfirm.value = false
      showToast('已删除')
    } catch (err) {
      console.error('Delete failed:', err)
      showToast('删除失败')
    }
  }
  showConfirm.value = true
}

function openDeleteConfirm() {
  if (!currentPreset.value || currentPreset.value.is_builtin) return
  confirmDeletePreset(currentPreset.value)
}

// Import
function handleImportFile(file: File) {
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target?.result as string)
      importData.value = data
      importFileName.value = file.name
      importName.value = data.name || data.preset_name || file.name.replace('.json', '')
    } catch (err: any) {
      showToast('解析失败: ' + err.message)
    }
  }
  reader.readAsText(file)
}

async function doImport() {
  if (!importData.value) { showToast('请先选择文件'); return }
  if (!importName.value.trim()) { showToast('请输入名称'); return }
  try {
    await api.importPreset(importName.value.trim(), importData.value)
    presets.value = await api.getPresets() as any[]
    showImportSheet.value = false
    importFileName.value = ''
    importName.value = ''
    importData.value = null
    showToast('导入成功')
  } catch (err: any) {
    showToast('导入失败: ' + (err.message || '未知错误'))
  }
}

// Toast
function showToast(msg: string) {
  toast.value = msg
  setTimeout(() => { toast.value = '' }, 1500)
}

// Close more menu on outside click
function onDocClick() {
  showMoreMenu.value = false
}

// Navigation
function goBack() { router.replace('/') }

// Init
onMounted(async () => {
  document.addEventListener('click', onDocClick)
  try {
    presets.value = await api.getPresets() as any[]
    if (presets.value.length > 0) {
      const savedId = localStorage.getItem('lastPresetId')
      currentPresetId.value = (savedId && presets.value.find(p => p.id === savedId))
        ? savedId
        : presets.value[0].id
    }
  } catch (err) {
    console.error('Failed to load presets:', err)
  }
})

onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
})

// 离开页面前自动保存
onBeforeRouteLeave(async () => {
  if (isModified.value && currentPreset.value && !currentPreset.value.is_builtin) {
    try {
      await api.updatePreset(currentPreset.value.id, {
        name: currentPreset.value.name,
        params: getParams(currentPreset.value),
        prompts: getPrompts(currentPreset.value)
      })
      isModified.value = false
    } catch { /* ignore */ }
  }
})
</script>

<style scoped>
.presets-page { height: 100vh; display: flex; flex-direction: column; background: var(--bg); position: relative; }

/* Top Bar */
.top-bar { height: 52px; display: flex; align-items: center; padding: 0 12px; flex-shrink: 0; background: var(--bg-white); border-bottom: 1px solid var(--border); }
.top-bar-back { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 10px; }
.top-bar-back:active { background: var(--border); }
.top-bar-title { flex: 1; text-align: left; font-size: 17px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: flex-start; gap: 4px; }
.top-bar-title:active { opacity: 0.7; }
.modified-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--red); flex-shrink: 0; }
.top-bar-actions { display: flex; align-items: center; gap: 4px; }
.top-bar-btn { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 10px; }
.top-bar-btn:active { background: var(--border); }

/* Tabs */
.tab-bar { display: flex; padding: 0 16px; gap: 0; border-bottom: 1px solid var(--border); flex-shrink: 0; background: var(--bg-white); }
.tab-item { flex: 1; padding: 12px 0; text-align: center; font-size: 14px; font-weight: 500; color: var(--text-muted); cursor: pointer; position: relative; transition: color 0.2s; }
.tab-item.active { color: var(--blue); }
.tab-item.active::after { content: ''; position: absolute; bottom: 0; left: 20%; right: 20%; height: 2px; background: var(--blue); border-radius: 1px; }

/* Content */
.content { flex: 1; overflow-y: auto; padding: 8px 0; }
.content::-webkit-scrollbar { width: 0; }

/* Section */
.section-label { padding: 12px 20px 8px; font-size: 13px; color: var(--text-muted); font-weight: 500; }

/* Param Card */
.param-card { margin: 0 16px 8px; background: var(--bg-white); border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); padding: 14px 16px; }
.param-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.param-row:last-child { margin-bottom: 0; }
.param-label { font-size: 14px; color: var(--text-secondary); flex: 1; }
.param-value { font-size: 14px; font-weight: 500; color: var(--blue); min-width: 50px; text-align: right; }
.param-slider { width: 100%; -webkit-appearance: none; height: 4px; border-radius: 2px; background: var(--border); outline: none; margin-top: 8px; }
.param-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 50%; background: var(--blue); cursor: pointer; box-shadow: 0 1px 4px rgba(32,142,255,0.3); }

/* Prompt Card */
.prompt-card { margin: 0 16px 8px; background: var(--bg-white); border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); overflow: hidden; }
.prompt-header { display: flex; align-items: center; gap: 10px; padding: 12px 14px; cursor: pointer; transition: background 0.15s; }
.prompt-header:active { background: var(--border); }
.prompt-toggle { width: 36px; height: 22px; border-radius: 11px; background: var(--border); position: relative; cursor: pointer; transition: background 0.25s cubic-bezier(0.32, 0.72, 0, 1); flex-shrink: 0; }
.prompt-toggle.on { background: var(--green); }
.prompt-toggle::after { content: ''; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: white; transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1); box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
.prompt-toggle.on::after { transform: translateX(14px); }
.prompt-info { flex: 1; min-width: 0; }
.prompt-name { font-size: 14px; font-weight: 500; margin-bottom: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.prompt-meta { font-size: 11px; color: var(--text-muted); display: flex; gap: 8px; align-items: center; }
.prompt-badge { font-size: 10px; padding: 1px 6px; border-radius: 4px; }
.prompt-badge.marker { background: rgba(0,0,0,0.05); color: var(--text-muted); }
.prompt-badge.system { background: rgba(230,81,0,0.1); color: var(--orange); }
.prompt-badge.user { background: rgba(32,142,255,0.08); color: var(--blue); }
.prompt-badge.assistant { background: rgba(76,175,80,0.1); color: var(--green); }
.prompt-arrow { color: var(--text-muted); font-size: 12px; transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1); flex-shrink: 0; }
.prompt-card.expanded .prompt-arrow { transform: rotate(180deg); }
.prompt-content { max-height: 0; overflow: hidden; transition: max-height 0.35s cubic-bezier(0.32, 0.72, 0, 1); }
.prompt-card.expanded .prompt-content { max-height: 500px; }
.prompt-body { padding: 0 14px 14px; border-top: 1px solid var(--border); }
.prompt-text { font-size: 12px; color: var(--text-secondary); line-height: 1.6; white-space: pre-wrap; font-family: monospace; background: var(--border); border-radius: 8px; padding: 10px 12px; margin-top: 10px; max-height: 150px; overflow-y: auto; }
.prompt-text::-webkit-scrollbar { width: 4px; }
.prompt-text::-webkit-scrollbar-thumb { background: #ddd; border-radius: 2px; }
.prompt-edit-btn { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 8px; margin-top: 8px; border-radius: 8px; background: rgba(32,142,255,0.06); color: var(--blue); font-size: 13px; cursor: pointer; transition: background 0.15s; }
.prompt-edit-btn:active { background: rgba(32,142,255,0.12); }

/* More Menu */
.more-menu { position: absolute; top: 52px; right: 16px; z-index: 300; background: var(--bg-white); border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); min-width: 160px; overflow: hidden; }
.more-menu-item { display: flex; align-items: center; gap: 10px; padding: 13px 16px; font-size: 14px; cursor: pointer; transition: background 0.15s; }
.more-menu-item:active { background: var(--border); }
.more-menu-item.danger { color: var(--red); }
.more-menu-item svg { width: 18px; height: 18px; flex-shrink: 0; }
.more-menu-divider { height: 1px; background: var(--border); margin: 0; }

/* Bottom Sheet */
.bottom-sheet-overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.45); z-index: 200; }
.bottom-sheet-wrapper { position: absolute; inset: 0; z-index: 210; display: flex; align-items: flex-end; }
.bottom-sheet { width: 100%; max-height: 80%; background: var(--bg-white); border-radius: 16px 16px 0 0; display: flex; flex-direction: column; transform: translateY(0); transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1); }
.sheet-header { padding: 16px 20px 12px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
.sheet-title { font-size: 17px; font-weight: 600; }
.sheet-close { width: 32px; height: 32px; border-radius: 50%; background: var(--border); display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 16px; color: var(--text-secondary); }
.sheet-close:active { background: var(--border); }
.sheet-body { flex: 1; overflow-y: auto; padding: 16px 20px; display: flex; flex-direction: column; }
.sheet-body textarea { flex: 1; min-height: 200px; border: 1px solid var(--border); border-radius: 10px; padding: 12px; font-size: 14px; font-family: var(--font); color: var(--text-primary); background: var(--bg); resize: vertical; outline: none; }
.sheet-body textarea:focus { border-color: var(--blue); }
.sheet-actions { display: flex; gap: 10px; margin-top: 16px; }
.sheet-btn { flex: 1; padding: 12px; border-radius: 10px; font-size: 15px; font-weight: 500; text-align: center; cursor: pointer; transition: all 0.15s; }
.sheet-btn:active { opacity: 0.7; }
.sheet-btn.primary { background: var(--blue); color: white; }
.sheet-btn.secondary { background: var(--border); color: var(--text-primary); }

/* Preset List Item */
.preset-item { display: flex; align-items: center; gap: 12px; padding: 14px 16px; cursor: pointer; transition: background 0.15s; border-bottom: 1px solid var(--border); }
.preset-item:active { background: var(--border); }
.preset-item.current { background: rgba(32,142,255,0.05); }
.preset-item-icon { width: 36px; height: 36px; border-radius: 10px; background: var(--border); display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; }
.preset-item.current .preset-item-icon { background: rgba(32,142,255,0.1); }
.preset-item-info { flex: 1; min-width: 0; }
.preset-item-name { font-size: 15px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.preset-item-meta { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
.preset-item-check { color: var(--blue); font-size: 18px; flex-shrink: 0; }
.preset-item-del { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text-muted); font-size: 18px; cursor: pointer; }
.preset-item-del:active { background: var(--border); color: var(--red); }
.preset-tag { display: inline-block; font-size: 10px; padding: 1px 6px; border-radius: 4px; background: var(--border); color: var(--text-muted); margin-left: 6px; }

/* Import Drop Zone */
.import-drop-zone { border: 2px dashed var(--border); border-radius: 14px; padding: 32px 24px; text-align: center; margin-bottom: 16px; cursor: pointer; transition: border-color 0.2s; }
.import-drop-zone:active { border-color: var(--blue); }

/* Form Input */
.form-input { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: 10px; padding: 0 14px; font-size: 15px; font-family: var(--font); color: var(--text-primary); outline: none; box-sizing: border-box; }
.form-input:focus { border-color: var(--blue); }

/* Save As Input */
.save-as-input { width: 100%; height: 44px; border: 1px solid var(--border); border-radius: 10px; padding: 0 14px; font-size: 15px; font-family: var(--font); color: var(--text-primary); outline: none; margin-bottom: 16px; box-sizing: border-box; }
.save-as-input:focus { border-color: var(--blue); }

/* Confirm Dialog */
.confirm-overlay { position: absolute; inset: 0; z-index: 400; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.45); }
.confirm-box { background: var(--bg-white); border-radius: 16px; padding: 24px; width: 280px; text-align: center; }
.confirm-title { font-size: 16px; font-weight: 600; margin-bottom: 8px; }
.confirm-msg { font-size: 14px; color: var(--text-secondary); margin-bottom: 20px; line-height: 1.5; }
.confirm-actions { display: flex; gap: 10px; }
.confirm-btn { flex: 1; padding: 11px; border: none; border-radius: 10px; font-size: 14px; font-weight: 500; font-family: var(--font); cursor: pointer; }
.confirm-btn:active { opacity: 0.7; }
.confirm-btn.cancel { background: var(--border); color: var(--text-primary); }
.confirm-btn.danger { background: var(--red); color: white; }

/* Toast */
.toast { position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.8); color: white; padding: 8px 20px; border-radius: 20px; font-size: 14px; z-index: 500; animation: fadeInOut 1.5s; }
@keyframes fadeInOut { 0% { opacity: 0; } 10% { opacity: 1; } 80% { opacity: 1; } 100% { opacity: 0; } }
</style>
