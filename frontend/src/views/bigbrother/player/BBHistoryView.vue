<template>
  <div class="bb-history wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>历史记录</h1>
      </div>
    </header>

    <div class="wb-lanes wb-history-board">
      <div class="section">
        <h3>HOH 历史</h3>
        <div class="list">
          <div v-for="r in hohHistory" :key="r.id" class="list-item">
            <span class="item-icon"><BBIcon name="crown" /></span>
            <span class="item-text">{{ r.winnerName }} - {{ r.competitionName }}</span>
            <span class="item-time">{{ formatTime(r.createdAt) }}</span>
          </div>
          <div v-if="hohHistory.length === 0" class="empty">暂无记录</div>
        </div>
      </div>

      <div class="section">
        <h3>淘汰历史</h3>
        <div class="list">
          <div v-for="e in evictionHistory" :key="e.id" class="list-item evicted">
            <span class="item-icon"><BBIcon name="door" /></span>
            <span class="item-text">{{ e.evictedName }} 被淘汰 ({{ e.voteCount }}/{{ e.totalVotes }}票)</span>
            <span class="item-time">{{ formatTime(e.createdAt) }}</span>
          </div>
          <div v-if="evictionHistory.length === 0" class="empty">暂无记录</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetHohHistory, bbGetEvictionHistory } from '../../../services/bbApi'
import type { BBHohRecord, BBEviction } from '../../../types/bigbrother'

const hohHistory = ref<BBHohRecord[]>([])
const evictionHistory = ref<BBEviction[]>([])

function formatTime(t: string) { return t ? new Date(t).toLocaleDateString('zh-CN') : '' }

async function loadHistory() {
  try {
    hohHistory.value = await bbGetHohHistory()
    evictionHistory.value = await bbGetEvictionHistory()
  } catch {}
}

useBbRefresh(loadHistory, '/hoh', '/eviction/result', '/eviction/night/start', '/eviction/restore', '/round-twist', '/season/reset')
onMounted(loadHistory)
</script>

<style scoped>
.bb-history { max-width: 800px; margin: 0 auto; }
.page-header { margin-bottom: 24px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.list { display: flex; flex-direction: column; gap: 8px; }
.list-item { display: flex; align-items: center; gap: 12px; padding: 10px 16px; background: var(--e-ink-paper-tint); border-radius: 0; }
.list-item.evicted { background: var(--e-ink-paper-tint); }
.item-icon { font-size: 18px; }
.item-text { flex: 1; font-size: 14px; color: var(--e-ink-text); }
.item-time { font-size: 12px; color: var(--e-ink-muted); white-space: nowrap; }
.empty { text-align: center; color: var(--e-ink-muted); padding: 24px; }
</style>
