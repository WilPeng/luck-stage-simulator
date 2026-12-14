<template>
  <div class="bb-hoh-admin">
    <div class="page-header">
      <h1>HOH 管理</h1>
      <span class="round-tag">第{{ $route.params.round }}周</span>
    </div>

    <div v-if="currentHoh" class="current-hoh-card">
      <div class="hoh-icon"><BBIcon name="crown" /></div>
      <div class="hoh-info">
        <div class="hoh-label">当前 HOH</div>
        <div class="hoh-name">{{ currentHoh.winnerName }}</div>
        <div class="hoh-type">{{ currentHoh.competitionName }}</div>
      </div>
    </div>
    <div v-else class="current-hoh-card empty">
      <div class="hoh-info">
        <div class="hoh-label">当前暂无 HOH</div>
      </div>
    </div>

    <!-- Twist 信息提示 -->
    <div v-if="twistInfo && hasAnyTwist" class="twist-info-bar">
      <span v-if="twistInfo.isSecretKeeper" class="twist-item"><BBIcon name="user" /> 匿名房主：HOH 身份对玩家保密</span>
      <span v-if="twistInfo.isKarmicPawnship" class="twist-item"><BBIcon name="scales" /> 因果报应：上轮幸存者将自动成为本轮 HOH</span>
      <span v-if="twistInfo.karmicHohName" class="twist-item highlight">→ {{ twistInfo.karmicHohName }} 将自动成为本轮 HOH</span>
      <span v-if="twistInfo.isCondemned" class="twist-item">受罚者：HOH 确定后将有 4 人成为受罚者</span>
      <span v-if="twistInfo.isSerpentMark" class="twist-item">毒蛇标记：每位玩家将被秘密分配目标</span>
    </div>

    <!-- 上一轮 HOH 豁免提示 -->
    <div v-if="excludedHoh" class="rule-bar">
      <BBIcon name="warning" /> 规则：上一轮 HOH <strong>{{ excludedHoh.name }}</strong> 不能参加本轮 HOH 竞争（不能连任）。
    </div>

    <div class="action-section">
      <h3>操作</h3>
      <div class="action-buttons">
        <button class="bb-btn" @click="showMinigameModal = true"><BBIcon name="game" /> 小游戏竞争</button>
        <button class="bb-btn" @click="runCompetition"><BBIcon name="game" /> 随机 HOH</button>
        <button class="bb-btn" @click="showAssignModal = true"><BBIcon name="edit" /> 手动指定 HOH</button>
      </div>
      <!-- 小游戏房间状态 -->
      <div v-if="activeRoom" class="room-status" :class="activeRoom.status">
        <span class="status-badge">{{ statusText }}</span>
        <span class="status-info">{{ activeRoom.minigameId }} · {{ activeRoom.participants.length }}人</span>
        <MinigameStartButton v-if="activeRoom.status === 'waiting'" label="开始比赛" @start="startMinigame" />
        <button v-if="activeRoom.status === 'waiting'" class="bb-btn bb-btn-danger" @click="stopMinigame">✕ 取消房间</button>
      </div>
    </div>

    <div class="history-section">
      <h3>HOH 历史记录</h3>
      <div class="table-container">
        <table class="bb-table">
          <thead><tr><th>轮次</th><th>HOH</th><th>方式</th><th>时间</th></tr></thead>
          <tbody>
            <tr v-for="r in history" :key="r.id">
              <td>{{ getRoundIndex(r.roundId) }}</td>
              <td class="highlight">{{ r.winnerName }}</td>
              <td>{{ r.competitionName }}</td>
              <td class="time">{{ formatTime(r.createdAt) }}</td>
            </tr>
            <tr v-if="history.length === 0"><td colspan="4" class="empty-cell">暂无记录</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 小游戏选择弹窗 -->
    <MinigameSelectModal v-model:open="showMinigameModal" title="选择 HOH 小游戏" @select="onSelectMinigame" />

    <!-- 手动指定弹窗 -->
    <Teleport to="body">
      <div v-if="showAssignModal" class="bb-modal-overlay" @click.self="showAssignModal = false">
        <div class="bb-modal">
          <div class="bb-modal-header">
            <h3>手动指定 HOH</h3>
            <button class="close-btn" @click="showAssignModal = false">✕</button>
          </div>
          <div class="bb-modal-body">
            <div class="form-group">
              <label>选择房客</label>
              <select v-model="selectedPlayerId" class="bb-select">
                <option v-for="h in activeHouseguests" :key="h.id" :value="h.id">{{ h.name }}</option>
              </select>
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="showAssignModal = false">取消</button>
              <button class="bb-btn bb-btn-primary" @click="assignHoh">确认指定</button>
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
import { useRoute } from 'vue-router'
import {
  bbGetCurrentHoh, bbGetHohHistory, bbRunHohCompetition, bbAssignHoh,
  bbGetHohEligible, bbCreateMinigameRoom, bbStartMinigame, bbGetActiveMinigameRoom, bbStopMinigame
} from '../../../services/bbApi'
import MinigameSelectModal from '../../../components/bigbrother/minigames/MinigameSelectModal.vue'
import MinigameStartButton from '../../../components/bigbrother/admin/MinigameStartButton.vue'
import type { BBHohRecord, MinigameRoom } from '../../../types/bigbrother'

