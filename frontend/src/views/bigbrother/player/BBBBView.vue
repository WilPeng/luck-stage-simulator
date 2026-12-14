<template>
  <div class="bbbb-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>BBBB</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
        </div>
      </div>
    </header>

    <div class="wb-game-stage">
      <div class="rule-bar">
        3 名被提名人进行比赛：胜者安全，其余 2 人进入淘汰投票。
      </div>
      <div class="bbbb-workspace">
        <section class="bbbb-room wb-panel" aria-label="BBBB 当前比赛">
          <header class="bbbb-room-head">
            <h2>本轮安全挑战</h2>
            <span v-if="bbbbWinnerId">已结束</span>
            <span v-else-if="activeRoom?.status === 'waiting'">等待准备</span>
            <span v-else-if="activeRoom?.status === 'finished'">等待公布安全者</span>
            <span v-else-if="activeRoom">比赛房间已开放</span>
          </header>
          <div v-if="!showLobby && !gameComponent && !activeRoom?.spectatorState && !bbbbWinnerId" class="waiting">等待管理员开启 BBBB 比赛…</div>
          <p v-if="bbbbWinnerId" class="result-note">
            本轮 BBBB 已结束，安全者：{{ winnerName }}
          </p>
          <div v-if="showLobby && activeRoom" class="minigame-section">
            <MinigameLobby :roomId="activeRoom.roomId" :gameTitle="activeRoom.minigameName"
              :rules="activeRoom.options?.rules || ''"
              :participants="activeRoom.participants" :myId="myId" />
          </div>
          <div v-else-if="gameComponent && activeRoom" class="minigame-section">
            <component :is="gameComponent" :roomId="activeRoom.roomId" :participants="activeRoom.participants" :gameTitle="activeRoom.minigameName" @finished="onMinigameFinished" />
          </div>
          <MinigameSpectatorPanel v-else-if="activeRoom?.spectatorState && !bbbbWinnerId"
            :title="activeRoom.minigameName" :game-id="activeRoom.minigameId"
            :status="activeRoom.status" :players="activeRoom.spectatorState" />
        </section>
        <section class="card wb-panel bbbb-roster">
          <h2 class="card-title">被提名人（{{ nominees.length }}）</h2>
          <div class="nominee-list">
            <div v-for="n in nominees" :key="n.id" class="nominee" :class="{ safe: bbbbWinnerId === n.id, me: n.id === myId }">
              <BBAvatar :name="n.name" :avatar="n.avatar" size="sm" />
              <span class="nominee-name">{{ n.name }}<span v-if="n.id === myId" class="me-badge">我</span></span>
              <span v-if="bbbbWinnerId === n.id" class="safe-badge">安全</span>
            </div>
            <div v-if="!nominees.length" class="muted">暂无提名</div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, markRaw, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { bbGetCurrentNomination, bbGetActiveMinigameRoom, bbSetBbbbWinner, bbGetActiveHouseguests } from '../../../services/bbApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import MinigameLobby from '../../../components/bigbrother/MinigameLobby.vue'
import MinigameSpectatorPanel from '../../../components/bigbrother/MinigameSpectatorPanel.vue'
import type { MinigameRoom } from '../../../types/bigbrother'
import ClickSpeedGame from '../../../components/bigbrother/minigames/ClickSpeedGame.vue'
import MemoryMatchGame from '../../../components/bigbrother/minigames/MemoryMatchGame.vue'
import QuickMathGame from '../../../components/bigbrother/minigames/QuickMathGame.vue'
import BalanceBarGame from '../../../components/bigbrother/minigames/BalanceBarGame.vue'
import DiceDuelGame from '../../../components/bigbrother/minigames/DiceDuelGame.vue'
import PowerChallengeGame from '../../../components/bigbrother/minigames/PowerChallengeGame.vue'
import KlotskiGame from '../../../components/bigbrother/minigames/KlotskiGame.vue'
import SwingPointerGame from '../../../components/bigbrother/minigames/SwingPointerGame.vue'
import MinorityGame from '../../../components/bigbrother/minigames/MinorityGame.vue'
import SpotDifferenceGame from '../../../components/bigbrother/minigames/SpotDifferenceGame.vue'
import ReactionGame from '../../../components/bigbrother/minigames/ReactionGame.vue'
import SequenceMemoryGame from '../../../components/bigbrother/minigames/SequenceMemoryGame.vue'
import JigsawGame from '../../../components/bigbrother/minigames/JigsawGame.vue'
import MissingNumberGame from '../../../components/bigbrother/minigames/MissingNumberGame.vue'
import AbracaGame from '../../../components/bigbrother/minigames/AbracaGame.vue'
import DescribeGuessGame from '../../../components/bigbrother/minigames/DescribeGuessGame.vue'
import StayOrFoldGame from '../../../components/bigbrother/minigames/StayOrFold.vue'
import CatchMistressGame from '../../../components/bigbrother/minigames/CatchMistress.vue'
import GermanHeartGame from '../../../components/bigbrother/minigames/GermanHeartGame.vue'
import NumberDivinationGame from '../../../components/bigbrother/minigames/NumberDivinationGame.vue'
import Poker17Game from '../../../components/bigbrother/minigames/Poker17Game.vue'
import PoisonDrinkGame from '../../../components/bigbrother/minigames/PoisonDrinkGame.vue'
import MarbleScoreGame from '../../../components/bigbrother/minigames/MarbleScoreGame.vue'
import OtevGame from '../../../components/bigbrother/minigames/OtevGame.vue'
import HideAndGoVetoGame from '../../../components/bigbrother/minigames/HideAndGoVeto.vue'
import CustomGamePlayer from '../../../components/bigbrother/minigames/CustomGamePlayer.vue'

