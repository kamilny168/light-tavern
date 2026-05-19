<template>
  <div class="new-character-page">
    <!-- Top Bar -->
    <div class="top-bar">
      <div class="top-bar-back" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
      </div>
      <div class="top-bar-title">{{ isUserProfile ? '编辑资料' : isEdit ? '编辑角色卡' : '新建角色卡' }}</div>
      <button class="save-btn" @click="save" :disabled="saving || !form.name.trim()">
        {{ saving ? '保存中...' : '保存' }}
      </button>
    </div>

    <!-- Content -->
    <div class="content">
      <!-- Avatar -->
      <div class="avatar-section">
        <div class="avatar-wrapper" @click="triggerAvatar">
          <img v-if="avatarPreview" :src="avatarPreview" class="avatar-img" />
          <div v-else class="avatar-placeholder">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>上传头像</span>
          </div>
        </div>
        <input ref="avatarInput" type="file" accept="image/*" style="display: none" @change="handleAvatar" />
      </div>

      <!-- Basic Info -->
      <div class="form-section">
        <!-- 用户资料：简化表单 -->
        <template v-if="isUserProfile">
          <div class="user-profile-hint">
            设置你的名字，角色卡中的 <code>{{user}}</code> 会被替换为这个名字
          </div>
          <div class="form-group">
            <label class="form-label">你的名字 <span class="required">*</span></label>
            <input
              v-model="form.name"
              class="form-input"
              placeholder="输入你在对话中的名字"
              maxlength="50"
            />
          </div>
        </template>

        <!-- 普通角色卡：完整表单 -->
        <template v-else>
          <div class="form-group">
            <label class="form-label">名称 <span class="required">*</span></label>
            <input
              v-model="form.name"
              class="form-input"
              placeholder="角色名称"
              maxlength="50"
            />
          </div>

          <div class="form-group">
            <label class="form-label">描述</label>
            <textarea
              v-model="form.description"
              class="form-textarea"
              placeholder="角色的简要描述，用于 AI 了解角色的外观、背景等信息"
              rows="3"
            ></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">性格</label>
            <textarea
              v-model="form.personality"
              class="form-textarea"
              placeholder="角色的性格特征，如：温柔、傲娇、活泼..."
              rows="2"
            ></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">场景</label>
            <textarea
              v-model="form.scenario"
              class="form-textarea"
              placeholder="对话发生的场景设定"
              rows="2"
            ></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">开场白</label>
            <textarea
              v-model="form.first_mes"
              class="form-textarea"
              placeholder="角色的第一句话"
              rows="3"
            ></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">对话示例</label>
            <textarea
              v-model="form.mes_example"
              class="form-textarea mono"
              placeholder="示例对话格式：&#10;<START>&#10;{{user}}: 你好&#10;{{char}}: 你好呀！"
              rows="4"
            ></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">标签</label>
            <div class="tags-input">
              <span v-for="(tag, i) in form.tags" :key="i" class="tag">
                {{ tag }}
                <button class="tag-remove" @click="removeTag(i)">×</button>
              </span>
              <input
                v-model="tagInput"
                class="tag-field"
                placeholder="输入标签后回车"
                @keydown.enter.prevent="addTag"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">创作者笔记</label>
            <textarea
              v-model="form.creator_notes"
              class="form-textarea"
              placeholder="关于这个角色的备注（不会发送给 AI）"
              rows="2"
            ></textarea>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useApi } from '../composables/useApi'

const router = useRouter()
const route = useRoute()
const api = useApi()

const editId = ref<string | null>(route.params.id as string || null)
const isEdit = computed(() => !!editId.value)
const isUserProfile = computed(() => editId.value === 'user_profile')

const saving = ref(false)
const avatarPreview = ref<string | null>(null)
const avatarBase64 = ref<string | null>(null)
const avatarInput = ref<HTMLInputElement | null>(null)
const tagInput = ref('')

const form = reactive({
  name: '',
  description: '',
  personality: '',
  scenario: '',
  first_mes: '',
  mes_example: '',
  creator_notes: '',
  tags: [] as string[]
})

// 编辑模式：加载已有数据
onMounted(async () => {
  if (!editId.value) return
  try {
    const char = await api.getCharacter(editId.value) as any
    const data = typeof char.data === 'string' ? JSON.parse(char.data) : char.data
    form.name = data.name || ''
    form.description = data.description || ''
    form.personality = data.personality || ''
    form.scenario = data.scenario || ''
    form.first_mes = data.first_mes || ''
    form.mes_example = data.mes_example || ''
    form.creator_notes = data.creator_notes || ''
    form.tags = data.tags || []
    if (char.avatar) {
      avatarPreview.value = char.avatar
      avatarBase64.value = char.avatar
    }
  } catch (err) {
    console.error('Failed to load character:', err)
  }
})

