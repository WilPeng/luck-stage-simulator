<template>
  <div class="minigame-selector">
    <div class="selector-header">
      <div class="selector-title">
        <span class="selector-icon"><BBIcon name="game" /></span>
        <span v-if="showTitle">选择一个 HOH 竞争小游戏</span>
      </div>
      <div class="category-tabs">
        <button
          v-for="tab in categoryTabs"
          :key="tab.key"
          class="cat-tab"
          :class="{ active: activeCategory === tab.key }"
          @click="activeCategory = tab.key"
        >
          <span class="cat-tab-icon"><BBIcon :name="tab.icon" /></span>
          <span class="cat-tab-label">{{ tab.label }}</span>
        </button>
      </div>
      <div v-if="folders.length" class="category-tabs folder-tabs">
        <button
          class="cat-tab folder-tab"
          :class="{ active: activeFolderId === null }"
          @click="activeFolderId = null"
        >
          <span class="cat-tab-icon"><BBIcon name="archive" /></span>
          <span class="cat-tab-label">全部文件夹</span>
        </button>
        <button
          v-for="f in folders"
          :key="f.id"
          class="cat-tab folder-tab"
          :class="{ active: activeFolderId === f.id }"
          @click="activeFolderId = f.id"
        >
          <span class="cat-tab-icon"><BBIcon name="archive" /></span>
          <span class="cat-tab-label">{{ f.name }}</span>
          <span class="folder-count">{{ folderGameCount(f) }}</span>
        </button>
      </div>
    </div>

    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div>
      <span>加载小游戏列表...</span>
    </div>

    <div v-else-if="filteredGames.length === 0" class="empty-state">
      <span class="empty-icon"><BBIcon name="search" /></span>
      <span>该分类下暂无小游戏</span>
    </div>

    <div v-else class="game-grid">
      <button
        v-for="game in filteredGames"
        :key="game.id"
        class="game-card"
        @click="$emit('select', game.id, game)"
      >
        <div class="card-glow"></div>
        <div class="card-inner">
          <div class="card-top">
            <span class="card-icon"><BBIcon :name="game.icon" /></span>
            <span class="card-category-badge">{{ categoryName(game.category) }}</span>
          </div>
          <div class="card-name">{{ game.name }}</div>
          <div class="card-desc">{{ game.description }}</div>
          <div class="card-footer">
            <div class="card-meta">
              <span class="meta-item">
                <span class="meta-icon"><BBIcon name="users" /></span>
                {{ game.playerCount.min }}-{{ game.playerCount.max }}人
              </span>
              <span class="meta-item">
                <span class="meta-icon"><BBIcon name="clock" /></span>
                {{ game.duration }}s
              </span>
            </div>
            <span class="card-play-icon"><BBIcon name="play" /></span>
          </div>
        </div>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { bbGetMinigameList, bbGetGameLibrary } from '../../../services/bbApi'
import type { MinigameDef, BBGameFolder } from '../../../types/bigbrother'

withDefaults(defineProps<{ selectedId: string | null; showTitle?: boolean }>(), {
  showTitle: true
})
defineEmits<{ (e: 'select', id: string, game?: MinigameDef): void }>()

const games = ref<MinigameDef[]>([])
const folders = ref<BBGameFolder[]>([])
const loading = ref(false)
const activeCategory = ref('all')
const activeFolderId = ref<string | null>(null)

const categoryTabs = [
  { key: 'all', icon: '🎲', label: '全部' },
  { key: 'reaction', icon: '⚡', label: '反应' },
  { key: 'memory', icon: '🧠', label: '记忆' },
  { key: 'intellect', icon: '🧮', label: '智力' },
  { key: 'skill', icon: '🎯', label: '技巧' },
  { key: 'strategy', icon: '♟', label: '策略' },
  { key: 'custom', icon: '✨', label: '自定义' },
]

const filteredGames = computed(() => {
  let list = games.value
  if (activeCategory.value !== 'all') {
    list = list.filter(g => g.category === activeCategory.value)
  }
  if (activeFolderId.value) {
    const folder = folders.value.find(f => f.id === activeFolderId.value)
    if (folder) {
      const keys = new Set(folder.games)
      list = list.filter(g => keys.has(libraryKey(g)))
    }
  }
  return list
})

