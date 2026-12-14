<template>
  <div class="bb-house-admin wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>House 管理</h1>
      </div>
    </header>

    <nav class="season-planner-tabs house-admin-tabs" aria-label="房屋管理">
      <button type="button" :aria-pressed="houseAdminView === 'rooms'" @click="houseAdminView = 'rooms'">房间与位置</button>
      <button type="button" :aria-pressed="houseAdminView === 'rules'" @click="houseAdminView = 'rules'; roomsConfigOpen = true">房间规则</button>
      <button type="button" :aria-pressed="houseAdminView === 'photos'" @click="houseAdminView = 'photos'">照片墙</button>
    </nav>

    <section v-show="houseAdminView === 'rooms'" class="house-admin-live" aria-label="房间与位置">
      <div class="control-card wb-panel">
        <div class="control-header">
          <h3>后院门</h3>
          <div class="door-status" :class="{ open: backyardDoorOpen }">
            {{ backyardDoorOpen ? '已打开' : '已关闭' }}
          </div>
        </div>
        <div class="control-actions">
          <button class="bb-btn" :class="{ 'btn-active': backyardDoorOpen }" @click="toggleDoor(true)">
            打开后院门
          </button>
          <button class="bb-btn bb-btn-danger" :class="{ 'btn-active': !backyardDoorOpen }" @click="toggleDoor(false)">
            关闭后院门
          </button>
          <button class="bb-btn bb-btn-danger" @click="evictBackyard">
            关闭并清空后院
          </button>
        </div>
      </div>
      <div class="locations-section wb-panel">
        <h3>房间内的玩家</h3>
        <div class="locations-grid">
          <div v-for="(data, roomId) in locations" :key="roomId" class="location-card">
            <div class="location-header">
              <span class="location-icon"><BBIcon :name="getRoomIcon(roomId as string)" /></span>
              <span class="location-name">{{ getRoomName(roomId as string) }}</span>
              <span class="location-count">{{ data.players?.length || 0 }} 人</span>
              <button class="bb-btn bb-btn-xs room-chat-btn" @click="goRoomChat(roomId as string)"><BBIcon name="chat" /> 聊天</button>
            </div>
            <div class="location-players">
              <div v-for="p in (data.players || [])" :key="p.playerId" class="location-player">
                <BBAvatar :name="p.playerName" :avatar="p.avatar" size="sm" />
                <span class="player-name">{{ p.playerName }}</span>
                <span class="player-time">{{ formatTime(p.enteredAt) }}</span>
                <select :aria-label="'移动 ' + p.playerName" class="move-select" @change="handleForceMove(p.playerId, ($event.target as any).value); ($event.target as any).value = ''">
                  <option value="">移至...</option>
                  <option v-for="r in allRooms" :key="r.id" :value="r.id" :disabled="r.id === roomId">
                     {{ r.name }}
                  </option>
                </select>
              </div>
              <div v-if="!data.players?.length" class="no-players">空</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-show="houseAdminView === 'rules'" aria-label="房间规则">
      <div class="control-card wb-panel">
        <button type="button" class="control-header control-toggle house-rules-toggle" :aria-expanded="roomsConfigOpen" @click="roomsConfigOpen = !roomsConfigOpen">
          <strong>房间容量、床位与作息</strong>
          <span class="collapse-arrow">{{ roomsConfigOpen ? '▲' : '▼' }}</span>
        </button>

        <div v-show="roomsConfigOpen">
        <div class="house-rules">
          <h3>睡觉与洗澡</h3>
          <div class="rule-row">
            <label>单次睡觉时长</label>
            <input type="number" min="1" max="1440" v-model.number="sleepDurationMinutes" class="bb-input rule-input" />
            <span>分钟（约 {{ sleepDurationHoursText }} 小时）</span>
          </div>
          <div class="rule-row">
            <label>可开始睡觉时间</label>
            <input type="time" v-model="sleepWindowStart" class="bb-input rule-time" />
            <span>至</span>
            <input type="time" v-model="sleepWindowEnd" class="bb-input rule-time" />
            <span class="rule-hint">支持跨日期，例如 22:00 至 02:00；超时未睡将在结束时间被动入睡</span>
          </div>
          <div class="rule-row">
            <label>洗澡后冷却</label>
            <input type="number" min="0" max="1440" v-model.number="showerCooldownMinutes" class="bb-input rule-input" />
            <span>分钟（单次洗澡限时 10 分钟，结束后自动回洗漱间）</span>
          </div>
          <div class="rule-row">
            <button class="bb-btn bb-btn-primary" @click="saveSeason">保存规则</button>
          </div>
        </div>

        <div class="move-rules">
          <label>批量移动耗时</label>
          <input type="number" min="0" max="3600" v-model.number="bulkMoveDuration" class="bb-input rule-input" />
          <span>秒</span>
          <button class="bb-btn bb-btn-xs" @click="applyBulkMoveDuration">应用到全部房间</button>
          <span class="rule-hint">进入目标房间所需时间；0 秒表示立即到达（管理员强制移动不受此限制）</span>
        </div>

        <h3 class="house-room-editor-title">逐个设置房间</h3>
        <div class="room-editor">
          <div v-for="r in allRooms" :key="r.id" class="room-edit-row">
            <span class="re-name"><BBIcon :name="r.icon" /> {{ r.name }}</span>
            <label class="re-field">人数
              <input type="number" min="0" v-model.number="ensureRoomEdit(r).capacity" class="bb-input re-input" />
            </label>
            <label class="re-field">床位
              <input type="number" min="0" v-model.number="ensureRoomEdit(r).bedLimit" class="bb-input re-input" />
            </label>
            <label class="re-field">移动耗时
              <input type="number" min="0" max="3600" v-model.number="ensureRoomEdit(r).moveDuration" class="bb-input re-input" /> 秒
            </label>
            <label class="re-field re-check">
              <input type="checkbox" v-model="ensureRoomEdit(r).canSleep" /> 可睡觉
            </label>
            <button class="bb-btn bb-btn-xs" @click="saveRoom(r.id)">保存</button>
          </div>
        </div>
        </div>
      </div>
    </section>

    <section v-show="houseAdminView === 'photos'" aria-label="餐厅照片墙">
      <div class="photo-wall-section wb-panel">
        <h3>餐厅照片墙（可调整展示顺序）</h3>
        <p class="pw-hint">已淘汰 / 陪审团成员显示为黑白，其余为彩色。</p>
        <PhotoWall :players="photoWall" editable show-names @move="movePhoto" />
        <div class="pw-actions">
          <button class="bb-btn bb-btn-primary" @click="savePhotoWallOrder">保存顺序</button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import {
  bbGetHouseRooms,
  bbGetHouseMap,
  bbAdminGetLocations,
  bbAdminSetDoor,
  bbAdminEvictBackyard,
  bbAdminMovePlayer,
  bbAdminSetRoom,
  bbAdminBulkMoveDuration,
  bbAdminSetSeason,
  bbAdminChatLogs,
  bbGetPhotoWall,
  bbAdminSetPhotoWallOrder
} from '../../../services/bbHouseApi'
import { bbGetSeason } from '../../../services/bbApi'
import type { BBHouseRoomWithCount } from '../../../types/bigbrother'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import PhotoWall from '../../../components/bigbrother/PhotoWall.vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const rooms = ref<BBHouseRoomWithCount[]>([])
const houseAdminView = ref<'rooms' | 'rules' | 'photos'>('rooms')
const roomsConfigOpen = ref(false)
const locations = ref<Record<string, { room: any; players: any[] }>>({})
const backyardDoorOpen = ref(true)

