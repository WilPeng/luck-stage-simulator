<template>
  <div class="bb-house wb-page">
    <!-- 位置未确定前，全屏 loading，避免默认显示 living_room -->
    <div v-if="!locationLoaded" class="house-loading-overlay">
      <div class="loading-spinner"></div>
      <div class="loading-text">正在确定你的位置…</div>
    </div>

    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>BB House</h1>
      </div>
      <div class="wb-page-tools">
        <div class="header-meta">
          <NotificationSettings />
          <button v-if="canSleepHere && !isSleeping && !isShowering" class="bb-btn bb-btn-sm" :disabled="!canStartSleep" @click="doSleep"><BBIcon name="moon" /> 睡觉</button>
          <span class="location-tag">
            <BBIcon name="pin" /> {{ currentRoomName }}
          </span>
          <span class="ws-status" :class="{ connected: house.connected.value }">
            {{ house.connected.value ? '在线' : '离线' }}
          </span>
        </div>
      </div>
    </header>

    <!-- 浏览器通知权限申请 -->
    <div v-if="showNotifyBanner" class="notify-banner">
      <div class="notify-banner-main">
        <span class="notify-banner-icon"><BBIcon name="bell" /></span>
        <span>开启浏览器通知后，即使切换到其他页面，也能收到房间新消息和比赛召集提醒。</span>
      </div>
      <div class="notify-banner-actions">
        <button class="bb-btn bb-btn-sm" @click="enableBrowserNotify">允许通知</button>
        <button class="bb-btn bb-btn-sm bb-btn-outline" @click="dismissNotifyBanner">暂不</button>
      </div>
    </div>

    <!-- 特殊区域锁定提示（初入屋 / 陪审屋） -->
    <div v-if="houseLocked" class="locked-banner">
      <BBIcon name="lock" /> {{ houseLockReason || '你当前处于特殊区域，只能由管理员安排移动' }}
    </div>

    <!-- HOH / 同行邀请改为在聊天框内显示 -->

    <!-- HOH 门铃提示（房内的人收到） -->
    <div v-if="doorbellNotice" class="doorbell-banner">
      <span class="doorbell-icon"><BBIcon name="bell" /></span>
      <span class="doorbell-text">{{ doorbellNotice }}</span>
      <button v-if="canControlHohDoor" class="bb-btn bb-btn-sm" @click="toggleHohDoor(true)">开门</button>
    </div>

    <!-- 洗澡提示 -->
    <div v-if="isShowering && !isSleeping" class="shower-banner">
      <BBIcon name="water" /> 洗澡中（{{ showerSecondsLeft }}s 后自动结束，只能看到浴室消息）
    </div>

    <!-- 移动中提示 -->
    <div v-if="moving" class="moving-banner">
      <span class="moving-spinner"></span>
      <span>
        <BBIcon name="door" /> 你正在前往 {{ movingTargetName }}……
        <template v-if="moveSecondsLeft > 0">（剩余 {{ moveSecondsLeft }}s）</template>
        <span class="moving-hint">移动中无法接收任何房间消息</span>
      </span>
    </div>

    <!-- 餐厅：照片墙（页面顶部整宽展示） -->
    <div v-if="currentRoomId === 'dining_room'" class="photo-wall-top">
      <PhotoWall :players="photoWallPlayers" />
    </div>

    <!-- 手机端：移动/操作 与 聊天 两个标签页 -->
    <div class="mobile-tabs" role="group" aria-label="房屋视图">
      <button
        class="mobile-tab"
        :class="{ active: mobileTab === 'move' }" :aria-pressed="mobileTab === 'move'"
        @click="mobileTab = 'move'"
      ><BBIcon name="pin" /> 移动 / 操作</button>
      <button
        class="mobile-tab"
        :class="{ active: mobileTab === 'chat' }" :aria-pressed="mobileTab === 'chat'"
        @click="mobileTab = 'chat'"
      ><BBIcon name="chat" /> 聊天</button>
    </div>

    <div class="house-layout">
      <!-- 左侧：房屋地图 -->
      <div class="house-left" :class="{ 'mobile-active': mobileTab === 'move' }">
        <div class="map-wrap" :class="{ locked: isShowering || isSleeping || moving }">
          <h2 class="wb-map-title">房屋地图</h2>
          <HouseMap
            :rooms="rooms"
            :currentRoomId="currentRoomId"
            :reachableRooms="reachableRooms"
            :backyardDoorOpen="backyardDoorOpen"
            :hohDoorOpen="hohDoorOpen"
            :showBackyardDoor="canSeeBackyardDoor"
            :showHohDoor="canSeeHohDoor"
            @select-room="handleMove"
          />
        </div>

        <!-- HOH 房门控制 / 门铃 -->
        <div class="wb-house-actions" role="region" aria-label="当前位置可用操作">
          <div v-if="canControlHohDoor || atHohDoor" class="hoh-door-panel">
            <div class="hoh-door-title">
              <BBIcon name="door" /> HOH 房门：<span :class="hohDoorOpen ? 'open' : 'closed'">{{ hohDoorOpen ? '已打开' : '已关闭' }}</span>
            </div>
            <div v-if="canControlHohDoor" class="hoh-door-actions">
              <button class="bb-btn bb-btn-sm" :class="{ 'btn-active': hohDoorOpen }" @click="toggleHohDoor(true)">打开门</button>
              <button class="bb-btn bb-btn-sm" :class="{ 'btn-active': !hohDoorOpen }" @click="toggleHohDoor(false)">关闭门</button>
            </div>
            <div v-if="atHohDoor && !hohDoorOpen" class="doorbell-row">
              <button class="bb-btn bb-btn-sm" @click="ringDoorbell"><BBIcon name="bell" /> 按门铃</button>
              <span class="doorbell-hint">门已关闭，按门铃通知房内的人</span>
            </div>
            <div v-if="doorbellSentNotice" class="doorbell-sent">{{ doorbellSentNotice }}</div>
          </div>

          <!-- 睡觉 -->
          <div v-if="canSleepHere" class="action-panel">
            <button class="bb-btn bb-btn-sm" :disabled="!canStartSleep" @click="doSleep"><BBIcon name="moon" /> 睡觉</button>
            <span v-if="myState.sleepCompleted" class="action-hint">本睡眠周期已完成</span>
            <span v-else-if="!myState.canSleepNow" class="action-hint">
              可睡觉时间 {{ myState.sleepWindowStart }} - {{ myState.sleepWindowEnd }}
            </span>
            <span v-else class="action-hint">单次睡眠约 {{ sleepDurationText }}</span>
          </div>

          <!-- 洗漱间：查看浴室内有谁 -->
          <div v-if="currentRoomId === 'washroom'" class="washroom-panel">
            <div class="washroom-title">洗漱间 · 浴室内</div>
            <div v-if="showerCooldownActive" class="washroom-cooldown">
              <BBIcon name="water" /> 洗澡冷却中，约 {{ showerCooldownText }} 后可再次洗澡
            </div>
            <div v-if="washroomBathroomPlayers.length" class="washroom-list">
              <div v-for="p in washroomBathroomPlayers" :key="p.playerId" class="washroom-player">
                <BBAvatar :name="p.playerName" :avatar="p.avatar" size="sm" />
                <span>{{ p.playerName }}</span>
              </div>
            </div>
            <div v-else class="washroom-empty">浴室目前无人</div>
          </div>

          <!-- 邀请同房间玩家一起移动 -->
          <div v-if="!isSleeping && !isShowering && !moving && coMoveCandidates.length && coMoveRooms.length" class="comove-panel">
            <div class="comove-title"><BBIcon name="users" /> 邀请同房间玩家一起移动</div>
            <div class="comove-row">
              <select aria-label="邀请同行的房客" v-model="coMoveTargetId" class="invite-select">
                <option value="">选择玩家…</option>
                <option v-for="p in coMoveCandidates" :key="p.playerId" :value="p.playerId">{{ p.playerName }}</option>
              </select>
              <select aria-label="同行的目标房间" v-model="coMoveRoomId" class="invite-select">
                <option value="">选择目标房间…</option>
                <option v-for="r in coMoveRooms" :key="r.id" :value="r.id">
                   {{ r.name }}（{{ r.moveDuration ?? 10 }}秒）
                </option>
              </select>
              <button class="bb-btn bb-btn-sm" :disabled="!coMoveTargetId || !coMoveRoomId" @click="handleInviteCoMove">邀请</button>
            </div>
            <div v-if="coMovePendingName" class="action-hint co-move-pending">
              <span>已邀请 {{ coMovePendingName }}，等待同意…</span>
              <button class="bb-btn bb-btn-xs" @click="handleCancelCoMoveInvite">取消邀请</button>
            </div>
            <div v-if="coMoveNotice" class="invite-notice">{{ coMoveNotice }}</div>
          </div>

          <!-- HOH 房间：监控（房内所有人可见）+ 邀请/睡眠同意（仅 HOH） -->
          <div v-if="showMonitor" class="hoh-panel">
            <div class="hoh-panel-title"><BBIcon name="crown" /> House Monitor</div>
            <div v-if="hohMonitor.length" class="monitor-grid">
              <div v-for="r in hohMonitor" :key="r.roomId" class="monitor-item">
                <span class="monitor-icon"><BBIcon :name="r.icon" /></span>
                <span class="monitor-name">{{ r.roomName }}</span>
                <span class="monitor-count">{{ r.count }}</span>
              </div>
            </div>

            <template v-if="isHoh">
              <div class="hoh-divider"></div>
              <div class="hoh-panel-title">邀请进入 HOH Room</div>
              <div v-if="declineNotice" class="invite-notice">{{ declineNotice }}</div>
              <div class="invite-row">
                <select v-model="inviteTargetId" class="invite-select">
                  <option value="">选择玩家…</option>
                  <option v-for="p in inviteCandidates" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
                <button class="bb-btn bb-btn-sm" :disabled="!inviteTargetId" @click="handleInvite">邀请</button>
              </div>
              <div v-if="pendingInvites.length" class="pending-list">
                <div v-for="pid in pendingInvites" :key="pid" class="pending-item">
                  <span><BBIcon name="clock" /> {{ playerName(pid) }} 等待回应</span>
                  <button class="bb-btn bb-btn-xs" @click="handleCancelInvite(pid)">撤销</button>
                </div>
              </div>
              <div v-if="cancelNotice" class="invite-notice">{{ cancelNotice }}</div>

              <div class="hoh-divider"></div>
              <div class="hoh-panel-title"><BBIcon name="moon" /> 允许在 HOH 房睡觉</div>
              <div class="hoh-sleep-row">
                <select v-model="hohApprovedPlayerId" class="invite-select approve-select" @change="handleApprovalChange">
                  <option value="">不选择任何人</option>
                  <option v-for="p in approveCandidates" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
                <span class="approve-hint">最多只能选择 1 人</span>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- 右侧：房间聊天 -->
      <div class="house-right" :class="{ 'mobile-active': mobileTab === 'chat' }">
        <RoomChat
          :roomId="currentRoomId"
          :roomName="currentRoomName"
          :roomIcon="currentRoomIcon"
          :messages="messages"
          :presencePlayers="presencePlayers"
          :connected="house.connected.value"
          :hasMore="hasMore"
          :loading="loadingMore"
          :active="mobileTab === 'chat'"
          :hohInvite="inviteData"
          :moveInvite="moveInviteData"
          @send="handleSend"
          @load-more="handleLoadMore"
          @accept-hoh-invite="handleAcceptInvite"
          @decline-hoh-invite="handleDeclineInvite"
          @accept-move-invite="handleAcceptMoveInvite"
          @decline-move-invite="handleDeclineMoveInvite"
          @jump-history="handleJumpHistory"
        />
      </div>
    </div>

    <!-- 管理员广播提示框 -->
    <div v-if="broadcastData" class="broadcast-overlay" @click.self="broadcastData = null">
      <div class="broadcast-modal">
        <div class="broadcast-icon"><BBIcon :name="broadcastData.type === 'invite' ? 'megaphone' : 'bell'" /></div>
        <div class="broadcast-title">{{ broadcastData.type === 'invite' ? '管理员邀请' : '管理员通知' }}</div>
        <div class="broadcast-msg">{{ broadcastData.message }}</div>
        <div v-if="broadcastData.type === 'invite' && broadcastData.roomName" class="broadcast-room">
          <BBIcon name="pin" /> 已带你前往「{{ broadcastData.roomName }}」
        </div>
        <div class="broadcast-from">—— {{ broadcastData.from }}</div>
        <div class="broadcast-actions">
          <button class="bb-btn bb-btn-sm" @click="broadcastData = null">知道了</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { useHouseSocket, type HouseMessage, type HousePlayer } from '../../../composables/useHouseSocket'
