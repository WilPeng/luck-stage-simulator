<template>
  <div class="bb-veto-admin">
    <div class="page-header">
      <h1>否决权管理</h1>
      <span class="round-tag">第{{ $route.params.round }}周</span>
    </div>

    <!-- Twist 提示 -->
    <div v-if="twistInfo && (twistInfo.isBoomerangPendant || twistInfo.isNoPendantChallenge)" class="twist-info-bar">
      <span v-if="twistInfo.isBoomerangPendant" class="twist-item boomerang">回旋镖护符：使用否决权时将拯救所有被提名者，HOH 需重新提名全部人</span>
      <span v-if="twistInfo.isNoPendantChallenge" class="twist-item no-pendant"><BBIcon name="warning" /> 无护符挑战：本轮跳过否决权竞争，无人持有否决权</span>
    </div>

    <div v-if="veto" class="veto-card">
      <div class="veto-icon"><BBIcon name="shield" /></div>
      <div class="veto-info">
        <div class="veto-label">否决权</div>
        <div class="veto-winner">{{ veto.winnerName || '暂无获胜者' }}</div>
        <div class="veto-status">{{ veto.used ? '已使用' : '未使用' }}</div>
        <div v-if="veto.used && (veto.usedOnPlayerName || veto.targetPlayerName)" class="veto-saved">
          拯救: <strong class="highlight">{{ veto.usedOnPlayerName || veto.targetPlayerName }}</strong>
          <span v-if="twistInfo?.isBoomerangPendant && veto.used" class="veto-boomerang">（回旋镖护符：全部被提名者已获救）</span>
          <span v-else class="veto-removed">（已从提名名单中移除）</span>
        </div>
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
    <!-- 否决权已使用，提示需要替换提名 -->
    <div v-if="veto?.used && nomination && nomination.nomineeIds.length < 2" class="replacement-hint">
      <span v-if="twistInfo?.isBoomerangPendant">回旋镖护符已触发！提名名单已清空，请前往<a href="javascript:void(0)" @click="$router.push('/games/bigbrother/admin/nomination')" class="link">提名管理</a>重新提名全部人</span>
      <span v-else><BBIcon name="warning" /> 否决权已使用，请前往<a href="javascript:void(0)" @click="$router.push('/games/bigbrother/admin/nomination')" class="link">提名管理</a>替换提名</span>
    </div>
    <div v-else-if="!veto" class="veto-card empty">
      <p v-if="twistInfo?.isNoPendantChallenge"><BBIcon name="warning" /> 本轮为"无护符挑战"模式，已跳过否决权竞争</p>
      <p v-else>暂无否决权记录</p>
    </div>

    <div class="action-section">
      <h3>操作</h3>
      <div class="action-buttons">
        <button class="bb-btn" @click="runCompetition"><BBIcon name="game" /> 模拟否决权竞争</button>
        <button class="bb-btn" :disabled="!veto || veto.used" @click="showUseModal = true">使用否决权</button>
        <button class="bb-btn" :disabled="!veto" @click="skipVeto"><BBIcon name="skip" /> 不使用否决权</button>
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

    <Teleport to="body">
      <div v-if="showUseModal" class="bb-modal-overlay" @click.self="showUseModal = false">
        <div class="bb-modal">
          <div class="bb-modal-header"><h3>使用否决权</h3><button class="close-btn" @click="showUseModal = false">✕</button></div>
          <div class="bb-modal-body">
            <p style="color:var(--e-ink-muted);font-size:14px;margin-bottom:16px;">选择要拯救的被提名人</p>
            <div class="form-group">
              <label>拯救对象</label>
              <select v-model="savePlayerId" class="bb-select">
                <option v-for="n in nomineeOptions" :key="n.id" :value="n.id">{{ n.name }}</option>
              </select>
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="showUseModal = false">取消</button>
              <button class="bb-btn bb-btn-primary" @click="useVeto">确认拯救</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetCurrentVeto, bbGetVetoHistory, bbRunVetoCompetition, bbUseVeto, bbSkipVeto, bbGetCurrentNomination, bbGetActiveHouseguests } from '../../../services/bbApi'