const allRooms = ref<BBHouseRoomWithCount[]>([])

function goRoomChat(roomId: string) {
  router.push({ path: '/games/bigbrother/admin/house-chat', query: { roomId } })
}

// 餐厅照片墙
const photoWall = ref<any[]>([])
async function loadPhotoWall() {
  try { const res = await bbGetPhotoWall(); photoWall.value = res?.players || [] } catch { photoWall.value = [] }
}
function movePhoto(index: number, dir: -1 | 1) {
  const target = index + dir
  if (target < 0 || target >= photoWall.value.length) return
  const arr = [...photoWall.value]
  ;[arr[index], arr[target]] = [arr[target], arr[index]]
  photoWall.value = arr
}
async function savePhotoWallOrder() {
  try {
    await bbAdminSetPhotoWallOrder(photoWall.value.map(p => p.id))
    alert('照片墙顺序已保存')
  } catch (e: any) { alert(e?.message || '保存失败') }
}



const sleepDurationMinutes = ref(360)
const sleepWindowStart = ref('22:00')
const sleepWindowEnd = ref('02:00')
const showerCooldownMinutes = ref(30)
const bulkMoveDuration = ref(10)
const sleepDurationHoursText = computed(() => (Math.max(1, sleepDurationMinutes.value || 0) / 60).toFixed(1))
const roomEdits = reactive<Record<string, { capacity: number | null; bedLimit: number | null; canSleep: boolean; moveDuration: number }>>({})