import {
  bindAudioUnlock,
  playNotificationSound,
  refreshNotificationPermission,
  requestNotificationPermission,
  showBrowserNotification,
  useBbNotification
} from '../../../composables/useBbNotification'
import { bbGetMyLocation, bbGetReachableRooms, bbMoveToRoom, bbGetHouseRooms, bbGetRoomPlayers, bbGetMyState, bbSleep, bbSleepWake, bbSleepApprove, bbGetPhotoWall } from '../../../services/bbHouseApi'
import { bbGetActiveHouseguests, bbGetCurrentHoh } from '../../../services/bbApi'
import HouseMap from '../../../components/bigbrother/house/HouseMap.vue'
import RoomChat from '../../../components/bigbrother/house/RoomChat.vue'
import PhotoWall from '../../../components/bigbrother/PhotoWall.vue'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import NotificationSettings from '../../../components/bigbrother/house/NotificationSettings.vue'
import type { BBHouseRoomWithCount, BBHohMonitorRoom } from '../../../types/bigbrother'

const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()
const house = useHouseSocket()
const notify = useBbNotification()
const NOTIFY_BANNER_KEY = 'bb:notify-banner-dismissed'
const notifyBannerDismissed = ref((() => {
  try { return sessionStorage.getItem(NOTIFY_BANNER_KEY) === '1' } catch { return false }
})())
const showNotifyBanner = computed(() =>
  notify.enabled && notify.permission === 'default' && !notifyBannerDismissed.value
)

