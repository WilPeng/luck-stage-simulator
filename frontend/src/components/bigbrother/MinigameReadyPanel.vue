<template>
  <div v-if="roomId" class="mg-ready">
    <div class="mr-head">
      <span class="mr-title"><BBIcon name="megaphone" /> 准备环节</span>
      <span v-if="gameTitle" class="mr-game">{{ gameTitle }}</span>
      <span class="mr-count" :class="{ all: allReady }">{{ readyCount }} / {{ participants.length }} 已准备</span>
      <button class="bb-btn bb-btn-summon" @click="$emit('summon')" :disabled="summoning">
        {{ summoning ? '召集中…' : '召集选手' }}
      </button>
    </div>
    <div v-if="rules" class="mr-rules">
      <div class="mr-rules-title"><BBIcon name="list" /> 比赛规则（选手可见）</div>
      <div class="mr-rules-text">{{ rules }}</div>
    </div>
    <div class="mr-players">
      <span
        v-for="p in participants"
        :key="p.playerId"
        class="mr-chip"
        :class="{ ready: p.ready, offline: !p.connected }"
      >
        <BBAvatar :name="p.playerName" :avatar="p.avatar" size="sm" />
        {{ p.playerName }}
        <span class="mr-player-state">{{ p.ready ? '已准备' : (p.connected ? '未准备' : '未连接') }}</span>
      </span>
      <span v-if="!participants.length" class="mr-empty">暂无参与者</span>
    </div>
    <div class="mr-hint">召集后所有参赛选手会切换到本比赛页面并点击「准备」。</div>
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
  summoning?: boolean
}>()

defineEmits<{ (e: 'summon'): void }>()

const roomRef = ref(props.roomId)
const { progress, participants: joinedParticipants, connect, joinRoom } = useMinigameSocket(roomRef)

const participants = computed<any[]>(() => {
  const fromProgress = progress.value?.participants
  if (Array.isArray(fromProgress) && fromProgress.length) return fromProgress
  return joinedParticipants.value || []
})
const readyCount = computed(() => participants.value.filter(p => p.ready).length)
const allReady = computed(() => participants.value.length > 0 && participants.value.every(p => p.ready))

onMounted(() => {
  connect()
  nextTick(() => { if (props.roomId) joinRoom(props.roomId) })
})
</script>

<style scoped>
.mg-ready { background: #1c2022; border: 1px solid #d8c59d44; border-radius: 10px; padding: 14px 16px; margin-top: 12px; }
.mr-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
.mr-title { font-size: 14px; font-weight: 700; color: #d8c59d; }
.mr-game { font-size: 13px; color: #cad5d6; }
.mr-count { font-size: 12px; color: #aeb9ba; }
.mr-count.all { color: #9bcac3; font-weight: 600; }
.bb-btn-summon { margin-left: auto; border-color: #d8c59d66; color: #d8c59d; padding: 6px 16px; font-size: 13px; }
.bb-btn-summon:hover:not(:disabled) { background: #d8c59d22; }
.mr-rules { margin-bottom: 10px; padding: 10px 14px; background: #d8c59d0d; border: 1px solid #d8c59d44; border-radius: 8px; }
.mr-rules-title { font-size: 12px; font-weight: 700; color: #d8c59d; margin-bottom: 4px; }
.mr-rules-text { font-size: 13px; color: #cad5d6; line-height: 1.7; white-space: pre-wrap; word-break: break-word; }
.mr-players { display: flex; flex-wrap: wrap; gap: 8px; }
.mr-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border: 1px solid #ffffff18; border-radius: 8px; background: #ffffff06; font-size: 13px; color: #ddd; }
.mr-chip.ready { border-color: #9bcac3; background: #9bcac312; }
.mr-chip.offline { opacity: 0.5; }
.mr-player-state { font-size: 12px; }
.mr-empty { color: #6d7879; font-size: 13px; }
.mr-hint { margin-top: 8px; font-size: 12px; color: #6d7879; }
.bb-btn { background: transparent; border: 1px solid #9bcac344; color: #9bcac3; border-radius: 6px; cursor: pointer; transition: all 0.15s; }
.bb-btn:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