// 聊天记录
const chatRoomFilter = ref('')
const chatLogs = ref<any[]>([])
const expandedMsgId = ref<string | null>(null)

function toggleDetail(id: string) {
  expandedMsgId.value = expandedMsgId.value === id ? null : id
}

function formatDateTime(t: string) {
  if (!t) return ''
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function loadChatLogs() {
  try {
    const res = await bbAdminChatLogs(chatRoomFilter.value || undefined)
    chatLogs.value = res?.messages || []
  } catch {
    chatLogs.value = []
  }
}

async function saveSeason() {
  try {
    await bbAdminSetSeason({
      sleepDurationMinutes: Math.max(1, Math.round(sleepDurationMinutes.value || 360)),
      sleepWindowStart: sleepWindowStart.value,
      sleepWindowEnd: sleepWindowEnd.value,
      showerCooldownMinutes: Math.max(0, Math.round(showerCooldownMinutes.value || 0))
    })
    alert('作息规则已保存')
  } catch (e: any) {
    alert(e?.message || '保存失败')
  }
}

// 保证房间编辑表单对象一定存在（避免渲染期访问 undefined.capacity）
function ensureRoomEdit(room: any) {
  const id = room?.id
  if (!id) return { capacity: null, bedLimit: null, canSleep: false, moveDuration: 10 }
  if (!roomEdits[id]) {
    roomEdits[id] = {
      capacity: room.capacity ?? null,
      bedLimit: room.bedLimit ?? null,
      canSleep: !!room.canSleep,
      moveDuration: room.moveDuration ?? 10
    }
  }
  return roomEdits[id]
}

async function applyBulkMoveDuration() {
  try {
    await bbAdminBulkMoveDuration(Math.max(0, Math.round(bulkMoveDuration.value || 0)))
    for (const r of allRooms.value) {
      if (roomEdits[r.id]) roomEdits[r.id].moveDuration = Math.max(0, Math.round(bulkMoveDuration.value || 0))
    }
    alert('已批量更新所有房间的移动耗时')
  } catch (e: any) {
    alert(e?.message || '批量更新失败')
  }
}

async function saveRoom(roomId: string) {
  const e = roomEdits[roomId]
  if (!e) return
  try {
    await bbAdminSetRoom({
      roomId,
      capacity: e.capacity === null || e.capacity === ('' as any) ? null : Number(e.capacity),
      bedLimit: e.bedLimit === null || e.bedLimit === ('' as any) ? null : Number(e.bedLimit),
      canSleep: e.canSleep,
      moveDuration: Math.max(0, Math.round(Number(e.moveDuration) || 0))
    })
    alert('已保存')
  } catch (err: any) {
    alert(err?.message || '保存失败')
  }
}

function getRoomIcon(roomId: string) {
  return allRooms.value.find(r => r.id === roomId)?.icon || '🏠'
}
function getRoomName(roomId: string) {
  return allRooms.value.find(r => r.id === roomId)?.name || roomId
}

function formatTime(t: string) {
  if (!t) return ''
  const d = new Date(t)
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
}

let rulesLoaded = false

async function loadData() {
  try {
    const [roomsRes, locRes, mapRes] = await Promise.all([
      bbGetHouseRooms(),
      bbAdminGetLocations(),
      bbGetHouseMap()
    ])
    allRooms.value = roomsRes || []
    rooms.value = allRooms.value
    locations.value = locRes || {}
    // 先同步初始化房间编辑表单，避免渲染时访问未定义的 roomEdits[id]
    for (const r of allRooms.value) {
      if (!roomEdits[r.id]) {
        roomEdits[r.id] = {
          capacity: (r as any).capacity ?? null,
          bedLimit: (r as any).bedLimit ?? null,
          canSleep: !!(r as any).canSleep,
          moveDuration: (r as any).moveDuration ?? 10
        }
      }
    }
    // 获取后院门状态
    backyardDoorOpen.value = mapRes?.backyardDoorOpen ?? true
    await loadPhotoWall()
    // 作息规则（仅首次加载，避免覆盖正在编辑的值）
    if (!rulesLoaded) {
      bulkMoveDuration.value = (allRooms.value[0] as any)?.moveDuration ?? 10
      try {
        const s = await bbGetSeason()
        if (s) {
          sleepDurationMinutes.value = (s as any).sleepDurationMinutes ?? 360
          sleepWindowStart.value = (s as any).sleepWindowStart || '22:00'
          sleepWindowEnd.value = (s as any).sleepWindowEnd || '02:00'
          showerCooldownMinutes.value = (s as any).showerCooldownMinutes ?? 30
        }
      } catch {}
      rulesLoaded = true
    }
  } catch (e) {
    console.error(e)
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  loadData()
  // 每 5 秒自动刷新玩家位置总览
  refreshTimer = setInterval(loadData, 5000)
})
onUnmounted(() => {
  if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null }
})

