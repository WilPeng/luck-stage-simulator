<template>
  <div class="mg-live wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>小游戏实时观战</h1>
      </div>
      <div class="wb-page-tools">
        <button class="bb-btn" @click="refresh"><BBIcon name="refresh" /> 刷新</button>
      </div>
    </header>

    <div class="live-layout">
      <div class="rooms-panel wb-index wb-panel">
        <div class="panel-title">进行中的比赛（{{ rooms.length }}）</div>
        <div v-if="!rooms.length" class="empty-hint">当前没有活跃比赛房间</div>
        <div
          v-for="r in rooms"
          :key="r.roomId"
          class="room-item"
          :class="{ active: selectedRoomId === r.roomId }"
          tabindex="0" @keydown.enter.self="selectRoom(r)" @keydown.space.self.prevent="selectRoom(r)"
          @click="selectRoom(r)"
        >
          <div class="ri-top">
            <span class="ri-name">{{ r.minigameName || r.minigameId }}</span>
            <span class="ri-status" :class="r.status">{{ statusText(r.status) }}</span>
          </div>
          <div class="ri-meta">
            {{ gameTypeLabel(r.gameType) }} · {{ r.participants?.length || 0 }}人 · 事件 {{ r.eventCount }}
            <span v-if="r.targetScore"> · 目标 {{ r.targetScore }}</span>
          </div>
        </div>
      </div>

      <div class="observer-panel wb-panel">
        <div v-if="selectedRoomId" class="wb-watch-toolbar">
          <h2 class="wb-index-title">{{ selectedRoom?.minigameName || selectedRoom?.minigameId || '比赛现场' }}</h2>
          <div class="controls">
          <MinigameStartButton v-if="selectedRoom?.status === 'waiting'" label="开始比赛" @start="start" />
          <button v-if="selectedRoom?.status === 'playing'" class="bb-btn bb-btn-warn" @click="pause"><BBIcon name="pause" /> 暂停</button>
          <button v-if="selectedRoom?.status === 'paused'" class="bb-btn bb-btn-primary" @click="resume"><BBIcon name="play" /> 恢复</button>
          <button v-if="selectedRoom && ['waiting','playing','paused'].includes(selectedRoom.status)" class="bb-btn bb-btn-danger" @click="stop"><BBIcon name="stop" /> 停止</button>
          </div>
        </div>
        <MinigameObserver v-if="selectedRoomId" :roomId="selectedRoomId" :room="selectedRoom" />
        <div v-else class="empty-hint">选择左侧房间开始观战</div>

      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { bbGetActiveMinigameRooms, bbStartMinigame, bbPauseMinigame, bbResumeMinigame, bbStopMinigame } from '../../../services/bbApi'
import MinigameObserver from '../../../components/bigbrother/MinigameObserver.vue'
import MinigameStartButton from '../../../components/bigbrother/admin/MinigameStartButton.vue'

const rooms = ref<any[]>([])
const selectedRoomId = ref<string | null>(null)
let timer: ReturnType<typeof setInterval> | null = null

const selectedRoom = computed(() => rooms.value.find(r => r.roomId === selectedRoomId.value) || null)

function statusText(s: string) {
  return ({ waiting: '等待中', countdown: '倒计时', playing: '进行中', paused: '已暂停', finished: '已结束' } as Record<string, string>)[s] || s
}
function gameTypeLabel(t: string) {
  return ({ hoh: 'HOH', veto: '否决权', bbbb: 'BBBB', finale: '终局' } as Record<string, string>)[t] || t
}

async function refresh() {
  try {
    const list = await bbGetActiveMinigameRooms()
    rooms.value = (list || []).filter(r => r.status !== 'finished')
    if (selectedRoomId.value && !rooms.value.find(r => r.roomId === selectedRoomId.value)) {
      selectedRoomId.value = null
    }
    if (!selectedRoomId.value && rooms.value.length) {
      const playing = rooms.value.find(r => r.status === 'playing') || rooms.value[0]
      selectedRoomId.value = playing.roomId
    }
  } catch {}
}

function selectRoom(r: any) { selectedRoomId.value = r.roomId }

async function start(countdownSeconds: number) {
  if (!selectedRoomId.value) return
  try { await bbStartMinigame(selectedRoomId.value, countdownSeconds); await refresh() } catch (e: any) { alert(e?.message || '失败') }
}
async function pause() {
  if (!selectedRoomId.value) return
  try { await bbPauseMinigame(selectedRoomId.value); await refresh() } catch (e: any) { alert(e?.message || '失败') }
}
async function resume() {
  if (!selectedRoomId.value) return
  try { await bbResumeMinigame(selectedRoomId.value); await refresh() } catch (e: any) { alert(e?.message || '失败') }
}
async function stop() {
  if (!selectedRoomId.value) return
  if (!confirm('确定停止该比赛？')) return
  try { await bbStopMinigame(selectedRoomId.value); await refresh() } catch (e: any) { alert(e?.message || '失败') }
}

onMounted(() => { refresh(); timer = setInterval(refresh, 3000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.mg-live { max-width: 1100px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.page-header .bb-btn { margin-left: auto; }
.live-layout { display: grid; grid-template-columns: 300px 1fr; gap: 16px; align-items: start; }
.rooms-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px; }
.panel-title { font-size: 14px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 10px; }
.room-item { padding: 10px 12px; border: 1px solid var(--e-ink-rule-soft); border-radius: 0; margin-bottom: 8px; cursor: pointer; transition: all 0.15s; }
.room-item:hover { border-color: var(--e-ink-rule); }
.room-item.active { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.ri-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
.ri-name { font-size: 13px; color: var(--e-ink-text); font-weight: 600; }
.ri-status { font-size: 11px; padding: 1px 8px; border-radius: 0; background: var(--e-ink-paper-tint); color: var(--e-ink-muted); }
.ri-status.playing { background: var(--e-ink-panel); color: var(--e-ink-text); }
.ri-status.paused { background: var(--e-ink-panel); color: var(--e-ink-text); }
.ri-meta { font-size: 12px; color: var(--e-ink-muted); }
.observer-panel { min-width: 0; }
.empty-hint { color: var(--e-ink-muted); font-size: 13px; padding: 24px 0; text-align: center; }
.controls { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
@media (max-width: 800px) {
  .live-layout { grid-template-columns: minmax(0, 1fr); }
  .rooms-panel { max-height: 230px; overflow-y: auto; }
  .page-header h1 { font-size: 20px; }
}
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 18px; border-radius: 0; cursor: pointer; font-size: 13px; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn-primary { border-color: var(--e-ink-text); background: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-warn { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
</style>