const route = useRoute()
const currentHoh = ref<BBHohRecord | null>(null)
const twistInfo = ref<any>(null)
const history = ref<BBHohRecord[]>([])
const activeHouseguests = ref<{ id: string; name: string; avatar: string | null }[]>([])
const excludedHoh = ref<{ id: string; name: string } | null>(null)
const showAssignModal = ref(false)
const showMinigameModal = ref(false)
const selectedPlayerId = ref('')
const activeRoom = ref<MinigameRoom | null>(null)

const statusText = computed(() => {
  const s = activeRoom.value?.status
  if (s === 'waiting') return '等待中'
  if (s === 'countdown') return '倒计时'
  if (s === 'playing') return '游戏中'
  if (s === 'finished') return '已结束'
  return s || ''
})

const hasAnyTwist = computed(() => {
  if (!twistInfo.value) return false
  return twistInfo.value.isSecretKeeper || twistInfo.value.isKarmicPawnship ||
    twistInfo.value.isCondemned || twistInfo.value.isSerpentMark
})

async function fetchData() {
  try {
    const result = await bbGetCurrentHoh()
    currentHoh.value = result as any
    twistInfo.value = (result as any)?.twists || null
  } catch {}
  try { history.value = await bbGetHohHistory() } catch {}
  // 可参赛名单（排除上一轮 HOH——不能连任）
  try {
    const eligible = await bbGetHohEligible()
    activeHouseguests.value = eligible.candidates as any
    excludedHoh.value = eligible.excludedHoh
  } catch {
    try { activeHouseguests.value = await bbGetActiveHouseguests() } catch {}
  }
  // 检查活跃的小游戏房间
  try { activeRoom.value = await bbGetActiveMinigameRoom('hoh') } catch {}
}