import type { BBVetoRecord, BBNomination } from '../../../types/bigbrother'

const veto = ref<BBVetoRecord | null>(null)
const twistInfo = ref<any>(null)
const history = ref<BBVetoRecord[]>([])
const nomination = ref<BBNomination | null>(null)
const showUseModal = ref(false)
const savePlayerId = ref('')

const nomineeOptions = computed(() => {
  if (!nomination.value) return []
  return nomination.value.nomineeIds.map((id, i) => ({
    id,
    name: nomination.value!.nomineeNames[i] || id
  }))
})

async function fetchData() {
  try {
    const result = await bbGetCurrentVeto()
    veto.value = result as any
    twistInfo.value = (result as any)?.twists || null
  } catch {}
  try { history.value = await bbGetVetoHistory() } catch {}
  try { nomination.value = await bbGetCurrentNomination() } catch {}
}

async function runCompetition() {
  try {
    const result = await bbRunVetoCompetition()
    alert(`否决权竞争完成！${result.winnerName} 获胜！`)
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

async function useVeto() {
  if (!savePlayerId.value) { alert('请选择要拯救的对象'); return }
  const p = nomineeOptions.value.find(n => n.id === savePlayerId.value)
  try {
    await bbUseVeto(savePlayerId.value, p?.name || '')
    showUseModal.value = false
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

async function skipVeto() {
  try {
    await bbSkipVeto()
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

function formatTime(t: string) { return t ? new Date(t).toLocaleDateString('zh-CN') : '?' }

useBbRefresh(fetchData,
  '/veto', '/nomination', '/round-twist', '/season/set', '/season/next', '/season/reset'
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
.veto-saved { margin-top: 8px; font-size: 14px; color: var(--e-ink-muted); }
.highlight { color: var(--e-ink-text); }
.veto-removed { display: block; font-size: 12px; color: var(--e-ink-text); margin-top: 4px; }
.veto-boomerang { display: block; font-size: 12px; color: var(--e-ink-text); margin-top: 4px; font-weight: 600; }
.twist-info-bar { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 18px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 6px; }
.twist-item { font-size: 13px; color: var(--e-ink-muted); }
.twist-item.boomerang { color: var(--e-ink-text); }
.twist-item.no-pendant { color: var(--e-ink-text); }
.veto-participants { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--e-ink-rule-soft); }
.veto-subtitle { font-size: 12px; color: var(--e-ink-muted); margin-bottom: 8px; }
.participant-list { display: flex; flex-wrap: wrap; gap: 6px; }
.participant-tag { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; font-size: 12px; color: var(--e-ink-text); }
.participant-tag.winner { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); color: var(--e-ink-text); font-weight: 600; }
.winner-badge { font-size: 12px; }
.replacement-hint { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 16px; font-size: 14px; color: var(--e-ink-text); margin-bottom: 20px; }
.replacement-hint .link { color: var(--e-ink-text); text-decoration: underline; }
.action-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.action-section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.action-buttons { display: flex; gap: 12px; flex-wrap: wrap; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.history-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 12px; }
.bb-table { width: 100%; border-collapse: collapse; }
.bb-table th, .bb-table td { padding: 10px 16px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 14px; color: var(--e-ink-text); }
.bb-table th { color: var(--e-ink-muted); font-size: 12px; text-transform: uppercase; }
.empty-cell { text-align: center; color: var(--e-ink-muted); padding: 32px; }
.bb-modal-overlay { position: fixed; inset: 0; background: var(--e-ink-scrim); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.bb-modal { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; width: 400px; max-width: 90vw; }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 6px; }
.bb-select { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text); padding: 8px 12px; border-radius: 0; font-size: 14px; outline: none; cursor: pointer; width: 100%; }
.form-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }
</style>
