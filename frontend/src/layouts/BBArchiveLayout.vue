<template>
  <div class="bb-archive-layout">
    <header class="bb-archive-header">
      <div class="header-content">
        <div class="logo-section">
          <span class="logo-icon">🗂️</span>
          <span class="logo-text">历史赛季</span>
        </div>
        <div class="header-info">
          <span class="archive-tag">{{ archive?.name || '加载中…' }}</span>
          <span class="readonly-tag">只读</span>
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
            🏆 冠军 {{ archive.summary.championName }}
          </div>
        </div>
        <nav class="archive-nav">
          <router-link v-for="item in items" :key="item.path" :to="item.path" class="archive-nav-item"
            :class="{ active: route.path === item.path }">
            <span class="nav-icon">{{ item.icon }}</span>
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
  color: #ece7fb;
  font-family: var(--bb-font-body, 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif);
  background:
    radial-gradient(1100px 620px at 82% 0%, rgba(96, 58, 160, 0.28) 0%, transparent 60%),
    radial-gradient(900px 520px at 4% 100%, rgba(120, 80, 50, 0.22) 0%, transparent 62%),
    linear-gradient(160deg, #160d29 0%, #1e1236 48%, #120a22 100%);
  background-attachment: fixed;
}
.bb-archive-header {
  position: fixed; top: 0; left: 0; right: 0; height: 60px;
  background: linear-gradient(135deg, rgba(42, 26, 74, 0.96) 0%, rgba(24, 14, 42, 0.96) 100%);
  border-bottom: 1px solid rgba(230, 201, 136, 0.28);
  box-shadow: 0 6px 30px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(12px);
  z-index: 100; display: flex; align-items: center;
}
.header-content { width: 100%; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; }
.logo-section { display: flex; align-items: center; gap: 8px; }
.logo-icon { font-size: 22px; }
.logo-text {
  font-family: var(--bb-font-display, 'Cinzel', Georgia, serif);
  font-size: 18px; font-weight: 700; letter-spacing: 1.5px;
  background: linear-gradient(90deg, #f6efdb, #e6c988 55%, #c9a24f);
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
}
.header-info { display: flex; align-items: center; gap: 12px; }
.archive-tag {
  background: rgba(230, 201, 136, 0.12); color: #e6c988;
  padding: 4px 12px; border-radius: 999px; font-size: 12px;
  border: 1px solid rgba(230, 201, 136, 0.35);
  max-width: 40vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.readonly-tag {
  background: rgba(120, 200, 255, 0.12); color: #9fd8ff;
  padding: 3px 9px; border-radius: 999px; font-size: 11px;
  border: 1px solid rgba(120, 200, 255, 0.35);
}
.user-name { font-size: 14px; color: #b3a6d6; }
.bb-btn {
  background: transparent; border: 1px solid #b39bff44; color: #b39bff;
  padding: 6px 16px; border-radius: 6px; cursor: pointer; font-size: 13px; transition: all 0.2s;
}
.bb-btn:hover { background: #b39bff22; }
.bb-btn-sm { padding: 4px 10px; font-size: 12px; }
.archive-body { display: flex; padding-top: 60px; }
.archive-sidebar {
  width: 250px; height: calc(100vh - 60px); position: sticky; top: 60px; align-self: flex-start;
  background: rgba(24, 14, 42, 0.8); border-right: 1px solid rgba(179, 155, 255, 0.16);
  backdrop-filter: blur(10px); padding: 16px 0; overflow-y: auto;
}
.archive-meta {
  padding: 0 18px 16px; margin-bottom: 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.archive-name { font-size: 15px; font-weight: 600; color: #f2ecff; line-height: 1.4; }
.archive-sub { font-size: 12px; color: #8f83b8; margin-top: 6px; display: flex; gap: 5px; flex-wrap: wrap; }
.archive-champion { margin-top: 8px; font-size: 12px; color: #e6c988; }
.archive-nav { display: flex; flex-direction: column; gap: 2px; }
.archive-nav-item {
  display: flex; align-items: center; gap: 8px; padding: 11px 18px;
  color: #a99bd0; text-decoration: none; font-size: 13px;
  border-left: 3px solid transparent; transition: all 0.2s;
}
.archive-nav-item:hover { background: rgba(179, 155, 255, 0.08); color: #ece7fb; }
.archive-nav-item.active { background: rgba(230, 201, 136, 0.1); color: #e9d3a0; border-left-color: #e6c988; }
.nav-icon { width: 20px; text-align: center; }
.archive-back { margin-top: 18px; padding: 12px 18px; border-top: 1px solid rgba(255,255,255,0.08); }
.archive-back a { color: #8f83b8; font-size: 12px; text-decoration: none; }
.archive-back a:hover { color: #b39bff; }
.archive-main { flex: 1; padding: 24px; min-height: calc(100vh - 60px); overflow-y: auto; max-width: 1200px; margin: 0 auto; }
.archive-error {
  margin: 40px auto; max-width: 520px; text-align: center; padding: 20px;
  border: 1px solid #ff444455; background: #ff444411; color: #ffb3c0; border-radius: 10px;
}
@media (max-width: 768px) {
  .archive-tag { max-width: 28vw; }
  .user-name { display: none; }
  .archive-body { flex-direction: column; }
  .archive-sidebar { width: 100%; height: auto; position: static; padding: 10px 0; }
  .archive-meta { display: none; }
  .archive-nav { flex-direction: row; overflow-x: auto; padding: 0 8px; }
  .archive-nav-item { white-space: nowrap; border-left: none; border-bottom: 3px solid transparent; padding: 10px 12px; }
  .archive-nav-item.active { border-left-color: transparent; border-bottom-color: #e6c988; }
  .archive-main { padding: 16px; }
  .archive-back { display: none; }
}
</style>
