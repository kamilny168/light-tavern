import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useSettingsStore = defineStore('settings', () => {
  // API 配置
  const apiUrl = ref(localStorage.getItem('apiUrl') || '')
  const apiKey = ref(localStorage.getItem('apiKey') || '')
  const model = ref(localStorage.getItem('model') || 'gpt-4o')

  // 外观
  const fontSize = ref(localStorage.getItem('fontSize') || 'medium')
  const isDarkMode = ref(localStorage.getItem('darkMode') === 'true')

  // Computed
  const displayApiUrl = computed(() => {
    return apiUrl.value ? apiUrl.value.replace(/^https?:\/\//, '') : '未配置'
  })

  const displayApiKey = computed(() => {
    if (!apiKey.value) return '未配置'
    return apiKey.value.substring(0, 3) + '***' + apiKey.value.substring(apiKey.value.length - 3)
  })

  const displayModel = computed(() => {
    const models: Record<string, string> = {
      'gpt-4o': 'GPT-4o',
      'gpt-4o-mini': 'GPT-4o Mini',
      'gpt-4-turbo': 'GPT-4 Turbo',
      'claude-opus-4': 'Claude Opus 4',
      'claude-sonnet-4': 'Claude Sonnet 4',
      'claude-haiku-3.5': 'Claude 3.5 Haiku',
      'deepseek-chat': 'DeepSeek Chat',
      'deepseek-reasoner': 'DeepSeek Reasoner',
    }
    return models[model.value] || 'GPT-4o'
  })

  // Actions
  function setApiUrl(url: string) {
    apiUrl.value = url
    localStorage.setItem('apiUrl', url)
  }

  function setApiKey(key: string) {
    apiKey.value = key
    localStorage.setItem('apiKey', key)
  }

  function setModel(modelId: string) {
    model.value = modelId
    localStorage.setItem('model', modelId)
  }

  function setFontSize(size: string) {
    fontSize.value = size
    localStorage.setItem('fontSize', size)
    const sizes: Record<string, string> = { small: '13px', medium: '15px', large: '17px' }
    document.documentElement.style.fontSize = sizes[size]
  }

  function setDarkMode(dark: boolean) {
    isDarkMode.value = dark
    localStorage.setItem('darkMode', dark.toString())
    document.body.classList.toggle('dark-mode', dark)
  }

  return {
    apiUrl,
    apiKey,
    model,
    fontSize,
    isDarkMode,
    displayApiUrl,
    displayApiKey,
    displayModel,
    setApiUrl,
    setApiKey,
    setModel,
    setFontSize,
    setDarkMode
  }
})
