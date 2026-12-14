<template>
  <div class="room-chat">
    <header class="chat-header">
      <div class="chat-room-info">
        <span class="chat-room-icon"><BBIcon :name="roomIcon" /></span>
        <div>
          <h2 class="chat-room-name">{{ roomName }}</h2>
          <p class="chat-connection" :class="{ online: connected }"><span class="presence-dot" :class="{ online: connected }" aria-hidden="true"></span>
            {{ connected ? '已连接' : '连接中断' }}</p>
        </div>
      </div>
      <div class="chat-header-right">
        <button type="button" class="jump-toggle" title="跳转聊天记录" :aria-expanded="showJumpPicker" @click="toggleJumpPicker">历史</button>
      </div>
      <div v-if="showJumpPicker" class="jump-popover" @click.stop>
        <div class="jp-title">跳转聊天记录</div>
        <input v-model="jumpTime" type="datetime-local" class="jp-input" />
        <div class="jp-actions">
          <button class="jp-btn" @click="jumpToLatest">回到最新</button>
          <button class="jp-btn primary" :disabled="!jumpTime" @click="confirmJump">跳转</button>
        </div>
      </div>
    </header>

    <!-- 玩家列表 -->
    <details class="presence-details" open>
      <summary>房间成员 · {{ presenceCount }} 人</summary>
      <div class="presence-bar">
      <div v-for="p in presencePlayers" :key="p.playerId" class="presence-player">
        <BBAvatar :name="p.playerName" :avatar="p.avatar" size="sm" />
        <span class="presence-player-name">{{ p.playerName }}</span>
      </div>
      <div v-if="presencePlayers.length === 0" class="presence-empty">暂无其他人</div>
      </div>
    </details>

    <!-- 消息列表 -->
    <div class="messages-container" ref="messagesContainer">
      <div v-if="loading" class="loading-more">加载中...</div>
      <button type="button" v-if="hasMore && !loading" class="load-more" @click="$emit('load-more')">
        加载更早的消息
      </button>

      <div v-for="msg in messages" :key="msg.id" class="message"
        :class="{ 'system-msg': msg.senderId === 'system', 'self-msg': msg.senderId === currentUserId }">
        <template v-if="msg.senderId === 'system'">
          <div class="system-text">
            <span>{{ msg.content }}</span>
            <span class="system-time">{{ formatTime(msg.createdAt) }}</span>
          </div>
        </template>
        <template v-else>
          <div class="msg-row">
            <BBAvatar :name="msg.senderName" :avatar="msg.senderAvatar" size="sm" />
            <div class="msg-body">
              <div class="msg-header">
                <span class="msg-sender" :class="{ admin: msg.senderRole === 'admin' }">{{ msg.senderName }}</span>
                <span class="msg-time">{{ formatTime(msg.createdAt) }}</span>
              </div>
              <div class="msg-content">{{ msg.content }}</div>
            </div>
          </div>
        </template>
      </div>

      <div v-if="messages.length === 0" class="empty-messages">
        <span class="empty-icon"><BBIcon name="chat" /></span>
        <span>还没有消息，说点什么吧</span>
      </div>
    </div>

    <!-- 聊天框内弹出邀请提示 -->
    <div v-if="hohInvite || moveInvite" class="chat-invites">
      <div v-if="hohInvite" class="chat-invite">
        <div class="ci-icon"><BBIcon name="crown" /></div>
        <div class="ci-body">
          <div class="ci-title">{{ hohInvite.hohName }} 邀请你进入 HOH Room</div>
          <div class="ci-actions">
            <button class="ci-btn primary" @click="$emit('accept-hoh-invite')">接受</button>
            <button class="ci-btn" @click="$emit('decline-hoh-invite')">拒绝</button>
          </div>
        </div>
      </div>
      <div v-if="moveInvite" class="chat-invite">
        <div class="ci-icon"><BBIcon name="users" /></div>
        <div class="ci-body">
          <div class="ci-title">{{ moveInvite.inviterName }} 邀请你一同前往 {{ moveInvite.roomName }}</div>
          <div class="ci-actions">
            <button class="ci-btn primary" @click="$emit('accept-move-invite')">同意</button>
            <button class="ci-btn" @click="$emit('decline-move-invite')">拒绝</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 输入框 -->
    <div class="chat-input">
      <input
        aria-label="房间消息"
        v-model="inputText"
        type="text"
        :placeholder="`在${roomName}中发言...`"
        class="msg-input"
        @keydown.enter="handleSend"
      />
      <button class="send-btn" :disabled="!inputText.trim()" @click="handleSend">
        发送
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, onMounted } from 'vue'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import BBAvatar from '../BBAvatar.vue'
import type { HouseMessage, HousePlayer } from '../../../composables/useHouseSocket'

