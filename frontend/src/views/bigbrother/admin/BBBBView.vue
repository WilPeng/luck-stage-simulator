<template>
  <div class="bbbb-admin wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>BBBB 环节</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
        </div>
      </div>
    </header>

    <div class="rule-bar">
      本轮提名 3 人。淘汰投票前进行 BBBB 比赛：胜者安全，其余 2 人进入淘汰投票。
    </div>

    <div class="bbbb-workspace">
      <section class="card wb-panel bbbb-room">
        <h2 class="card-title">BBBB 比赛房间</h2>
        <div v-if="!activeRoom" class="room-actions">
          <button class="bb-btn bb-btn-primary" @click="showPicker = true"><BBIcon name="game" /> 选择小游戏并创建房间</button>
        </div>
        <div v-else class="room-status">
          <span class="status-badge">{{ statusText }}</span>
          <span class="status-info">{{ activeRoom.minigameId }} · {{ activeRoom.participants?.length || 0 }}人</span>
          <MinigameStartButton v-if="activeRoom.status === 'waiting'" label="开始" @start="startRoom" />
          <button v-if="activeRoom.status === 'playing' || activeRoom.status === 'paused'" class="bb-btn bb-btn-danger" @click="stopRoom"><BBIcon name="stop" /> 停止</button>
        </div>
        <div v-if="activeRoom && progress" class="progress">
          <div v-for="row in progressRows" :key="row.playerId" class="progress-row">
            <span>{{ row.playerName }}</span>
            <span class="p-label">{{ row.label || row.score }}</span>
            <button class="bb-btn bb-btn-xs" @click="setSafeById(row.playerId, row.playerName)">设为安全</button>
          </div>
        </div>
        <MinigameReadyPanel v-if="activeRoom && activeRoom.status === 'waiting'" :roomId="activeRoom.roomId"
          :gameTitle="activeRoom.minigameName" :rules="activeRoom.options?.rules || ''" :summoning="summoning" @summon="summonPlayers" />
      </section>
      <section class="card wb-panel bbbb-roster">
        <h2 class="card-title">参赛名单与安全者</h2>
        <div class="nominee-list">
          <div v-for="n in nominees" :key="n.id" class="nominee" :class="{ safe: bbbbWinnerId === n.id }">
            <BBAvatar :name="n.name" :avatar="n.avatar" size="sm" />
            <span class="nominee-name">{{ n.name }}</span>
            <span v-if="bbbbWinnerId === n.id" class="safe-badge">安全</span>
            <button v-else class="bb-btn bb-btn-xs" @click="setSafe(n)">设为安全（胜者）</button>
          </div>
          <div v-if="!nominees.length" class="muted">暂无提名（需先完成提名）</div>
        </div>
        <div v-if="bbbbWinnerId" class="safe-result">安全者（不再是终极提名，不可被投票，可参与投票）：{{ bbbbWinnerName }}</div>
      </section>
    </div>

    <MinigameSelectModal v-model:open="showPicker" title="选择 BBBB 小游戏" @select="onSelectMinigame" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  bbGetCurrentNomination, bbSetBbbbWinner, bbCreateMinigameRoom, bbStartMinigame,
  bbGetActiveMinigameRoom, bbGetMinigameRoomProgress, bbStopMinigame, bbSummonMinigamePlayers
} from '../../../services/bbApi'
import MinigameSelectModal from '../../../components/bigbrother/minigames/MinigameSelectModal.vue'
import MinigameStartButton from '../../../components/bigbrother/admin/MinigameStartButton.vue'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import MinigameReadyPanel from '../../../components/bigbrother/MinigameReadyPanel.vue'

const route = useRoute()
const roundNum = computed(() => Number(route.params.round) || 1)

const nominees = ref<any[]>([])
const bbbbWinnerId = ref<string | null>(null)
const bbbbWinnerName = ref('')
const activeRoom = ref<any>(null)
const progress = ref<any>(null)
const showPicker = ref(false)
const summoning = ref(false)