async function runCompetition() {
  try {
    const result = await bbRunHohCompetition()
    alert(`HOH 竞争完成！${result.winnerName} 获胜！`)
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

async function onSelectMinigame(minigameId: string, options?: Record<string, any>) {
  showMinigameModal.value = false
  if (!activeHouseguests.value.length) {
    alert('没有活跃房客')
    return
  }
  try {
    const participants = activeHouseguests.value.map(h => ({
      playerId: h.id,
      playerName: h.name
    }))
    const room = await bbCreateMinigameRoom('hoh', minigameId, participants, null, options)
    activeRoom.value = room
    alert(`比赛房间已创建！玩家可以加入了。`)
  } catch (e: any) {
    alert(e.message)
  }
}

async function startMinigame(countdownSeconds: number) {
  if (!activeRoom.value) return
  try {
    await bbStartMinigame(activeRoom.value.roomId, countdownSeconds)
    activeRoom.value = { ...activeRoom.value, status: 'playing' }
  } catch (e: any) {
    alert(e.message)
  }
}

async function stopMinigame() {
  if (!activeRoom.value) return
  if (!confirm('确定取消该比赛房间？')) return
  try {
    await bbStopMinigame(activeRoom.value.roomId)
    activeRoom.value = null
  } catch (e: any) {
    alert(e.message)
  }
}

async function assignHoh() {
  if (!selectedPlayerId.value) return
  const player = activeHouseguests.value.find(h => h.id === selectedPlayerId.value)
  try {
    await bbAssignHoh(selectedPlayerId.value, player?.name || '')
    showAssignModal.value = false
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

function getRoundIndex(roundId: string): string {
  const match = history.value.find(h => h.roundId === roundId)
  return roundId?.slice(-4) || '?'
}

function formatTime(t: string) {
  return t ? new Date(t).toLocaleString('zh-CN') : ''
}

useBbRefresh(fetchData,
  '/hoh', '/houseguests', '/round-twist', '/eviction/result', '/eviction/restore', '/season/set', '/season/next', '/season/reset'
)
onMounted(fetchData)
</script>

<style scoped>
.bb-hoh-admin { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag {
  background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px;
  border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule);
}
.current-hoh-card {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-text); border-radius: 0;
  padding: 24px; display: flex; align-items: center; gap: 20px; margin-bottom: 20px;
}
.current-hoh-card.empty { border-color: var(--e-ink-text); }
.twist-info-bar { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 18px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 6px; }
.rule-bar { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 18px; margin-bottom: 20px; font-size: 13px; color: var(--e-ink-muted); }
.rule-bar strong { color: var(--e-ink-muted); }
.twist-item { font-size: 13px; color: var(--e-ink-muted); }
.twist-item.highlight { color: var(--e-ink-text); font-weight: 600; }
.hoh-icon { font-size: 48px; }
.hoh-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.hoh-name { font-size: 24px; font-weight: 700; color: var(--e-ink-text); }
.hoh-type { font-size: 13px; color: var(--e-ink-muted); margin-top: 4px; }
.action-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.action-section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.action-buttons { display: flex; gap: 12px; }
.bb-btn {
  background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.history-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 12px; }
.bb-table { width: 100%; border-collapse: collapse; }
.bb-table th, .bb-table td { padding: 10px 16px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 14px; color: var(--e-ink-text); }
.bb-table th { color: var(--e-ink-muted); font-size: 12px; text-transform: uppercase; }
.highlight { color: var(--e-ink-text); font-weight: 500; }
.time { font-size: 12px; color: var(--e-ink-muted); }
.empty-cell { text-align: center; color: var(--e-ink-muted); padding: 32px; }
.bb-modal-overlay {
  position: fixed; inset: 0; background: var(--e-ink-scrim);
  display: flex; align-items: center; justify-content: center; z-index: 1000;
}
.bb-modal { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; width: 400px; max-width: 90vw; }
.bb-modal-lg { width: 700px; max-width: 92vw; }
.room-status { margin-top: 14px; padding: 10px 16px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; display: flex; align-items: center; gap: 12px; }
.room-status.playing { border-color: var(--e-ink-rule); }
.room-status.finished { border-color: var(--e-ink-rule); }
.status-badge { font-size: 12px; font-weight: 600; color: var(--e-ink-text); padding: 2px 10px; background: var(--e-ink-paper-tint); border-radius: 0; }
.status-info { flex: 1; font-size: 13px; color: var(--e-ink-muted); }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 6px; }
.bb-select { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text); padding: 8px 12px; border-radius: 0; font-size: 14px; outline: none; cursor: pointer; width: 100%; }
.form-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }
</style>
