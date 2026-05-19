<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// 初始化暗色模式
if (localStorage.getItem('theme') === 'dark') {
  document.documentElement.setAttribute('data-theme', 'dark')
}

onMounted(async () => {
  try {
    const { App: CapApp } = await import('@capacitor/app')
    CapApp.addListener('backButton', ({ canGoBack }) => {
      if (router.currentRoute.value.path !== '/') {
        router.back()
      } else if (!canGoBack) {
        CapApp.exitApp()
      }
    })
  } catch {
    // 浏览器环境无 Capacitor，忽略
  }
})
</script>

<template>
  <router-view v-slot="{ Component }">
    <transition name="page">
      <component :is="Component" />
    </transition>
  </router-view>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@300;400;500;600;700&display=swap');

:root {
  --bg: #f5f5f5;
  --bg-white: #ffffff;
  --text-primary: #1a1a1a;
  --text-secondary: #666666;
  --text-muted: #999999;
  --border: #e8e8e8;
  --blue: #208eff;
  --blue-light: #e8f4ff;
  --green: #4caf50;
  --red: #e53935;
  --orange: #f59e0b;
  --pink: #ec4899;
  --font: 'Noto Sans SC', -apple-system, BlinkMacSystemFont, sans-serif;
  --radius-sm: 8px;
  --radius: 12px;
  --radius-lg: 16px;
  --radius-xl: 20px;
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.04);
  --shadow: 0 2px 8px rgba(0,0,0,0.08);
  --shadow-lg: 0 8px 24px rgba(0,0,0,0.12);
  --duration-fast: 150ms;
  --duration: 250ms;
  --duration-slow: 350ms;
  --ease-spring: cubic-bezier(0.32, 0.72, 0, 1);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}

[data-theme="dark"] {
  --bg: #0f0f1a;
  --bg-white: #1e1e32;
  --text-primary: #e8e8e8;
  --text-secondary: #a0a0b8;
  --text-muted: #6a6a80;
  --border: #2a2a42;
  --blue: #4da6ff;
  --blue-light: #1a2a40;
  --green: #66bb6a;
  --red: #ef5350;
  --orange: #fbbf24;
  --pink: #f472b6;
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.2);
  --shadow: 0 2px 8px rgba(0,0,0,0.3);
  --shadow-lg: 0 8px 24px rgba(0,0,0,0.4);
  scrollbar-color: #2a2a42 #1e1e32;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: var(--font);
  background: var(--bg);
  color: var(--text-primary);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: hidden;
}

#app {
  min-height: 100vh;
}

/* ==================== 页面过渡 ==================== */
.page-enter-active {
  transition: opacity var(--duration) var(--ease-out), transform var(--duration) var(--ease-out);
}
.page-leave-active {
  transition: opacity 150ms var(--ease-out), transform 150ms var(--ease-out);
}
.page-enter-from {
  opacity: 0;
  transform: translateX(20px);
}
.page-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}

/* ==================== 全局按压反馈 ==================== */
button:active, .btn-press:active {
  transform: scale(0.96);
  transition: transform 0.1s var(--ease-out);
}

/* ==================== 全局触摸优化 ==================== */
html {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

/* ==================== 减少动画偏好 ==================== */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