async function toggleDoor(isOpen: boolean) {
  try {
    await bbAdminSetDoor('backyard_door', isOpen)
    backyardDoorOpen.value = isOpen
    await loadData()
  } catch (e: any) {
    alert(e?.message || '操作失败')
  }
}

async function evictBackyard() {
  if (!confirm('确定关闭后院门并将所有后院玩家移到客厅？')) return
  try {
    const res = await bbAdminEvictBackyard()
    backyardDoorOpen.value = false
    alert(`已清空后院，${res?.movedPlayers?.length || 0} 名玩家被移至客厅`)
    await loadData()
  } catch (e: any) {
    alert(e?.message || '操作失败')
  }
}

async function handleForceMove(playerId: string, targetRoomId: string) {
  if (!targetRoomId) return
  try {
    await bbAdminMovePlayer(playerId, targetRoomId)
    await loadData()
  } catch (e: any) {
    alert(e?.message || '移动失败')
  }
}
</script>
<style scoped>
.bb-house-admin { max-width: 1200px; margin: 0 auto; }
.page-header { margin-bottom: 20px; }
.page-header h1 { font-size: 22px; font-weight: 600; color: var(--e-ink-text); margin: 0; }

.control-card {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  padding: 16px 20px;
  margin-bottom: 20px;
}
.control-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.control-header h3 { margin: 0; font-size: 16px; color: var(--e-ink-text); }
.control-toggle { cursor: pointer; user-select: none; }
.collapse-arrow { font-size: 12px; color: var(--e-ink-text); }
.door-status { font-size: 13px; font-weight: 600; color: var(--e-ink-muted); }
.door-status.open { color: var(--e-ink-text); }
.control-actions { display: flex; gap: 10px; }

.bb-select, .bb-input {
  padding: 8px 12px;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  color: var(--e-ink-text);
  font-size: 13px;
  outline: none;
}
.bb-input { flex: 1; min-width: 180px; }
.bb-select:focus, .bb-input:focus { border-color: var(--e-ink-text); }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }

