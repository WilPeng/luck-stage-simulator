<template>
  <div class="bb-veto-admin">
    <div class="page-header">
      <h1>否决权竞争</h1>
      <span class="round-tag">第{{ $route.params.round }}周</span>
    </div>

    <div v-if="twistInfo?.isNoPendantChallenge" class="twist-info-bar">
      <span class="twist-item no-pendant"><BBIcon name="warning" /> 无护符挑战：本轮跳过否决权竞争，无人持有否决权</span>
    </div>

    <div v-if="veto" class="veto-card">
      <div class="veto-icon"><BBIcon name="shield" /></div>
      <div class="veto-info">
        <div class="veto-label">否决权</div>
        <div class="veto-winner">{{ veto.winnerName || '暂无获胜者' }}</div>
        <div class="veto-status">{{ veto.used ? '已使用' : '未使用' }}</div>
        <div v-if="veto.participants && veto.participants.length > 0" class="veto-participants">
          <div class="veto-subtitle">参与者（HOH + 2名被提名人 + 随机抽{{ veto.drawCount || 3 }}人）</div>
          <div class="participant-list">
            <span v-for="p in veto.participants" :key="p.playerId" class="participant-tag"
              :class="{ winner: p.playerId === veto.winnerId }">
              {{ p.playerName }}
              <span v-if="p.playerId === veto.winnerId" class="winner-badge"><BBIcon name="trophy" /></span>
            </span>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="veto-card empty">
      <p>暂无否决权记录，请先进行否决权竞争</p>
    </div>

    <div class="action-section">
      <h3>操作</h3>
      <div class="action-buttons">
        <button class="bb-btn" @click="runCompetition" :disabled="twistInfo?.isNoPendantChallenge">
          <BBIcon name="game" /> 模拟否决权竞争
        </button>
      </div>
    </div>

    <div class="history-section">
      <h3>否决权历史</h3>
      <div class="table-container">
        <table class="bb-table">
          <thead><tr><th>轮次</th><th>获胜者</th><th>是否使用</th><th>拯救对象</th></tr></thead>
          <tbody>
            <tr v-for="r in history" :key="r.id">
              <td>{{ formatTime(r.createdAt) }}</td>
              <td class="highlight">{{ r.winnerName }}</td>
              <td>{{ r.used ? '已使用' : '未使用' }}</td>
              <td>{{ r.usedOnPlayerName || '-' }}</td>
            </tr>
            <tr v-if="history.length === 0"><td colspan="4" class="empty-cell">暂无记录</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetCurrentVeto, bbGetVetoHistory, bbRunVetoCompetition } from '../../../services/bbApi'
import type { BBVetoRecord } from '../../../types/bigbrother'

const veto = ref<BBVetoRecord | null>(null)
const twistInfo = ref<any>(null)
const history = ref<BBVetoRecord[]>([])

async function fetchData() {
  try {
    const result = await bbGetCurrentVeto()
    veto.value = result as any
    twistInfo.value = (result as any)?.twists || null
  } catch {}
  try { history.value = await bbGetVetoHistory() } catch {}
}

async function runCompetition() {
  try {
    const result = await bbRunVetoCompetition()
    alert(`否决权竞争完成！${result.winnerName} 获胜！`)
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

function formatTime(t: string) { return t ? new Date(t).toLocaleDateString('zh-CN') : '?' }

useBbRefresh(fetchData,
  '/veto', '/round-twist', '/season/set', '/season/next', '/season/reset'
)
onMounted(fetchData)
</script>

<style scoped>
.bb-veto-admin { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.veto-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; display: flex; align-items: center; gap: 20px; margin-bottom: 20px; }
.veto-card.empty { border-color: var(--e-ink-rule); }
.veto-card.empty p { text-align: center; color: var(--e-ink-muted); width: 100%; }
.veto-icon { font-size: 48px; }
.veto-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.veto-winner { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.veto-status { font-size: 13px; color: var(--e-ink-muted); margin-top: 4px; }
.twist-info-bar { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 18px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 6px; }
.twist-item { font-size: 13px; color: var(--e-ink-muted); }
.twist-item.no-pendant { color: var(--e-ink-text); }
.veto-participants { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--e-ink-rule-soft); }
.veto-subtitle { font-size: 12px; color: var(--e-ink-muted); margin-bottom: 8px; }
.participant-list { display: flex; flex-wrap: wrap; gap: 6px; }
.participant-tag { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; font-size: 12px; color: var(--e-ink-text); }
.participant-tag.winner { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); color: var(--e-ink-text); font-weight: 600; }
.winner-badge { font-size: 12px; }
.action-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.action-section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.action-buttons { display: flex; gap: 12px; flex-wrap: wrap; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.history-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 12px; }
.bb-table { width: 100%; border-collapse: collapse; }
.bb-table th, .bb-table td { padding: 10px 16px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 14px; color: var(--e-ink-text); }
.bb-table th { color: var(--e-ink-muted); font-size: 12px; text-transform: uppercase; }
.highlight { color: var(--e-ink-text); font-weight: 500; }
.empty-cell { text-align: center; color: var(--e-ink-muted); padding: 32px; }
</style>