const props = defineProps<{
  roomId: string
  roomName: string
  roomIcon: string
  messages: HouseMessage[]
  presencePlayers: HousePlayer[]
  connected: boolean
  hasMore: boolean
  loading: boolean
  active?: boolean
  hohInvite?: { hohName: string; hohId: string; roomId: string } | null
  moveInvite?: { inviterId: string; inviterName: string; targetRoomId: string; roomName: string } | null
}>()

const emit = defineEmits<{
  (e: 'send', content: string): void
  (e: 'load-more'): void
  (e: 'accept-hoh-invite'): void
  (e: 'decline-hoh-invite'): void
  (e: 'accept-move-invite'): void
  (e: 'decline-move-invite'): void
  (e: 'jump-history', at: string): void
}>()

const authStore = useBbAuthStore()
const currentUserId = computed(() => authStore.currentUser?.id || '')
const inputText = ref('')
const messagesContainer = ref<HTMLElement | null>(null)
const showJumpPicker = ref(false)
const jumpTime = ref('')

const presenceCount = computed(() => props.presencePlayers.length)

function localDateTimeValue(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`
}

function toggleJumpPicker() {
  if (!showJumpPicker.value && !jumpTime.value) jumpTime.value = localDateTimeValue(new Date())
  showJumpPicker.value = !showJumpPicker.value
}

function confirmJump() {
  if (!jumpTime.value) return
  const date = new Date(jumpTime.value)
  if (Number.isNaN(date.getTime())) return
  emit('jump-history', date.toISOString())
  showJumpPicker.value = false
}

function jumpToLatest() {
  emit('jump-history', new Date().toISOString())
  showJumpPicker.value = false
}

function handleSend() {
  const text = inputText.value.trim()
  if (!text) return
  emit('send', text)
  inputText.value = ''
}

function formatTime(t: string) {
  if (!t) return ''
  const d = new Date(t)
  const p = (n: number) => n.toString().padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function scrollToBottom() {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
}

let prevFirstId = ''
let prevLastId = ''
let prevScrollHeight = 0
let prevScrollTop = 0
let prevNearBottom = true

watch(() => props.messages.length, () => {
  const el = messagesContainer.value
  if (el) {
    prevScrollHeight = el.scrollHeight
    prevScrollTop = el.scrollTop
    prevNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }
  const firstId = props.messages[0]?.id || ''
  const lastId = props.messages[props.messages.length - 1]?.id || ''
  const hadMessages = !!prevLastId
  const appended = hadMessages && !!lastId && lastId !== prevLastId
  const prepended = hadMessages && !appended && !!firstId && firstId !== prevFirstId

  nextTick(() => {
    const container = messagesContainer.value
    if (container) {
      if (prepended) {
        // 加载更早的消息时保持当前阅读位置，不跳回底部
        container.scrollTop = prevScrollTop + (container.scrollHeight - prevScrollHeight)
      } else if (appended) {
        // 正在向上翻阅时，不被新消息拉回底部
        if (prevNearBottom) container.scrollTop = container.scrollHeight
      } else if (!hadMessages) {
        container.scrollTop = container.scrollHeight
      }
    }
    prevFirstId = firstId
    prevLastId = lastId
  })
})
watch(() => props.active, (v) => { if (v) scrollToBottom() })
onMounted(() => {
  scrollToBottom()
  prevFirstId = props.messages[0]?.id || ''
  prevLastId = props.messages[props.messages.length - 1]?.id || ''
})

import { computed } from 'vue'
</script>

<style scoped>
.room-chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 100%;
  min-height: 0;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  overflow: hidden;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-panel);
  flex-shrink: 0;
  position: relative;
}
.chat-header-right { display: flex; align-items: center; gap: 10px; }
.jump-toggle {
  width: 28px; height: 28px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  background: var(--e-ink-paper-tint);
  color: var(--e-ink-text);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  transition: all 0.2s;
}
.jump-toggle:hover { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.jump-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 12px;
  z-index: 30;
  width: min(260px, calc(100vw - 32px));
  padding: 12px;
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  background: var(--e-ink-paper);
}
.jp-title { font-size: 13px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 8px; }
.jp-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  background: var(--e-ink-paper);
  color: var(--e-ink-text);
  font-size: 13px;
  outline: none;
}
.jp-input:focus { border-color: var(--e-ink-text); }
.jp-actions { display: flex; gap: 8px; margin-top: 10px; }
.jp-btn {
  flex: 1;
  padding: 7px 10px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: transparent;
  color: var(--e-ink-text);
  font-size: 12px;
  cursor: pointer;
}
.jp-btn:hover { background: var(--e-ink-paper-tint); }
.jp-btn.primary { border-color: var(--e-ink-text); background: var(--e-ink-text); color: var(--e-ink-paper); }
.jp-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.chat-room-info {
  display: flex;
  align-items: center;
  gap: 8px;
}
.chat-room-icon { font-size: 18px; }
.chat-room-name { font-size: 15px; font-weight: 600; color: var(--e-ink-text); }
.chat-presence {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--e-ink-muted);
}
.presence-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1px solid var(--e-ink-text);
  background: transparent;
}
.presence-dot.online { background: var(--e-ink-text); }

.presence-bar {
  display: flex;
  gap: 8px;
  padding: 8px 16px;
  border-bottom: 1px solid var(--e-ink-rule-soft);
  flex-wrap: wrap;
  min-height: 34px;
  align-items: center;
  flex-shrink: 0;
}
.presence-player {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--e-ink-muted);
}
.presence-player-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--e-ink-text);
}
.presence-player-name {
  color: var(--e-ink-text);
}
.presence-empty {
  font-size: 11px;
  color: var(--e-ink-muted);
}

.messages-container {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  scrollbar-width: thin;
  scrollbar-color: var(--e-ink-rule) transparent;
}
.messages-container::-webkit-scrollbar { width: 6px; }
.messages-container::-webkit-scrollbar-track { background: transparent; }
.messages-container::-webkit-scrollbar-thumb { background: var(--e-ink-panel); border-radius: 0; }
.messages-container::-webkit-scrollbar-thumb:hover { background: var(--e-ink-paper); }

.load-more {
  text-align: center;
  color: var(--e-ink-text);
  font-size: 12px;
  cursor: pointer;
  padding: 4px;
}
.load-more:hover { text-decoration: underline; }

.loading-more {
  text-align: center;
  color: var(--e-ink-muted);
  font-size: 12px;
  padding: 4px;
}

.message {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.msg-row { display: flex; gap: 8px; align-items: flex-start; }
.msg-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.system-msg {
  align-items: center;
}
.system-text {
  font-size: 11px;
  color: var(--e-ink-muted);
  background: var(--e-ink-paper-tint);
  padding: 2px 10px;
  border-radius: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.system-time { color: var(--e-ink-muted); font-size: 10px; }
.msg-header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.msg-sender {
  font-size: 12px;
  font-weight: 600;
  color: var(--e-ink-text);
}
.msg-sender.admin { color: var(--e-ink-text); }
.msg-time {
  font-size: 10px;
  color: var(--e-ink-muted);
}
.msg-content {
  font-size: 14px;
  color: var(--e-ink-text);
  line-height: 1.5;
  word-break: break-word;
}

.self-msg .msg-row {
  flex-direction: row-reverse;
}
.self-msg .msg-body {
  align-items: flex-end;
  text-align: right;
}
.self-msg .msg-header {
  justify-content: flex-end;
}
.self-msg .msg-content {
  text-align: right;
}
.self-msg .msg-sender { color: var(--e-ink-muted); }

.empty-messages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 32px 0;
  color: var(--e-ink-muted);
  font-size: 13px;
}
.empty-icon { font-size: 24px; opacity: 0.4; }

.chat-invites {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 16px;
  border-top: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper);
  flex-shrink: 0;
}
.chat-invite {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 12px;
  border: 1px solid var(--e-ink-rule);
  background: var(--e-ink-paper-tint);
  border-radius: 0;
}
.ci-icon { font-size: 20px; line-height: 1.2; flex-shrink: 0; }
.ci-body { flex: 1; min-width: 0; }
.ci-title { font-size: 13px; color: var(--e-ink-text); line-height: 1.5; }
.ci-actions { display: flex; gap: 8px; margin-top: 8px; }
.ci-btn {
  padding: 5px 14px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: transparent;
  color: var(--e-ink-text);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.ci-btn:hover { background: var(--e-ink-paper-tint); }
.ci-btn.primary { border-color: var(--e-ink-text); background: var(--e-ink-text); color: var(--e-ink-paper); }
.ci-btn.primary:hover { background: var(--e-ink-muted); color: var(--e-ink-paper); }

.chat-input {
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  border-top: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper);
  flex-shrink: 0;
}
.msg-input {
  flex: 1;
  padding: 8px 12px;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  color: var(--e-ink-text);
  font-size: 13px;
  outline: none;
}
.msg-input:focus { border-color: var(--e-ink-text); }
.msg-input::placeholder { color: var(--e-ink-muted); }

.send-btn {
  padding: 8px 16px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  color: var(--e-ink-text);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}
.send-btn:hover:not(:disabled) { background: var(--e-ink-panel); border-color: var(--e-ink-rule); }
.send-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.chat-connection { font-size: 12px; color: var(--e-ink-text); margin-top: 4px; }
.chat-connection.online { color: var(--e-ink-text); }
.chat-room-info { min-width: 0; }
.chat-room-name { line-height: 1.25; overflow-wrap: anywhere; }
.jump-toggle { width: auto; min-height: 36px; padding-inline: 9px; }
.presence-details { flex-shrink: 0; border-bottom: 1px solid var(--e-ink-rule-soft); }
.presence-details summary { cursor: pointer; color: var(--e-ink-text); padding: 8px 14px; font-size: 12px; }
.presence-details .presence-bar { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: thin; border: 0; padding-block: 0 8px; }
.presence-details .presence-player { flex: none; }
.load-more { align-self: center; background: transparent; border: 0; padding: 8px; }
</style>