const route = useRoute()
const authStore = useBbAuthStore()
const roundNum = computed(() => Number(route.params.round) || 1)
const myId = computed(() => authStore.currentUser?.id || '')

const nominees = ref<any[]>([])
const bbbbWinnerId = ref<string | null>(null)
const bbbbWinnerName = ref('')
const activeRoom = ref<MinigameRoom | null>(null)
const gameComponent = ref<Component | null>(null)
let pollTimer: ReturnType<typeof setInterval> | null = null

const winnerName = computed(() => bbbbWinnerName.value || nominees.value.find(n => n.id === bbbbWinnerId.value)?.name || '')

const showLobby = computed(() => {
  if (!activeRoom.value || activeRoom.value.status !== 'waiting') return false
  return activeRoom.value.participants.some(p => p.playerId === myId.value)
})

const gameComponentMap: Record<string, Component> = {
  'click-speed': markRaw(ClickSpeedGame),
  'memory-match': markRaw(MemoryMatchGame),
  'quick-math': markRaw(QuickMathGame),
  'balance-bar': markRaw(BalanceBarGame),
  'dice-duel': markRaw(DiceDuelGame),
  'power-challenge': markRaw(PowerChallengeGame),
  'klotski': markRaw(KlotskiGame),
  'swing-pointer': markRaw(SwingPointerGame),
  'minority': markRaw(MinorityGame),
  'spot-difference': markRaw(SpotDifferenceGame),
  'reaction': markRaw(ReactionGame),
  'sequence-memory': markRaw(SequenceMemoryGame),
  'jigsaw': markRaw(JigsawGame),
  'missing-number': markRaw(MissingNumberGame),
  'abraca': markRaw(AbracaGame),
  'describe-guess': markRaw(DescribeGuessGame),
  'stay-or-fold': markRaw(StayOrFoldGame),
  'catch-mistress': markRaw(CatchMistressGame),
  'german-heart': markRaw(GermanHeartGame),
  'number-divination': markRaw(NumberDivinationGame),
  'poker17': markRaw(Poker17Game),
  'poison-drink': markRaw(PoisonDrinkGame),
  'marble-score': markRaw(MarbleScoreGame),
  'otev': markRaw(OtevGame),
  'hide-and-go-veto': markRaw(HideAndGoVetoGame)
}

async function fetchData() {
  let avatarMap: Record<string, string | null> = {}
  try {
    const list = await bbGetActiveHouseguests()
    for (const h of (list || [])) avatarMap[h.id] = (h as any).avatar || null
  } catch {}
  try {
    const nom = await bbGetCurrentNomination()
    nominees.value = (nom?.nomineeIds || []).map((id: string, i: number) => ({
      id, name: nom.nomineeNames?.[i] || id, avatar: avatarMap[id] || null
    }))
    bbbbWinnerId.value = nom?.bbbbWinnerId || null
    bbbbWinnerName.value = nom?.bbbbWinnerName || ''
  } catch {}

  try {
    const currentRoom = await bbGetActiveMinigameRoom('bbbb')
    const room = currentRoom?.roundIndex === roundNum.value ? currentRoom : null
    activeRoom.value = room
    if (room && room.status !== 'finished' && room.participants.some(p => p.playerId === myId.value)) {
      if (room.minigameId?.startsWith('custom-')) gameComponent.value = markRaw(CustomGamePlayer)
      else gameComponent.value = gameComponentMap[room.minigameId] || null
    } else {
      gameComponent.value = null
    }
  } catch {}
}

async function onMinigameFinished(winner: { playerId: string; playerName: string }) {
  if (!winner.playerId) {
    activeRoom.value = null
    gameComponent.value = null
    return
  }
  try {
    await bbSetBbbbWinner(winner.playerId, winner.playerName)
    await fetchData()
  } catch (e) { console.error(e) }
}

onMounted(() => {
  fetchData()
  pollTimer = setInterval(fetchData, 5000)
})
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<style scoped>
.bbbb-player { max-width: 800px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.page-header h1 { font-size: 22px; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; }
.rule-bar { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; padding: 12px 18px; margin-bottom: 16px; font-size: 13px; }
.minigame-section { margin-bottom: 16px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; overflow: hidden; }
.card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 16px 20px; }
.card-title { font-size: 15px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 12px; }
.nominee-list { display: flex; flex-direction: column; gap: 8px; }
.nominee { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: var(--e-ink-paper-tint); border-radius: 0; }
.nominee.safe { border: 1px solid var(--e-ink-rule); }
.nominee.me { background: var(--e-ink-paper-tint); }
.nominee-name { flex: 1; color: var(--e-ink-text); }
.me-badge { background: var(--e-ink-paper); color: var(--e-ink-text); border-radius: 0; font-size: 11px; padding: 1px 8px; margin-left: 6px; }
.safe-badge { color: var(--e-ink-text); font-size: 12px; }
.muted { color: var(--e-ink-muted); font-size: 13px; }
.result-note { margin-top: 10px; color: var(--e-ink-text); font-size: 13px; }
.waiting { text-align: center; color: var(--e-ink-muted); padding: 24px; }
</style>