function goBack() {
  router.replace('/characters')
}

function triggerAvatar() {
  avatarInput.value?.click()
}

function handleAvatar(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    const result = e.target?.result as string
    avatarPreview.value = result
    avatarBase64.value = result
  }
  reader.readAsDataURL(file)
}

function addTag() {
  const tag = tagInput.value.trim()
  if (tag && !form.tags.includes(tag)) {
    form.tags.push(tag)
  }
  tagInput.value = ''
}

function removeTag(index: number) {
  form.tags.splice(index, 1)
}

async function save() {
  if (!form.name.trim() || saving.value) return

  saving.value = true
  try {
    if (isUserProfile.value) {
      // 用户资料卡：简化保存
      await api.updateCharacter('user_profile', {
        name: '我',
        data: { name: form.name.trim(), description: '用户个人资料' },
        avatar: avatarBase64.value
      })
    } else {
      // 普通角色卡：完整保存
      const charaData = {
        name: form.name.trim(),
        description: form.description.trim(),
        personality: form.personality.trim(),
        scenario: form.scenario.trim(),
        first_mes: form.first_mes.trim(),
        mes_example: form.mes_example.trim(),
        creator_notes: form.creator_notes.trim(),
        tags: form.tags,
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
          name: form.name.trim(),
          description: form.description.trim(),
          personality: form.personality.trim(),
          scenario: form.scenario.trim(),
          first_mes: form.first_mes.trim(),
          mes_example: form.mes_example.trim(),
          creator_notes: form.creator_notes.trim(),
          tags: form.tags,
          spec: 'chara_card_v2',
          version: '2.0'
        }
      }

      if (editId.value) {
        await api.updateCharacter(editId.value, {
          name: form.name.trim(),
          data: charaData,
          avatar: avatarBase64.value
        })
      } else {
        await api.createCharacter({
          name: form.name.trim(),
          data: charaData,
          avatar: avatarBase64.value
        })
      }
    }

    router.replace('/characters')
  } catch (err: any) {
    alert('保存失败: ' + (err.message || '未知错误'))
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.new-character-page {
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

.save-btn {
  height: 34px;
  padding: 0 16px;
  border: none;
  background: var(--blue);
  color: white;
  border-radius: 17px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.save-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.save-btn:not(:disabled):active {
  opacity: 0.8;
}

.content {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 24px;
}

/* Avatar */
.avatar-section {
  display: flex;
  justify-content: center;
  padding: 24px 0;
}

.avatar-wrapper {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  overflow: hidden;
  cursor: pointer;
  border: 2px dashed var(--border);
  transition: border-color 0.2s;
}

.avatar-wrapper:active {
  border-color: var(--blue);
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.avatar-placeholder span {
  font-size: 11px;
  color: var(--text-muted);
}

/* Form */
.form-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.user-profile-hint {
  padding: 12px 14px;
  background: rgba(32, 142, 255, 0.06);
  border-radius: 10px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.user-profile-hint code {
  background: rgba(0,0,0,0.06);
  padding: 1px 4px;
  border-radius: 4px;
  font-family: monospace;
  font-size: 12px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}

.required {
  color: var(--red);
}

.form-input {
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 0 14px;
  font-size: 15px;
  font-family: var(--font);
  outline: none;
  background: var(--bg-white);
  color: var(--text-primary);
}

.form-input:focus {
  border-color: var(--blue);
}

.form-textarea {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 15px;
  font-family: var(--font);
  outline: none;
  resize: vertical;
  min-height: 60px;
  line-height: 1.5;
  background: var(--bg-white);
  color: var(--text-primary);
}

.form-textarea:focus {
  border-color: var(--blue);
}

.form-textarea.mono {
  font-family: 'SF Mono', 'Consolas', monospace;
  font-size: 13px;
}

/* Tags */
.tags-input {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-white);
  min-height: 44px;
  align-items: center;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  background: #e3f2fd;
  color: var(--blue);
  border-radius: 12px;
  font-size: 13px;
}

.tag-remove {
  border: none;
  background: none;
  color: var(--blue);
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  padding: 0;
  opacity: 0.6;
}

.tag-remove:active {
  opacity: 1;
}

.tag-field {
  flex: 1;
  min-width: 80px;
  border: none;
  outline: none;
  font-size: 15px;
  font-family: var(--font);
  background: transparent;
}
</style>
