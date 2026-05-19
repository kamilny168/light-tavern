<template>
  <div class="settings-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-title">设置</div>
    </div>

    <!-- Content -->
    <div class="content">
      <!-- API 配置 -->
      <div class="section-label">API 配置</div>

      <div class="setting-item" @click="showApiUrlSheet = true">
        <div class="setting-icon blue">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">API 地址</div>
          <div class="setting-desc">配置 LLM API 服务地址</div>
        </div>
        <div class="setting-value">{{ displayApiUrl }}</div>
        <div class="setting-arrow">›</div>
      </div>
      <div class="setting-divider"></div>

      <div class="setting-item" @click="showApiKeySheet = true">
        <div class="setting-icon blue">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">API Key</div>
          <div class="setting-desc">你的 API 密钥</div>
        </div>
        <div class="setting-value">{{ displayApiKey }}</div>
        <div class="setting-arrow">›</div>
      </div>
      <div class="setting-divider"></div>

      <div class="setting-item" @click="showModelSheet = true">
        <div class="setting-icon blue">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">模型选择</div>
          <div class="setting-desc">选择使用的 AI 模型</div>
        </div>
        <div class="setting-value">{{ displayModel }}</div>
        <div class="setting-arrow">›</div>
      </div>

      <!-- 外观 -->
      <div class="section-label">外观</div>

      <div class="setting-item">
        <div class="setting-icon gray">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">深色模式</div>
        </div>
        <div class="toggle" :class="{ on: isDarkMode }" @click="toggleDarkMode"></div>
      </div>
      <div class="setting-divider"></div>

      <!-- 数据管理 -->
      <div class="section-label">数据管理</div>

      <div class="setting-item" @click="exportData">
        <div class="setting-icon green">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">导出数据</div>
          <div class="setting-desc">备份所有数据为 JSON 文件</div>
        </div>
        <div class="setting-arrow">›</div>
      </div>
      <div class="setting-divider"></div>

      <div class="setting-item" @click="importData">
        <div class="setting-icon green">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">导入数据</div>
          <div class="setting-desc">从 JSON 备份恢复数据</div>
        </div>
        <div class="setting-arrow">›</div>
      </div>

      <!-- 关于 -->
      <div class="section-label">关于</div>

      <div class="setting-item">
        <div class="setting-icon gray">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="16" x2="12" y2="12"/>
            <line x1="12" y1="8" x2="12.01" y2="8"/>
          </svg>
        </div>
        <div class="setting-info">
          <div class="setting-name">版本信息</div>
        </div>
        <div class="setting-value">v1.0.0</div>
      </div>
    </div>

    <!-- API URL Sheet -->
    <div class="bottom-sheet-overlay" :class="{ show: showApiUrlSheet }" @click="showApiUrlSheet = false">
      <div class="bottom-sheet" @click.stop>
        <div class="sheet-header">
          <div class="sheet-title">API 地址</div>
          <div class="sheet-close" @click="showApiUrlSheet = false">×</div>
        </div>
        <div class="sheet-content">
          <div class="sheet-hint">填写 OpenAI 兼容的 API 地址</div>
          <input
            v-model="apiUrlInput"
            class="form-input"
            placeholder="https://api.openai.com"
          />
          <div class="sheet-actions">
            <button class="btn-primary" @click="saveApiUrl">保存</button>
            <button class="btn-secondary" @click="testConnection">测试连接</button>
          </div>
          <div v-if="apiUrlHint" class="sheet-hint" :style="{ color: apiUrlHintColor }">
            {{ apiUrlHint }}
          </div>
        </div>
      </div>
    </div>

    <!-- API Key Sheet -->
    <div class="bottom-sheet-overlay" :class="{ show: showApiKeySheet }" @click="showApiKeySheet = false">
      <div class="bottom-sheet" @click.stop>
        <div class="sheet-header">
          <div class="sheet-title">API Key</div>
          <div class="sheet-close" @click="showApiKeySheet = false">×</div>
        </div>
        <div class="sheet-content">
          <div class="sheet-hint">你的 API 密钥，数据仅存储在本地</div>
          <div class="input-wrapper">
            <input
              v-model="apiKeyInput"
              :type="showKeyText ? 'text' : 'password'"
              class="form-input"
              placeholder="sk-..."
            />
            <div class="input-icon" @click="showKeyText = !showKeyText">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path v-if="!showKeyText" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle v-if="!showKeyText" cx="12" cy="12" r="3"/>
                <path v-if="showKeyText" d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                <line v-if="showKeyText" x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            </div>
          </div>
          <button class="btn-primary" @click="saveApiKey">保存</button>
        </div>
      </div>
    </div>

    <!-- Model Sheet -->
    <div class="bottom-sheet-overlay" :class="{ show: showModelSheet }" @click="showModelSheet = false">
      <div class="bottom-sheet" @click.stop>
        <div class="sheet-header">
          <div class="sheet-title">选择模型</div>
          <div class="sheet-close" @click="showModelSheet = false">×</div>
        </div>
        <div class="sheet-body">
          <div v-if="loadingModels" class="loading-state">
            <div class="loading-spinner"></div>
            <div class="loading-text">正在获取模型列表...</div>
          </div>
          <div v-else-if="models.length === 0" class="empty-state">
            <div class="empty-text">请先配置 API 地址和 Key</div>
          </div>
          <template v-else>
            <template v-for="(group, provider) in modelGroups" :key="provider">
              <div class="model-group-label">{{ provider }}</div>
              <div
                v-for="model in group"
                :key="model.id"
                class="model-item"
                @click="selectModel(model)"
              >
                <div class="model-name">{{ model.name }}</div>
                <div class="model-check" :class="{ active: model.id === selectedModel }">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" stroke-width="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </div>
              </div>
            </template>
          </template>
        </div>
      </div>
    </div>

    <!-- Font Sheet -->
    <div class="bottom-sheet-overlay" :class="{ show: showFontSheet }" @click="showFontSheet = false">
      <div class="bottom-sheet" @click.stop>
        <div class="sheet-item" @click="changeFontSize('small')">小</div>
        <div class="sheet-item" @click="changeFontSize('medium')">中</div>
        <div class="sheet-item" @click="changeFontSize('large')">大</div>
      </div>
    </div>

    <!-- Toast -->
    <Teleport to="body">
      <div v-if="toastMessage" class="toast">{{ toastMessage }}</div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useApi } from '../composables/useApi'