async function summonPlayers() {
  if (!activeRoom.value || summoning.value) return
  summoning.value = true
  try {
    await bbSummonMinigamePlayers(activeRoom.value.roomId)
    alert('已召集所有参赛选手，请等待他们点击准备。')
  } catch (e: any) {
    alert(e?.message || '召集失败')
  } finally {
    summoning.value = false
  }
}
let pollTimer: ReturnType<typeof setInterval> | null = null

const statusText = computed(() => {
  const s = activeRoom.value?.status
  return s === 'waiting' ? '等待中' : s === 'playing' ? '游戏中' : s === 'paused' ? '已暂停' : s === 'finished' ? '已结束' : (s || '')
})

const progressRows = computed(() => {
  if (!progress.value?.states) return []
  return Object.entries(progress.value.states).map(([playerId, st]: any) => ({
    playerId,
    playerName: progress.value.participants.find((p: any) => p.playerId === playerId)?.playerName || playerId,
    ...st
  }))
})

async function fetchData() {
  try {
    const nom = await bbGetCurrentNomination()
    nominees.value = (nom?.nomineeIds || []).map((id: string, i: number) => ({
      id,
      name: nom.nomineeNames?.[i] || id,
      avatar: null
    }))
    bbbbWinnerId.value = nom?.bbbbWinnerId || null
    bbbbWinnerName.value = nom?.bbbbWinnerName || ''
  } catch {}
  try { activeRoom.value = await bbGetActiveMinigameRoom('bbbb') } catch {}
}

async function onSelectMinigame(minigameId: string, options?: Record<string, any>) {
  showPicker.value = false
  if (!nominees.value.length) { alert('暂无被提名人'); return }
  try {
    const room = await bbCreateMinigameRoom('bbbb' as any, minigameId, nominees.value.map(n => ({ playerId: n.id, playerName: n.name })), null, options)
    activeRoom.value = room
    startPolling()
  } catch (e: any) { alert(e?.message || '创建失败') }
}

async function startRoom(countdownSeconds: number) {
  if (!activeRoom.value) return
  try { await bbStartMinigame(activeRoom.value.roomId, countdownSeconds); activeRoom.value = { ...activeRoom.value, status: 'playing' } } catch (e: any) { alert(e?.message) }
}

async function stopRoom() {
  if (!activeRoom.value) return
  try { await bbStopMinigame(activeRoom.value.roomId); activeRoom.value = null } catch (e: any) { alert(e?.message) }
}

async function setSafe(n: { id: string; name: string }) { setSafeById(n.id, n.name) }

async function setSafeById(playerId: string, playerName: string) {
  try {
    await bbSetBbbbWinner(playerId, playerName)
    bbbbWinnerId.value = playerId
    alert(`${playerName} 已安全，其余 2 人进入淘汰投票`)
    await fetchData()
  } catch (e: any) { alert(e?.message || '设置失败') }
}

function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(async () => {
    if (!activeRoom.value) return
    try { progress.value = await bbGetMinigameRoomProgress(activeRoom.value.roomId) } catch {}
  }, 1500)
}

onMounted(() => { fetchData(); startPolling() })
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<style scoped>
.bbbb-admin { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.page-header h1 { font-size: 22px; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; }
.rule-bar { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; padding: 12px 18px; margin-bottom: 16px; font-size: 13px; }
.card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 16px 20px; margin-bottom: 16px; }
.card-title { font-size: 15px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 12px; }
.nominee-list { display: flex; flex-direction: column; gap: 8px; }
.nominee { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: var(--e-ink-paper-tint); border-radius: 0; }
.nominee.safe { border: 1px solid var(--e-ink-rule); }
.nominee-name { flex: 1; color: var(--e-ink-text); }
.safe-badge { color: var(--e-ink-text); font-size: 12px; }
.muted { color: var(--e-ink-muted); font-size: 13px; }
.room-status { display: flex; align-items: center; gap: 12px; }
.status-badge { font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); padding: 2px 10px; border-radius: 0; }
.status-info { flex: 1; color: var(--e-ink-muted); font-size: 13px; }
.progress { margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.progress-row { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--e-ink-text); }
.p-label { flex: 1; color: var(--e-ink-muted); }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 6px 14px; border-radius: 0; cursor: pointer; font-size: 12px; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn-primary { border-color: var(--e-ink-text); background: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-xs { padding: 3px 10px; font-size: 11px; }
</style>
