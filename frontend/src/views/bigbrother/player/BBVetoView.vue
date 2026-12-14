<template>
  <div class="bb-veto-player">
    <div class="page-header">
      <h1>否决权竞争</h1>
      <span class="round-tag">第{{ roundNum }}周</span>
      <span v-if="isHistory" class="history-tag">历史记录</span>
      <span v-else-if="isFuture" class="future-tag">未开始</span>
    </div>

    <div v-if="veto" class="veto-card">
      <div class="veto-icon"><BBIcon name="shield" /></div>
      <div class="veto-info">
        <div class="veto-label">否决权</div>
        <div class="veto-winner">{{ veto.winnerName || '暂无获胜者' }}</div>
        <div class="veto-status">{{ veto.used ? '已使用' : '未使用' }}</div>
        <div v-if="veto.used && veto.usedOnPlayerName" class="veto-saved">
          拯救: <strong class="highlight">{{ veto.usedOnPlayerName }}</strong>
          <span class="veto-removed">已安全，不再面临淘汰</span>
        </div>
      </div>
    </div>
    <div v-else class="veto-card empty">
      <p>本周暂无否决权竞争</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { bbGetVetoHistory } from '../../../services/bbApi'
import type { BBVetoRecord } from '../../../types/bigbrother'

const route = useRoute()
const seasonStore = useBbSeasonStore()

const roundNum = computed(() => Number(route.params.round) || 1)
const isHistory = computed(() => seasonStore.isStageCompleted(roundNum.value, 'veto_competition') || seasonStore.isStageCompleted(roundNum.value, 'veto_ceremony'))
const isFuture = computed(() => {
  const status = seasonStore.getStageStatus(roundNum.value, 'veto_competition')
  return status === 'future'
})

const veto = ref<BBVetoRecord | null>(null)

onMounted(async () => {
  try {
    const history = await bbGetVetoHistory()
    const roundKey = `round-${roundNum.value}`
    veto.value = history.find(h => h.roundId === roundKey) || null
  } catch {}
})
</script>

<style scoped>
.bb-veto-player { max-width: 500px; margin: 0 auto; padding: 16px; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.history-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.future-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.veto-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; display: flex; align-items: center; gap: 20px; margin-top: 16px; }
.veto-card.empty { border-color: var(--e-ink-rule); }
.veto-card.empty p { text-align: center; color: var(--e-ink-muted); width: 100%; margin: 0; }
.veto-icon { font-size: 48px; }
.veto-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.veto-winner { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.veto-status { font-size: 13px; color: var(--e-ink-muted); margin-top: 4px; }
.veto-saved { margin-top: 8px; font-size: 14px; color: var(--e-ink-muted); }
.highlight { color: var(--e-ink-text); font-weight: 600; }
.veto-removed { display: block; font-size: 12px; color: var(--e-ink-text); margin-top: 4px; }
</style>