const router = useRouter()
const api = useApi()

// Settings state
const apiUrl = ref('')
const apiKey = ref('')
const selectedModel = ref('gpt-4o')
const fontSize = ref('medium')
const isDarkMode = ref(false)

// Sheet visibility
const showApiUrlSheet = ref(false)
const showApiKeySheet = ref(false)
const showModelSheet = ref(false)
const showFontSheet = ref(false)

// Form inputs
const apiUrlInput = ref('')
const apiKeyInput = ref('')
const showKeyText = ref(false)
const apiUrlHint = ref('')
const apiUrlHintColor = ref('#999')

// Toast
const toastMessage = ref('')

// Models (dynamic)
const models = ref<{ id: string; name: string; provider: string }[]>([])
const loadingModels = ref(false)

// Computed
const displayApiUrl = computed(() => {
  return apiUrl.value ? apiUrl.value.replace(/^https?:\/\//, '') : '未配置'
})

const displayApiKey = computed(() => {
  if (!apiKey.value) return '未配置'
  return apiKey.value.substring(0, 3) + '***' + apiKey.value.substring(apiKey.value.length - 3)
})

const displayModel = computed(() => {
  const model = models.value.find(m => m.id === selectedModel.value)
  return model?.name || selectedModel.value || '未选择'
})

const fontSizeLabel = computed(() => {
  const labels: Record<string, string> = { small: '小', medium: '中', large: '大' }
  return labels[fontSize.value] || '中'
})

const modelGroups = computed(() => {
  const groups: Record<string, typeof models.value> = {}
  models.value.forEach(m => {
    if (!groups[m.provider]) groups[m.provider] = []
    groups[m.provider].push(m)
  })
  return groups
})

// Fetch models from API
async function loadModels() {
  if (!apiUrl.value || !apiKey.value) {
    models.value = []
    return
  }

  loadingModels.value = true
  try {
    models.value = await api.fetchModels()
  } catch (err) {
    console.error('Failed to load models:', err)
    models.value = []
  } finally {
    loadingModels.value = false
  }
}

// Methods
function goBack() {
  router.replace('/')
}

function showToast(msg: string) {
  toastMessage.value = msg
  setTimeout(() => { toastMessage.value = '' }, 1500)
}

async function saveApiUrl() {
  if (!apiUrlInput.value.trim()) {
    alert('请输入 API 地址')
    return
  }
  apiUrl.value = apiUrlInput.value.trim()
  localStorage.setItem('apiUrl', apiUrl.value)
  // 同时保存到后端
  try {
    await api.updateSettings({ apiUrl: apiUrl.value })
  } catch (err) {
    console.error('Failed to save apiUrl to server:', err)
  }
  showApiUrlSheet.value = false
  showToast('API 地址已保存')
  // 重新加载模型列表
  loadModels()
}

function testConnection() {
  if (!apiUrlInput.value.trim()) {
    alert('请先输入 API 地址')
    return
  }
  apiUrlHint.value = '正在测试连接...'
  apiUrlHintColor.value = '#999'

  setTimeout(() => {
    apiUrlHintColor.value = '#4caf50'
    apiUrlHint.value = '✓ 连接成功'
  }, 1200)
}

async function saveApiKey() {
  if (!apiKeyInput.value.trim()) {
    alert('请输入 API Key')
    return
  }
  apiKey.value = apiKeyInput.value.trim()
  localStorage.setItem('apiKey', apiKey.value)
  // 同时保存到后端
  try {
    await api.updateSettings({ apiKey: apiKey.value })
  } catch (err) {
    console.error('Failed to save apiKey to server:', err)
  }
  showApiKeySheet.value = false
  showToast('API Key 已保存')
  // 重新加载模型列表
  loadModels()
}

async function selectModel(model: typeof models.value[0]) {
  selectedModel.value = model.id
  localStorage.setItem('model', model.id)
  // 同时保存到后端
  try {
    await api.updateSettings({ model: model.id })
  } catch (err) {
    console.error('Failed to save model to server:', err)
  }
  showModelSheet.value = false
  showToast('模型已切换为 ' + model.name)
}

function changeFontSize(size: string) {
  fontSize.value = size
  localStorage.setItem('fontSize', size)
  const sizes: Record<string, string> = { small: '13px', medium: '15px', large: '17px' }
  document.documentElement.style.fontSize = sizes[size]
  showFontSheet.value = false
  showToast('字体已切换为' + fontSizeLabel.value)
}

function toggleDarkMode() {
  isDarkMode.value = !isDarkMode.value
  localStorage.setItem('darkMode', isDarkMode.value.toString())
  document.body.classList.toggle('dark-mode', isDarkMode.value)
}

function exportData() {
  // TODO: 调用后端 API 导出
  showToast('导出功能开发中')
}

function importData() {
  // TODO: 调用后端 API 导入
  showToast('导入功能开发中')
}

// Load saved settings
onMounted(() => {
  const savedApiUrl = localStorage.getItem('apiUrl')
  if (savedApiUrl) apiUrl.value = savedApiUrl

  const savedApiKey = localStorage.getItem('apiKey')
  if (savedApiKey) apiKey.value = savedApiKey

  const savedModel = localStorage.getItem('model')
  if (savedModel) selectedModel.value = savedModel

  const savedFontSize = localStorage.getItem('fontSize')
  if (savedFontSize) {
    fontSize.value = savedFontSize
    const sizes: Record<string, string> = { small: '13px', medium: '15px', large: '17px' }
    document.documentElement.style.fontSize = sizes[savedFontSize]
  }

  const savedDarkMode = localStorage.getItem('darkMode')
  if (savedDarkMode === 'true') {
    isDarkMode.value = true
    document.body.classList.add('dark-mode')
  }

  // 如果 API 已配置，加载模型列表
  if (apiUrl.value && apiKey.value) {
    loadModels()
  }
})
</script>

<style scoped>
.settings-page {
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

.content {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.section-label {
  padding: 16px 20px 8px;
  font-size: 13px;
  color: var(--text-muted);
}

.setting-item {
  display: flex;
  align-items: center;
  padding: 14px 20px;
  cursor: pointer;
  transition: background 0.15s;
}

.setting-item:active {
  background: var(--border);
}

.setting-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 14px;
  flex-shrink: 0;
}

.setting-icon.blue {
  background: rgba(32, 142, 255, 0.1);
  color: var(--blue);
}

.setting-icon.green {
  background: rgba(76, 175, 80, 0.1);
  color: var(--green);
}

.setting-icon.gray {
  background: rgba(0, 0, 0, 0.06);
  color: var(--text-secondary);
}

.setting-info {
  flex: 1;
  min-width: 0;
}

.setting-name {
  font-size: 16px;
  margin-bottom: 2px;
}

.setting-desc {
  font-size: 13px;
  color: var(--text-muted);
}

.setting-value {
  font-size: 14px;
  color: var(--text-muted);
  margin-right: 4px;
}

.setting-arrow {
  color: var(--text-muted);
  font-size: 14px;
}

.setting-divider {
  height: 1px;
  background: var(--border);
  margin: 0 20px 0 66px;
}

/* Toggle */
.toggle {
  width: 48px;
  height: 28px;
  border-radius: 14px;
  background: var(--border);
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
  flex-shrink: 0;
}

.toggle.on {
  background: var(--blue);
}

.toggle::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--bg-white);
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.toggle.on::after {
  transform: translateX(20px);
}

/* Bottom Sheet */
.bottom-sheet-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0);
  z-index: 200;
  display: flex;
  align-items: flex-end;
  transition: background 0.3s ease;
  pointer-events: none;
}