function libraryKey(game: MinigameDef): string {
  return game.category === 'custom' ? String(game.id).replace(/^custom-/, '') : String(game.id)
}

function folderGameCount(folder: BBGameFolder): number {
  const keys = new Set(games.value.map(g => libraryKey(g)))
  return folder.games.filter(k => keys.has(k)).length
}

function categoryName(cat: string) {
  const map: Record<string, string> = {
    reaction: '反应', memory: '记忆', intellect: '智力', skill: '技巧', strategy: '策略', custom: '自定义'
  }
  return map[cat] || cat
}

onMounted(async () => {
  loading.value = true
  const [listResult, libraryResult] = await Promise.allSettled([
    bbGetMinigameList(),
    bbGetGameLibrary()
  ])
  if (listResult.status === 'fulfilled') games.value = listResult.value
  if (libraryResult.status === 'fulfilled' && Array.isArray(libraryResult.value.folders)) {
    folders.value = libraryResult.value.folders
  }
  loading.value = false
})
</script>

<style scoped>
.minigame-selector {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.selector-header {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.selector-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--e-ink-text);
}

.selector-icon {
  font-size: 20px;
}

.category-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.cat-tab {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper-tint);
  color: var(--e-ink-muted);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.cat-tab:hover {
  border-color: var(--e-ink-rule);
  color: var(--e-ink-muted);
  background: var(--e-ink-paper-tint);
}

.cat-tab.active {
  border-color: var(--e-ink-text);
  background: var(--e-ink-panel);
  color: var(--e-ink-text);
  font-weight: 500;
}

.cat-tab-icon {
  font-size: 13px;
}

.cat-tab-label {
  line-height: 1;
}

.folder-tabs {
  padding-top: 12px;
  border-top: 1px dashed var(--e-ink-rule-soft);
}

.folder-tab.active {
  border-color: var(--e-ink-text);
  background: var(--e-ink-panel);
  color: var(--e-ink-text);
}

.folder-count {
  font-size: 10px;
  color: var(--e-ink-muted);
  background: var(--e-ink-paper-tint);
  border-radius: 0;
  padding: 0 6px;
  line-height: 1.5;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 20px;
  color: var(--e-ink-muted);
  font-size: 13px;
}

.loading-spinner {
  width: 28px;
  height: 28px;
  border: 2px solid var(--e-ink-rule-soft);
  border-top-color: var(--e-ink-text);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 20px;
  color: var(--e-ink-muted);
  font-size: 13px;
}

.empty-icon {
  font-size: 28px;
  opacity: 0.5;
}

.game-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
  gap: 16px;
}

.game-card {
  position: relative;
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
  text-align: left;
}

.game-card:hover {
  border-color: var(--e-ink-rule);
  transform: translateY(-2px);
}

.game-card:hover .card-glow {
  opacity: 1;
}

.game-card:active {
  transform: translateY(0);
}

.card-glow {
  position: absolute;
  inset: -1px;
  border-radius: 0;
  background: transparent;
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
}

.card-inner {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 22px 20px 18px;
  background: var(--e-ink-panel);
  border-radius: 0;
  height: 100%;
  box-sizing: border-box;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-icon {
  font-size: 38px;
  line-height: 1;
}

.card-category-badge {
  font-size: 10px;
  color: var(--e-ink-text);
  background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  padding: 2px 8px;
  font-weight: 500;
}

.card-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--e-ink-text);
  margin-top: 2px;
}

.card-desc {
  font-size: 12.5px;
  color: var(--e-ink-muted);
  line-height: 1.55;
  flex: 1;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--e-ink-rule-soft);
}

.card-meta {
  display: flex;
  gap: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--e-ink-muted);
}

.meta-icon {
  font-size: 11px;
}

.card-play-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0;
  background: var(--e-ink-paper-tint);
  color: var(--e-ink-text);
  font-size: 10px;
  opacity: 0;
  transform: scale(0.8);
  transition: all 0.25s ease;
}

.game-card:hover .card-play-icon {
  opacity: 1;
  transform: scale(1);
}
</style>
