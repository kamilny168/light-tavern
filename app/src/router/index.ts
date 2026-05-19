import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('../views/HomeView.vue')
  },
  {
    path: '/chat/:id?',
    name: 'Chat',
    component: () => import('../views/ChatView.vue')
  },
  {
    path: '/characters',
    name: 'Characters',
    component: () => import('../views/CharactersView.vue')
  },
  {
    path: '/characters/new',
    name: 'NewCharacter',
    component: () => import('../views/NewCharacterView.vue')
  },
  {
    path: '/characters/edit/:id',
    name: 'EditCharacter',
    component: () => import('../views/NewCharacterView.vue')
  },
  {
    path: '/worldbook',
    name: 'WorldBook',
    component: () => import('../views/WorldBookView.vue')
  },
  {
    path: '/worldbook/chat/:conversationId',
    name: 'ChatWorldBook',
    component: () => import('../views/ChatWorldBookView.vue')
  },
  {
    path: '/presets',
    name: 'Presets',
    component: () => import('../views/PresetsView.vue')
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('../views/SettingsView.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