const currentRoomId = ref('living_room')
const mobileTab = ref<'move' | 'chat'>('move')
function isMobileView() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 970px)').matches
}
const locationLoaded = ref(false)
const rooms = ref<BBHouseRoomWithCount[]>([])
const reachableRooms = ref<any[]>([])
const houseLocked = ref(false)
const houseLockReason = ref('')
const photoWallPlayers = ref<any[]>([])

async function loadPhotoWall() {
  if (currentRoomId.value !== 'dining_room') { photoWallPlayers.value = []; return }
  try {
    const res = await bbGetPhotoWall()
    photoWallPlayers.value = res?.players || []
  } catch { photoWallPlayers.value = [] }
}
const messages = ref<HouseMessage[]>([])
const presencePlayers = ref<HousePlayer[]>([])
const hohMonitor = ref<BBHohMonitorRoom[]>([])
const backyardDoorOpen = ref(true)
const hohDoorOpen = ref(false)
const doorbellNotice = ref('')
const doorbellSentNotice = ref('')
const moving = ref(false)
const movingTargetName = ref('')
const moveEndsAt = ref<string | null>(null)
const hasMore = ref(true)
const loadingMore = ref(false)
const inviteData = ref<{ hohName: string; hohId: string; roomId: string } | null>(null)
const cancelNotice = ref('')
const broadcastData = ref<{ type: string; roomId: string | null; roomName?: string; roomIcon?: string; message: string; from: string } | null>(null)

// 睡眠 / 洗澡
const myState = ref<any>({
  isSleeping: false, wakeAt: null, sleepStartedAt: null,
  isShowering: false, showerStartedAt: null, lastShowerDate: null,
  showerCooldownUntil: null,
  isMoving: false, moveToRoomId: null, moveEndsAt: null, moveDurationSeconds: null,
  sleepCompleted: false, canSleepNow: false,
  sleepWindowStart: '22:00', sleepWindowEnd: '02:00', sleepDurationMinutes: 360,
  hohApprovedPlayerId: null,
  today: '', hohSleepAllowed: true
})
const nowTs = ref(Date.now())
const washroomBathroomPlayers = ref<any[]>([])

// HOH 相关：周 HOH（BBHohRecord）> 终局 FHOH 回退
const currentHohId = ref<string | null>(null)
const myId = computed(() => authStore.currentUser?.id || '')
const isHoh = computed(() => currentHohId.value === myId.value)

// HOH 邀请 UI
const activePlayers = ref<{ id: string; name: string; avatar: string | null }[]>([])
const inviteTargetId = ref('')
const pendingInvites = ref<string[]>([])
const declineNotice = ref('')
const hohApprovedPlayerId = ref('')

