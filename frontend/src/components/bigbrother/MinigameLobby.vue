<template>
  <div class="mg-lobby">
    <div class="lobby-icon"><BBIcon name="megaphone" /></div>
    <h2 class="lobby-title">{{ gameTitle || '小游戏' }}</h2>
    <p class="lobby-sub">全员准备后，管理员即可开始比赛。</p>

    <div class="lobby-actions">
      <button class="lobby-btn" type="button" aria-label="比赛准备" :aria-pressed="myReady" :class="{ ready: myReady }" @click="toggleReady">
        {{ myReady ? '已准备（点击取消）' : '准备' }}
      </button>
      <div class="lobby-hint">
        {{ readyCount }} / {{ players.length }} 已准备{{ allReady ? ' · 等待管理员开始比赛…' : '' }}
      </div>
      <div v-if="!connected" class="lobby-conn">连接中…</div>
    </div>

    <div v-if="rules" class="lobby-rules">
      <div class="lobby-rules-title"><BBIcon name="list" /> 比赛规则</div>
      <div class="lobby-rules-text">{{ rules }}</div>
    </div>

    <div class="lobby-players">
      <div
        v-for="p in players"
        :key="p.playerId"
        class="lp"
        :class="{ ready: p.ready, me: p.playerId === myId }"
      >
        <BBAvatar :name="p.playerName" :avatar="p.avatar" size="sm" />
        <span class="lp-name">{{ p.playerName }}<span v-if="p.playerId === myId" class="lp-me">我</span></span>
        <span class="lp-status" :class="{ ready: p.ready }">{{ p.ready ? '已准备' : '未准备' }}</span>
      </div>
      <div v-if="!players.length" class="lp-empty">等待选手加入…</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, nextTick, ref } from 'vue'
import { useMinigameSocket } from '../../composables/useMinigameSocket'
import BBAvatar from './BBAvatar.vue'

const props = defineProps<{
  roomId: string
  gameTitle?: string
  rules?: string
  participants?: any[]
  myId: string
}>()

const roomRef = ref(props.roomId)
const { connected, participants: sockParticipants, allReady, connect, joinRoom, setReady } = useMinigameSocket(roomRef)

const players = computed<any[]>(() => {
  const list = sockParticipants.value && sockParticipants.value.length ? sockParticipants.value : (props.participants || [])
  return list
})
const myReady = computed(() => !!players.value.find(p => p.playerId === props.myId)?.ready)
const readyCount = computed(() => players.value.filter(p => p.ready).length)

function toggleReady() {
  setReady(!myReady.value)
}

onMounted(() => {
  connect()
  nextTick(() => { if (props.roomId) joinRoom(props.roomId) })
})
</script>

<style scoped>
.mg-lobby { min-width: 0; text-align: center; padding: clamp(12px, 3vw, 28px); }
.lobby-icon { width: fit-content; margin: 0 auto 6px; font-size: 34px; }
.lobby-title { font-size: 21px; color: var(--e-ink-text); margin: 0 0 6px; overflow-wrap: anywhere; }
.lobby-sub { color: var(--e-ink-muted); font-size: 14px; margin: 0 0 10px; }
.lobby-actions { margin: 0 auto 14px; }
.lobby-rules { text-align: left; max-width: 640px; margin: 0 auto 12px; padding: 10px 12px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.lobby-rules-title { font-size: 13px; font-weight: 700; color: var(--e-ink-text); margin-bottom: 6px; }
.lobby-rules-text { font-size: 13px; color: var(--e-ink-text); line-height: 1.7; white-space: pre-wrap; word-break: break-word; }
.lobby-players { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: 8px; max-width: 640px; margin: 0 auto; }
.lp { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--e-ink-rule-soft); border-radius: 0; background: var(--e-ink-paper-tint); font-size: 13px; color: var(--e-ink-text); }
.lp.me { border-color: var(--e-ink-rule); }
.lp.ready { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.lp-name { flex: 1; min-width: 0; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lp-me { color: var(--e-ink-text); font-size: 11px; margin-left: 4px; }
.lp-status { font-size: 12px; color: var(--e-ink-muted); }
.lp-status.ready { color: var(--e-ink-text); }
.lp-empty { grid-column: 1 / -1; color: var(--e-ink-muted); font-size: 13px; padding: 16px; }
.lobby-btn { min-height: 44px; max-width: 100%; padding: 8px clamp(12px, 4vw, 32px); font-size: 16px; font-weight: 700; border: 1px solid var(--e-ink-rule); border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); cursor: pointer; transition: all 0.15s; }
.lobby-btn:hover { background: var(--e-ink-panel); }
.lobby-btn.ready { background: var(--e-ink-panel); }
.lobby-hint { margin-top: 6px; color: var(--e-ink-muted); font-size: 13px; }
.lobby-conn { margin-top: 6px; color: var(--e-ink-muted); font-size: 12px; }
</style>