.house-rules {
  display: flex; flex-direction: column; gap: 10px;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  padding: 12px 14px; margin-bottom: 8px;
}
.rule-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; color: var(--e-ink-muted); }
.rule-row > label { color: var(--e-ink-muted); min-width: 108px; }
.rule-input { max-width: 90px; flex: none; }
.rule-time { max-width: 120px; flex: none; }
.rule-hint { color: var(--e-ink-muted); font-size: 12px; }
.move-rules {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  padding: 10px 14px; margin-top: 8px; font-size: 13px; color: var(--e-ink-muted);
}
.move-rules > label { color: var(--e-ink-muted); }
.room-editor { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.room-edit-row {
  display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  font-size: 13px; color: var(--e-ink-text); padding: 6px 0; border-bottom: 1px solid var(--e-ink-rule-soft);
}
.re-name { min-width: 110px; }
.re-field { display: flex; align-items: center; gap: 4px; color: var(--e-ink-muted); font-size: 12px; }
.re-input { width: 70px; }
.re-check { gap: 4px; }

.bb-btn {
  background: transparent;
  border: 1px solid var(--e-ink-rule);
  color: var(--e-ink-text);
  padding: 8px 16px;
  border-radius: 0;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn.btn-active { background: var(--e-ink-panel); border-color: var(--e-ink-text); }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger:hover { background: var(--e-ink-panel); }

.locations-section h3 {
  font-size: 16px;
  color: var(--e-ink-text);
  margin: 0 0 14px;
}
.locations-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.location-card {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  overflow: hidden;
}
.location-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: var(--e-ink-paper);
  border-bottom: 1px solid var(--e-ink-rule-soft);
}
.location-icon { font-size: 16px; }
.location-name { flex: 1; font-size: 13px; font-weight: 600; color: var(--e-ink-text); }
.location-count { font-size: 11px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); padding: 2px 8px; border-radius: 0; }
.room-chat-btn { margin-left: auto; }

.location-players { padding: 8px 14px; }
.location-player {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 12px;
}
.player-name { color: var(--e-ink-text); min-width: 60px; }
.player-time { color: var(--e-ink-muted); font-size: 11px; }
.move-select {
  margin-left: auto;
  padding: 2px 4px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  color: var(--e-ink-muted);
  font-size: 11px;
  cursor: pointer;
}
.move-select option { background: var(--e-ink-paper); color: var(--e-ink-text); }
.no-players { color: var(--e-ink-muted); font-size: 12px; padding: 4px 0; }

.chat-logs-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.chat-logs-header h3 { margin: 0; }
.chat-logs { display: flex; flex-direction: column; gap: 8px; }
.chat-log-item { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 10px 12px; }
.cl-head { display: flex; align-items: center; gap: 10px; font-size: 12px; }
.cl-room { color: var(--e-ink-muted); }
.cl-sender { color: var(--e-ink-text); font-weight: 600; }
.cl-time { color: var(--e-ink-muted); margin-left: auto; }
.cl-content { color: var(--e-ink-text); font-size: 13px; margin-top: 6px; }
.cl-detail { margin-top: 8px; font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-radius: 0; padding: 6px 10px; }
.photo-wall-section { margin: 24px 0; }
.photo-wall-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 6px; }
.pw-hint { font-size: 12px; color: var(--e-ink-muted); margin: 0 0 12px; }
.pw-actions { margin-top: 12px; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 18px; border-radius: 0; cursor: pointer; font-size: 13px; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn-primary { border-color: var(--e-ink-text); background: var(--e-ink-text); color: var(--e-ink-paper); }

@media (max-width: 900px) {
  .control-card { padding: 14px; }
  .room-edit-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 12px;
    padding: 10px 0;
  }
  .re-name { grid-column: 1 / -1; min-width: 0; font-weight: 600; }
  .re-field { justify-content: space-between; }
  .re-input { width: 90px; }
  .room-edit-row > .bb-btn-xs { grid-column: 1 / -1; justify-self: start; }
  .locations-grid { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
}

@media (max-width: 560px) {
  .control-card { padding: 12px; }
  .house-rules, .move-rules { padding: 10px; }
  .move-rules { align-items: stretch; }
  .move-rules .rule-hint { flex-basis: 100%; }
  .rule-row > label { min-width: 0; width: 100%; }
  .rule-input, .rule-time { max-width: none; width: 100%; }
  .room-edit-row { grid-template-columns: 1fr; }
  .locations-grid { grid-template-columns: 1fr; }
}
</style>