// 同行邀请
const moveInviteData = ref<{ inviterId: string; inviterName: string; targetRoomId: string; roomName: string } | null>(null)
const coMoveTargetId = ref('')
const coMoveRoomId = ref('')
const coMovePendingName = ref('')
const coMoveNotice = ref('')

const currentRoomDef = computed(() => rooms.value.find(r => r.id === currentRoomId.value))
const currentRoomName = computed(() => currentRoomDef.value?.name || currentRoomId.value)
const currentRoomIcon = computed(() => currentRoomDef.value?.icon || '🏠')

const atHohDoor = computed(() => currentRoomId.value === 'hoh_door')
const canControlHohDoor = computed(() =>
  currentRoomId.value === 'hoh_room' || (isHoh.value && currentRoomId.value === 'hoh_door')
)
// 门状态可见范围
const canSeeBackyardDoor = computed(() => currentRoomId.value === 'living_room' || currentRoomId.value === 'backyard')
const canSeeHohDoor = computed(() => currentRoomId.value === 'hoh_room' || currentRoomId.value === 'hoh_door')

// 睡眠 / 洗澡（赛季结束并公开聊天记录后解除限制，方便所有房客自由移动）
const seasonEnded = computed(() => !!seasonStore.season?.allChatsRevealed)
const isSleeping = computed(() => !!myState.value.isSleeping && !seasonEnded.value)
const isShowering = computed(() => !!myState.value.isShowering && !seasonEnded.value)
const canSleepHere = computed(() => !!currentRoomDef.value?.canSleep)
const wakeReady = computed(() => myState.value.wakeAt ? nowTs.value >= new Date(myState.value.wakeAt).getTime() : false)
const sleepCountdown = computed(() => {
  if (!myState.value.wakeAt) return ''
  const ms = Math.max(0, new Date(myState.value.wakeAt).getTime() - nowTs.value)
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return `${h}小时${m}分`
})
const showerSecondsLeft = computed(() => {
  if (!myState.value.showerStartedAt) return 0
  return Math.max(0, Math.ceil((new Date(myState.value.showerStartedAt).getTime() + 10 * 60 * 1000 - nowTs.value) / 1000))
})
const moveSecondsLeft = computed(() => {
  if (!moveEndsAt.value) return 0
  return Math.max(0, Math.ceil((new Date(moveEndsAt.value).getTime() - nowTs.value) / 1000))
})
const canStartSleep = computed(() => !!myState.value.canSleepNow && !myState.value.sleepCompleted)
const sleepDurationText = computed(() => {
  const minutes = Math.max(1, Number(myState.value.sleepDurationMinutes) || 360)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} 小时 ${m} 分钟` : `${h} 小时`
})
const showerCooldownActive = computed(() => {
  if (!myState.value.showerCooldownUntil) return false
  return new Date(myState.value.showerCooldownUntil).getTime() > nowTs.value
})
const showerCooldownText = computed(() => {
  if (!myState.value.showerCooldownUntil) return ''
  const ms = new Date(myState.value.showerCooldownUntil).getTime() - nowTs.value
  if (ms <= 0) return ''
  const mins = Math.ceil(ms / 60000)
  return mins < 60 ? `${mins} 分钟` : `${Math.floor(mins / 60)} 小时 ${mins % 60} 分钟`
})
const showMonitor = computed(() => currentRoomId.value === 'hoh_room')
const approveCandidates = computed(() => activePlayers.value.filter(p => p.id !== myId.value))

const inviteCandidates = computed(() => {
  const inRoom = new Set(presencePlayers.value.map(p => p.playerId))
  const pending = new Set(pendingInvites.value)
  return activePlayers.value.filter(p => p.id !== myId.value && !inRoom.has(p.id) && !pending.has(p.id))
})

const coMoveCandidates = computed(() =>
  presencePlayers.value.filter(p => p.playerId !== myId.value)
)
const coMoveRooms = computed(() =>
  (reachableRooms.value as any[]).filter(r => r.canEnter || r.isFull)
)

// Socket 事件绑定
house.onHistory.value = (data) => {
  if (data.roomId === currentRoomId.value) {
    messages.value = data.messages
    hasMore.value = data.messages.length >= 50
  }
}

house.onNewMessage.value = (data) => {
  if (data.roomId === currentRoomId.value) {
    messages.value.push(data.message)
    // 房间内其他玩家发来新消息：播放消息提示音（自己发送的不提醒）
    if (data.message.senderId !== myId.value && data.message.senderId !== 'system') {
      playNotificationSound('message')
      const preview = data.message.content.length > 100
        ? `${data.message.content.slice(0, 100)}…`
        : data.message.content
      showBrowserNotification(
        `BB House · ${currentRoomName.value}`,
        `${data.message.senderName}：${preview}`,
        `bb-room-${data.roomId}`
      )
    }
  }
}

house.onOlderMessages.value = (data) => {
  if (data.roomId === currentRoomId.value && data.messages.length > 0) {
    messages.value = [...data.messages, ...messages.value]
    if (data.messages.length < 50) hasMore.value = false
  }
  loadingMore.value = false
}

house.onHistoryJump.value = (data) => {
  if (data.roomId === currentRoomId.value) {
    messages.value = data.messages
    hasMore.value = !!data.hasMoreBefore
  }
  loadingMore.value = false
}

house.onPlayerJoined.value = (data) => {
  if (data.roomId === currentRoomId.value) {
    messages.value.push({
      id: `sys_${Date.now()}`,
      senderId: 'system',
      senderName: 'System',
      senderRole: 'system',
      senderAvatar: null,
      content: `${data.playerName} 进入了房间`,
      chatType: 'room',
      roomId: data.roomId,
      gameId: 'bigbrother',
      createdAt: data.at || new Date().toISOString()
    })
  }
}

house.onPlayerLeft.value = (data) => {
  if (data.roomId === currentRoomId.value) {
    messages.value.push({
      id: `sys_${Date.now()}`,
      senderId: 'system',
      senderName: 'System',
      senderRole: 'system',
      senderAvatar: null,
      content: `${data.playerName} 离开了房间`,
      chatType: 'room',
      roomId: data.roomId,
      gameId: 'bigbrother',
      createdAt: data.at || new Date().toISOString()
    })
  }
}

house.onRoomPresence.value = (data) => {
  if (data.roomId === currentRoomId.value) {
    presencePlayers.value = data.players
  }
}

house.onDoorUpdate.value = (data) => {
  if (data.doorId === 'backyard_door') {
    backyardDoorOpen.value = data.isOpen
    // 更新 seasonStore
    if (seasonStore.season) {
      (seasonStore.season as any).backyardDoorOpen = data.isOpen
    }
  } else if (data.doorId === 'hoh_door') {
    hohDoorOpen.value = data.isOpen
  }
  // 门开关影响可前往房间，刷新可达列表
  loadData()
}

house.onHohDoorbell.value = (data) => {
  doorbellNotice.value = `${data.playerName} 在 HOH 房门口按了门铃`
  window.setTimeout(() => { doorbellNotice.value = '' }, 6000)
}

house.onHohDoorbellSent.value = () => {
  doorbellSentNotice.value = '已按门铃，等待房内回应…'
  window.setTimeout(() => { doorbellSentNotice.value = '' }, 5000)
}

house.onMonitorUpdate.value = (data) => {
  hohMonitor.value = data as any
}

house.onInviteReceived.value = (data) => {
  inviteData.value = data
  if (isMobileView()) mobileTab.value = 'chat'
}

house.onInviteAccepted.value = (data) => {
  pendingInvites.value = pendingInvites.value.filter(id => id !== data.playerId)
}

house.onInviteDeclined.value = (data) => {
  pendingInvites.value = pendingInvites.value.filter(id => id !== data.playerId)
  declineNotice.value = `${data.playerName} 拒绝了你的邀请`
  window.setTimeout(() => { declineNotice.value = '' }, 4000)
}

house.onInviteCancelled.value = (data) => {
  if (data.playerId) {
    // HOH 侧：移除待回应
    pendingInvites.value = pendingInvites.value.filter(id => id !== data.playerId)
  }
  if (data.hohId) {
    // 被邀请者侧：邀请被撤销
    inviteData.value = null
    cancelNotice.value = 'HOH 撤销了邀请'
    window.setTimeout(() => { cancelNotice.value = '' }, 4000)
  }
}

house.onMoveInviteReceived.value = (data) => {
  moveInviteData.value = data
  if (isMobileView()) mobileTab.value = 'chat'
}

house.onMoveInviteSent.value = (data) => {
  coMovePendingName.value = data.targetPlayerName
  coMoveNotice.value = ''
}

house.onMoveInviteAccepted.value = (data) => {
  coMovePendingName.value = ''
  coMoveNotice.value = `${data.playerName} 同意了同行邀请`
  window.setTimeout(() => { coMoveNotice.value = '' }, 4000)
}

house.onMoveInviteDeclined.value = (data) => {
  coMovePendingName.value = ''
  coMoveNotice.value = `${data.playerName} 拒绝了同行邀请`
  window.setTimeout(() => { coMoveNotice.value = '' }, 4000)
}

house.onMoveInviteCancelled.value = (data) => {
  if (data.targetPlayerId) {
    // 邀请人侧：自己取消，或被新的邀请替代
    coMovePendingName.value = ''
    coMoveNotice.value = '已取消同行邀请'
    window.setTimeout(() => { coMoveNotice.value = '' }, 4000)
  }
  if (data.inviterId) {
    // 被邀请人侧：邀请已取消
    moveInviteData.value = null
  }
}

house.onBroadcast.value = (data) => {
  broadcastData.value = data
}

house.onSleepForced.value = (data) => {
  myState.value = {
    ...myState.value,
    isSleeping: true,
    sleepStartedAt: new Date().toISOString(),
    wakeAt: data.wakeAt,
    sleepCompleted: true,
    lastSleepDate: data.sleepCycleDate || myState.value.lastSleepDate,
    sleepDurationMinutes: data.sleepDurationMinutes || myState.value.sleepDurationMinutes
  }
}

house.onMoveStarted.value = (data) => {
  beginMoving(data)
}

house.onForceMoved.value = (data) => {
  moving.value = false
  moveEndsAt.value = null
  currentRoomId.value = data.targetRoomId
  house.currentRoomId.value = data.targetRoomId
  messages.value = []
  presencePlayers.value = []
  hasMore.value = true
  inviteData.value = null
  // 服务端已切换 socket 房间并推送历史
  loadData()
}

function beginMoving(data: { toRoomId: string; roomName?: string; endsAt?: string | null; durationSeconds?: number }) {
  moving.value = true
  const targetDef = rooms.value.find(r => r.id === data.toRoomId)
  movingTargetName.value = data.roomName || targetDef?.name || data.toRoomId
  moveEndsAt.value = data.endsAt || (data.durationSeconds != null ? new Date(Date.now() + data.durationSeconds * 1000).toISOString() : null)
  messages.value = []
  presencePlayers.value = []
  hasMore.value = true
  myState.value = { ...myState.value, isMoving: true, moveToRoomId: data.toRoomId, moveEndsAt: moveEndsAt.value }
}

house.onError.value = (data) => {
  console.error('[BBHouse]', data.error)
}

async function loadHoh() {
  const hoh = await bbGetCurrentHoh()
  currentHohId.value = hoh?.winnerId || seasonStore.season?.fhohId || null
}

async function loadData() {
  try {
    const [locRes, roomsRes, reachableRes] = await Promise.all([
      bbGetMyLocation(),
      bbGetHouseRooms(),
      bbGetReachableRooms()
    ])
    currentRoomId.value = locRes?.currentRoomId || 'living_room'
    rooms.value = roomsRes || []
    reachableRooms.value = reachableRes?.rooms || []
    houseLocked.value = !!reachableRes?.locked
    houseLockReason.value = reachableRes?.lockReason || ''
    backyardDoorOpen.value = reachableRes?.backyardDoorOpen ?? true
    hohDoorOpen.value = reachableRes?.hohDoorOpen ?? false
    house.currentRoomId.value = currentRoomId.value
    locationLoaded.value = true

    // 睡眠/洗澡/移动状态
    try { myState.value = await bbGetMyState() } catch {}
    hohApprovedPlayerId.value = myState.value.hohApprovedPlayerId || ''
    if (myState.value.isMoving && myState.value.moveToRoomId) {
      const targetDef = rooms.value.find(r => r.id === myState.value.moveToRoomId)
      beginMoving({
        toRoomId: myState.value.moveToRoomId,
        roomName: targetDef?.name,
        endsAt: myState.value.moveEndsAt,
        durationSeconds: myState.value.moveDurationSeconds
      })
    }

    // 洗漱间：查看浴室内有谁
    if (currentRoomId.value === 'washroom') {
      try {
        const r = await bbGetRoomPlayers('washroom')
        washroomBathroomPlayers.value = r?.bathroomPlayers || []
      } catch { washroomBathroomPlayers.value = [] }
    } else {
      washroomBathroomPlayers.value = []
    }

    // 解析当前 HOH（周 HOH > 终局 FHOH 回退）
    await loadHoh()

    // 身处 HOH 房即可查看监控（含普通房客）
    if (currentRoomId.value === 'hoh_room') {
      try {
        const monitorRes = await (await import('../../../services/bbHouseApi')).bbGetHohMonitor()
        hohMonitor.value = monitorRes || []
      } catch { hohMonitor.value = [] }
    } else {
      hohMonitor.value = []
    }

    // 餐厅：加载照片墙
    await loadPhotoWall()
  } catch (e) {
    console.error('[BBHouse] Load data error:', e)
    locationLoaded.value = true
  }
}

async function handleMove(roomId: string) {
  if (roomId === currentRoomId.value) return
  if (moving.value) return

  try {
    const res: any = await bbMoveToRoom(roomId)
    if (res?.isMoving === false) {
      // 移动耗时为 0：服务端已完成移动
      await loadData()
      return
    }
    beginMoving({
      toRoomId: roomId,
      roomName: res?.roomName,
      endsAt: res?.endsAt,
      durationSeconds: res?.durationSeconds
    })
  } catch (e: any) {
    alert(e?.message || '移动失败')
  }
}

function handleSend(content: string) {
  house.sendMessage(currentRoomId.value, content)
}

function handleLoadMore() {
  if (messages.value.length === 0) return
  loadingMore.value = true
  house.loadMore(currentRoomId.value, messages.value[0].createdAt)
}

function handleJumpHistory(at: string) {
  loadingMore.value = true
  house.jumpHistory(currentRoomId.value, at)
}

async function handleAcceptInvite() {
  // 接受后由服务端开始计时移动，通过 house:move-started / house:force-moved 驱动界面
  house.acceptInvite()
  inviteData.value = null
}

function handleDeclineInvite() {
  if (inviteData.value) {
    house.declineInvite(inviteData.value.hohId)
  }
  inviteData.value = null
}

function handleInvite() {
  if (!inviteTargetId.value) return
  house.invitePlayer(inviteTargetId.value)
  pendingInvites.value.push(inviteTargetId.value)
  inviteTargetId.value = ''
}

function handleInviteCoMove() {
  if (!coMoveTargetId.value || !coMoveRoomId.value) return
  house.inviteMove(coMoveTargetId.value, coMoveRoomId.value)
  coMoveTargetId.value = ''
  coMoveRoomId.value = ''
}

function handleCancelCoMoveInvite() {
  house.cancelMoveInvite()
  coMovePendingName.value = ''
  coMoveNotice.value = '已取消同行邀请'
  window.setTimeout(() => { coMoveNotice.value = '' }, 4000)
}

function handleAcceptMoveInvite() {
  house.acceptMoveInvite()
  moveInviteData.value = null
}

function handleDeclineMoveInvite() {
  house.declineMoveInvite()
  moveInviteData.value = null
}

function playerName(pid: string): string {
  return activePlayers.value.find(p => p.id === pid)?.name || pid
}

function toggleHohDoor(isOpen: boolean) {
  house.setHohDoor(isOpen)
}

function ringDoorbell() {
  house.ringHohDoorbell()
}

function handleCancelInvite(pid: string) {
  house.cancelInvite(pid)
}

async function doSleep() {
  if (!confirm(`确认开始睡觉？本次睡眠约 ${sleepDurationText.value}，期间无法进行任何操作。`)) return
  try { await bbSleep(); await loadData() } catch (e: any) { alert(e?.message || '无法睡觉') }
}
async function doWake() {
  try { await bbSleepWake(); await loadData() } catch (e: any) { alert(e?.message || '无法醒来') }
}
async function handleApprovalChange() {
  try {
    const res: any = await bbSleepApprove(hohApprovedPlayerId.value || '')
    hohApprovedPlayerId.value = res?.playerId || ''
    await loadData()
  } catch (e: any) {
    alert(e?.message || '操作失败')
    await loadData()
  }
}

async function loadActivePlayers() {
  try {
    activePlayers.value = (await bbGetActiveHouseguests()) || []
  } catch {}
}

async function enableBrowserNotify() {
  await requestNotificationPermission()
  if (notify.permission === 'granted') {
    notifyBannerDismissed.value = true
    try { sessionStorage.setItem(NOTIFY_BANNER_KEY, '1') } catch {}
  }
}

function dismissNotifyBanner() {
  notifyBannerDismissed.value = true
  try { sessionStorage.setItem(NOTIFY_BANNER_KEY, '1') } catch {}
}

let stateTicker: ReturnType<typeof setInterval> | null = null
let washroomTicker: ReturnType<typeof setInterval> | null = null

useBbRefresh(loadHoh, '/hoh', '/round-twist', '/season/set', '/season/next', '/season/reset', '/season/endgame/final3')
useBbRefresh(loadActivePlayers, '/houseguests', '/eviction/result', '/eviction/night/start', '/eviction/restore', '/round-twist', '/season/reset')

onMounted(() => {
  loadData()
  loadActivePlayers()
  bindAudioUnlock()
  refreshNotificationPermission()
  stateTicker = setInterval(() => { nowTs.value = Date.now() }, 1000)
  // 洗漱间：定时刷新浴室内人员（聊天仍按房间隔离，不可见）
  washroomTicker = setInterval(async () => {
    if (currentRoomId.value !== 'washroom') return
    try {
      const r = await bbGetRoomPlayers('washroom')
      washroomBathroomPlayers.value = r?.bathroomPlayers || []
    } catch {}
  }, 5000)
})

onUnmounted(() => {
  if (stateTicker) { clearInterval(stateTicker); stateTicker = null }
  if (washroomTicker) { clearInterval(washroomTicker); washroomTicker = null }
})

// 监听 season 变化以更新 backyardDoorOpen
watch(() => seasonStore.season?.backyardDoorOpen, (v) => {
  if (v !== undefined) backyardDoorOpen.value = v
})
</script>

<style scoped>
.bb-house {
  max-width: 1200px;
  margin: 0 auto;
  height: calc(100vh - 108px);
  height: calc(100dvh - 108px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.house-loading-overlay { position: fixed; inset: 0; z-index: 2000; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: var(--e-ink-scrim); }
.loading-spinner { width: 36px; height: 36px; border: 3px solid var(--e-ink-rule-soft); border-top-color: var(--e-ink-text); border-radius: 50%; animation: hspin 0.8s linear infinite; }
.loading-text { color: var(--e-ink-text); font-size: 14px; }
@keyframes hspin { to { transform: rotate(360deg); } }
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.page-header h1 {
  font-size: 22px;
  font-weight: 600;
  color: var(--e-ink-text);
  margin: 0;
}
.header-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.location-tag {
  background: var(--e-ink-panel);
  color: var(--e-ink-text);
  padding: 4px 14px;
  border-radius: 0;
  font-size: 13px;
  border: 1px solid var(--e-ink-rule);
}
.ws-status {
  font-size: 12px;
  color: var(--e-ink-muted);
}
.ws-status.connected { color: var(--e-ink-text); }

.notify-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  margin-bottom: 14px;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  color: var(--e-ink-text);
  font-size: 12px;
  line-height: 1.5;
}
.notify-banner-main { display: flex; align-items: center; gap: 9px; flex: 1; min-width: 0; }
.notify-banner-icon { font-size: 18px; }
.notify-banner-actions { display: flex; gap: 8px; flex-shrink: 0; }

.invite-banner {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  margin-bottom: 16px;
}
.invite-icon { font-size: 32px; }
.invite-info { flex: 1; }
.invite-text { font-size: 14px; color: var(--e-ink-text); font-weight: 500; margin-bottom: 8px; }
.invite-actions { display: flex; gap: 8px; }

.moving-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  margin-bottom: 16px;
  font-size: 13px;
  color: var(--e-ink-text);
}
.moving-hint { color: var(--e-ink-muted); font-size: 11px; margin-left: 8px; }

.doorbell-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  margin-bottom: 16px;
}
.doorbell-icon { font-size: 22px; }
.doorbell-text { flex: 1; color: var(--e-ink-text); font-size: 14px; }

.hoh-door-panel {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  padding: 14px;
}
.hoh-door-title { font-size: 14px; color: var(--e-ink-text); margin-bottom: 10px; font-weight: 600; }
.hoh-door-title .open { color: var(--e-ink-text); }
.hoh-door-title .closed { color: var(--e-ink-muted); }
.hoh-door-actions { display: flex; gap: 8px; }
.bb-btn.btn-active { background: var(--e-ink-panel); border-color: var(--e-ink-text); }
.doorbell-row { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.doorbell-hint { font-size: 11px; color: var(--e-ink-muted); }
.doorbell-sent { margin-top: 10px; font-size: 12px; color: var(--e-ink-text); }

.pending-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.bb-btn-xs { padding: 2px 8px; font-size: 11px; }

.broadcast-overlay {
  position: fixed;
  inset: 0;
  background: var(--e-ink-scrim);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}
.broadcast-modal {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  padding: 28px 32px;
  width: min(420px, 90vw);
  text-align: center;
}
.broadcast-icon { font-size: 44px; }
.broadcast-title { color: var(--e-ink-text); font-weight: 700; margin: 10px 0 8px; font-size: 16px; }
.broadcast-msg { color: var(--e-ink-text); font-size: 15px; line-height: 1.6; margin-bottom: 8px; }
.broadcast-room { color: var(--e-ink-text); font-size: 13px; margin-bottom: 8px; }
.broadcast-from { color: var(--e-ink-muted); font-size: 12px; margin-bottom: 16px; }
.broadcast-actions { display: flex; gap: 10px; justify-content: center; }

.action-panel {
  display: flex; gap: 10px; align-items: center;
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 14px;
}
.action-hint { font-size: 11px; color: var(--e-ink-muted); }
.co-move-pending { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.comove-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 14px; }
.comove-title { font-size: 14px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 10px; }
.comove-row { display: flex; gap: 8px; flex-wrap: wrap; }
.comove-row .invite-select { flex: 1; min-width: 120px; }
.comove-row .bb-btn-sm { flex: none; }

.washroom-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 14px; }
.washroom-title { font-size: 14px; color: var(--e-ink-muted); font-weight: 600; margin-bottom: 10px; }
.washroom-list { display: flex; flex-direction: column; gap: 8px; }
.washroom-player { display: flex; align-items: center; gap: 8px; color: var(--e-ink-text); font-size: 13px; }
.washroom-empty { color: var(--e-ink-muted); font-size: 12px; }
.washroom-cooldown { color: var(--e-ink-text); font-size: 12px; margin-bottom: 10px; }

.hoh-sleep-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.approve-select { max-width: 220px; }
.approve-hint { color: var(--e-ink-muted); font-size: 11px; }

.shower-banner {
  padding: 10px 16px; margin-bottom: 16px;
  background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0;
  color: var(--e-ink-muted); font-size: 13px;
}

.state-overlay {
  position: fixed; inset: 0; z-index: 1800;
  background: var(--e-ink-scrim);
  display: flex; align-items: center; justify-content: center;
}
.state-card { text-align: center; color: var(--e-ink-text); }
.state-icon { font-size: 72px; }
.state-title { font-size: 24px; font-weight: 700; margin: 12px 0 6px; color: var(--e-ink-text); }
.state-desc { color: var(--e-ink-muted); margin-bottom: 12px; }
.state-timer { color: var(--e-ink-text); margin-bottom: 16px; }
.moving-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--e-ink-rule);
  border-top-color: var(--e-ink-text);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.mobile-tabs { display: none; }
.mobile-tab {
  flex: 1;
  padding: 10px 12px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  background: var(--e-ink-panel);
  color: var(--e-ink-muted);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}
.mobile-tab.active {
  border-color: var(--e-ink-text);
  background: var(--e-ink-panel);
  color: var(--e-ink-text);
  font-weight: 600;
}

.house-layout {
  display: flex;
  gap: 16px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.bb-house > .page-header,
.bb-house > .notify-banner,
.bb-house > .locked-banner,
.bb-house > .invite-banner,
.bb-house > .doorbell-banner,
.bb-house > .shower-banner,
.bb-house > .moving-banner,
.bb-house > .photo-wall-top,
.bb-house > .mobile-tabs {
  flex-shrink: 0;
}
.house-left {
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--e-ink-rule) transparent;
}
.house-left::-webkit-scrollbar { width: 6px; }
.house-left::-webkit-scrollbar-track { background: transparent; }
.house-left::-webkit-scrollbar-thumb { background: var(--e-ink-panel); border-radius: 0; }
.house-left::-webkit-scrollbar-thumb:hover { background: var(--e-ink-paper); }
.map-wrap.locked { pointer-events: none; opacity: 0.5; }
.house-right {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.hoh-panel {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  padding: 14px;
}
.hoh-panel-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--e-ink-text);
  margin-bottom: 10px;
}
.monitor-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.monitor-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: var(--e-ink-paper-tint);
  border-radius: 0;
  font-size: 12px;
}
.monitor-icon { font-size: 14px; }
.monitor-name { flex: 1; color: var(--e-ink-muted); }
.monitor-count { color: var(--e-ink-text); font-weight: 600; }

.hoh-divider {
  height: 1px;
  background: var(--e-ink-panel);
  margin: 12px 0;
}
.invite-notice {
  font-size: 12px;
  color: var(--e-ink-muted);
  background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule);
  padding: 4px 10px;
  border-radius: 0;
  margin-bottom: 8px;
}
.invite-row {
  display: flex;
  gap: 8px;
}
.invite-select {
  flex: 1;
  padding: 6px 10px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  color: var(--e-ink-text);
  font-size: 12px;
  outline: none;
}
.invite-select:focus { border-color: var(--e-ink-text); }
.invite-select option { background: var(--e-ink-paper); color: var(--e-ink-text); }
.pending-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
}
.pending-item {
  font-size: 12px;
  color: var(--e-ink-text);
  background: var(--e-ink-paper-tint);
  padding: 4px 10px;
  border-radius: 0;
}

.bb-btn {
  background: transparent;
  border: 1px solid var(--e-ink-rule);
  color: var(--e-ink-text);
  padding: 6px 14px;
  border-radius: 0;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.bb-btn-sm { padding: 4px 12px; font-size: 11px; }
.bb-btn-outline { border-color: var(--e-ink-rule-soft); color: var(--e-ink-muted); }
.bb-btn-outline:hover { background: var(--e-ink-paper-tint); color: var(--e-ink-muted); border-color: var(--e-ink-rule); }

@media (max-width: 970px) {
  .bb-house {
    height: calc(100vh - 92px);
    height: calc(100dvh - 92px);
  }
  .mobile-tabs { display: flex; gap: 8px; margin-bottom: 12px; }
  .house-layout { flex-direction: column; overflow: hidden; }
  .house-left,
  .house-right { width: 100%; flex: 1; min-height: 0; }
  .house-left { overflow-y: auto; }
  .house-right { overflow: hidden; }
  .house-left:not(.mobile-active),
  .house-right:not(.mobile-active) { display: none; }
  .notify-banner { flex-direction: column; align-items: stretch; gap: 8px; }
  .notify-banner-actions { justify-content: flex-end; }
}
.locked-banner { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; padding: 10px 14px; font-size: 14px; margin-bottom: 14px; text-align: center; }
.photo-wall-top { margin-bottom: 14px; }
</style>
