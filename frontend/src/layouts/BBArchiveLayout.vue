<template>
  <div class="bb-archive-layout">
    <header class="bb-archive-header">
      <div class="header-content">
        <div class="logo-section">
          <span class="logo-icon"><BBIcon name="archive" /></span>
          <span class="logo-text">历史赛季</span>
        </div>
        <div class="header-info">
          <span class="archive-name">{{ archive?.name || '加载中…' }}</span>
          <span class="readonly-label">只读</span>
          <span class="user-name">{{ currentUser?.name }}</span>
          <button class="bb-btn bb-btn-sm" @click="logout">退出</button>
        </div>
      </div>
    </header>

    <div class="archive-body">
      <aside class="archive-sidebar">
        <div class="archive-meta" v-if="archive">
          <div class="archive-name">{{ archive.name }}</div>
          <div class="archive-sub">
            <span>{{ archive.summary?.totalRounds || archive.totalRounds || 0 }} 轮</span>
            <span>·</span>
            <span>{{ archive.summary?.playerCount || archive.playerCount || 0 }} 名选手</span>
          </div>
          <div class="archive-champion" v-if="archive.summary?.championName">
            <BBIcon name="trophy" /> 冠军 {{ archive.summary.championName }}
          </div>
        </div>
        <nav class="archive-nav">
          <router-link v-for="item in items" :key="item.path" :to="item.path" class="archive-nav-item"
            :class="{ active: route.path === item.path }">
            <span class="nav-icon"><BBIcon :name="item.icon" /></span>
            <span>{{ item.text }}</span>
          </router-link>
        </nav>
        <div class="archive-back">
          <router-link v-if="authStore.isAdmin" to="/games/bigbrother/admin/history-seasons">‹ 返回历史赛季管理</router-link>
        </div>
      </aside>

      <main class="archive-main">
        <div v-if="error" class="archive-error">{{ error }}</div>
        <router-view v-else />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBbAuthStore } from '../stores/bbAuthStore'
import { bbGetArchive, type BBArchiveSummary } from '../services/bbArchiveApi'

const route = useRoute()
const router = useRouter()
const authStore = useBbAuthStore()
const archive = ref<BBArchiveSummary | null>(null)
const error = ref('')
const currentUser = computed(() => authStore.currentUser)

const archiveId = computed(() => String(route.params.archiveId || ''))
const base = computed(() => `/games/bigbrother/archive/${archiveId.value}`)
const items = computed(() => [
  { icon: '🏠', text: '赛季总览', path: `${base.value}/home` },
  { icon: '📅', text: '赛程事件', path: `${base.value}/events` },
  { icon: '💬', text: '聊天记录', path: `${base.value}/chats` },
  { icon: '🎬', text: '观战 / 小游戏复盘', path: `${base.value}/replays` }
])

async function loadArchive() {
  error.value = ''
  try {
    archive.value = await bbGetArchive(archiveId.value)
  } catch (e: any) {
    error.value = e?.message || '无法打开该历史赛季'
  }
}

async function logout() {
  const wasHistory = authStore.isHistoryMode
  await authStore.logout()
  router.replace(wasHistory ? '/games/bigbrother/login' : '/games/bigbrother/admin/login')
}

watch(archiveId, loadArchive)
onMounted(loadArchive)
</script>

<style scoped>
.bb-archive-layout {
  min-height: 100vh;
  color: #edf1f0;
  font-family: var(--bb-font-body, 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif);
  background: var(--bb-bg);
}
.bb-archive-header {
  position: fixed; top: 0; left: 0; right: 0; height: 60px;
  background: rgba(44, 50, 52, 0.96);
  border-bottom: 1px solid var(--bb-border);
  z-index: 100; display: flex; align-items: center;
}
.header-content { width: 100%; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; }
.logo-section { display: flex; align-items: center; gap: 8px; }
.logo-icon { font-size: 22px; }
.logo-text {
  font-family: var(--bb-font-body);
  font-size: 18px; font-weight: 700; letter-spacing: 1.5px;
  color: var(--bb-text-primary);
}
.header-info { display: flex; align-items: center; gap: 12px; }
.header-info .archive-name {
  max-width: 24vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}
.readonly-label { color: var(--bb-text-secondary); font-size: 12px; }
.user-name { font-size: 14px; color: #aeb9ba; }
.bb-btn {
  background: transparent; border: 1px solid #9bcac344; color: #9bcac3;
  padding: 6px 16px; border-radius: 6px; cursor: pointer; font-size: 13px; transition: all 0.2s;
}
.bb-btn:hover { background: #9bcac322; }
.bb-btn-sm { padding: 4px 10px; font-size: 12px; }
.archive-body { display: flex; padding-top: 60px; }
.archive-sidebar {
  width: 250px; height: calc(100vh - 60px); position: sticky; top: 60px; align-self: flex-start;
  background: rgba(21, 23, 24, 0.8); border-right: 1px solid rgba(155, 202, 195, 0.16); padding: 16px 0; overflow-y: auto;
}
.archive-meta {
  padding: 0 18px 16px; margin-bottom: 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.archive-meta .archive-name { font-size: 15px; font-weight: 600; line-height: 1.4; }
.archive-sub { font-size: 12px; color: var(--bb-text-secondary); margin-top: 6px; display: flex; gap: 5px; flex-wrap: wrap; }
.archive-champion { margin-top: 8px; font-size: 12px; color: var(--bb-gold); }
.archive-nav { display: flex; flex-direction: column; gap: 2px; }
.archive-nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 18px;
  color: var(--bb-text-secondary);
  font-size: 13px;
  border-left: 2px solid transparent;
}
.archive-nav-item:hover { background: rgba(155, 202, 195, 0.08); color: #edf1f0; }
.archive-nav-item.active { background: var(--bb-accent-soft); color: var(--bb-text-primary); border-left-color: var(--bb-accent); }
.nav-icon { width: 20px; text-align: center; }
.archive-back { margin-top: 18px; padding: 12px 18px; border-top: 1px solid rgba(255,255,255,0.08); }
.archive-back a { color: #a0aeac; font-size: 12px; text-decoration: none; }
.archive-back a:hover { color: #9bcac3; }
.archive-main { flex: 1; padding: 24px; min-height: calc(100vh - 60px); overflow-y: auto; max-width: 1200px; margin: 0 auto; }
.archive-error {
  margin: 40px auto; max-width: 520px; text-align: center; padding: 20px;
  border: 1px solid #ff444455; background: #ff444411; color: #ffb3c0; border-radius: 10px;
}
@media (max-width: 768px) {
  .header-info .archive-name { max-width: 28vw; }
  .user-name { display: none; }
  .archive-body { flex-direction: column; }
  .archive-sidebar { width: 100%; height: auto; position: static; padding: 10px 0; }
  .archive-meta { display: none; }
  .archive-nav { flex-direction: row; overflow-x: auto; padding: 0 8px; }
  .archive-nav-item { white-space: nowrap; border-left: 0; border-bottom: 1px solid transparent; padding: 10px 12px; }
  .archive-nav-item.active { border-bottom-color: var(--bb-accent); }
  .archive-main { padding: 16px; width: 100%; }
  .archive-back { display: none; }
}
</style>