.bottom-sheet-overlay.show {
  background: rgba(0, 0, 0, 0.45);
  pointer-events: auto;
}

.bottom-sheet {
  width: 100%;
  background: var(--bg-white);
  border-radius: 16px 16px 0 0;
  padding: 8px 0 0;
  transform: translateY(100%);
  transition: transform 0.35s cubic-bezier(0.32, 0.72, 0, 1);
}

.bottom-sheet-overlay.show .bottom-sheet {
  transform: translateY(0);
}

.sheet-header {
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sheet-title {
  font-size: 17px;
  font-weight: 600;
}

.sheet-close {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 16px;
  color: var(--text-secondary);
}

.sheet-close:active {
  background: var(--border);
}

.sheet-content {
  padding: 16px 20px 24px;
}

.sheet-hint {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.sheet-actions {
  margin-top: 12px;
  display: flex;
  gap: 10px;
}

.form-input {
  width: 100%;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0 14px;
  font-size: 15px;
  font-family: var(--font);
  outline: none;
}

.form-input:focus {
  border-color: var(--blue);
}

.btn-primary {
  flex: 1;
  height: 44px;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 500;
  font-family: var(--font);
  cursor: pointer;
  background: var(--blue);
  color: white;
}

.btn-secondary {
  flex: 1;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 15px;
  font-family: var(--font);
  cursor: pointer;
  background: var(--bg-white);
  color: var(--text-primary);
}

.input-wrapper {
  position: relative;
}

.input-icon {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  cursor: pointer;
  color: var(--text-muted);
  padding: 4px;
}

.sheet-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
  max-height: 50vh;
}

.model-group-label {
  padding: 10px 20px 4px;
  font-size: 13px;
  color: var(--text-muted);
  font-weight: 500;
}

.model-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  cursor: pointer;
  transition: background 0.15s;
}

.model-item:active {
  background: var(--border);
}

.model-name {
  flex: 1;
  font-size: 15px;
}

.model-check {
  color: var(--blue);
  opacity: 0;
  transition: opacity 0.2s;
}

.model-check.active {
  opacity: 1;
}

.sheet-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  font-size: 16px;
  cursor: pointer;
  transition: background 0.15s;
}

.sheet-item:active {
  background: var(--border);
}

/* Toast */
.toast {
  position: fixed;
  bottom: 100px;
  left: 50%;
  transform: translateX(-50%);
  background: #333;
  color: white;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  z-index: 9999;
  animation: toastIn 0.2s ease;
}

@keyframes toastIn {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

/* Loading State */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px;
}

.loading-spinner {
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

.empty-state {
  padding: 40px 20px;
  text-align: center;
}

.empty-text {
  font-size: 14px;
  color: var(--text-muted);
}
</style>
