<template>
  <div class="bb-hoh-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>HOH 竞争</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
          <span v-if="isHistory" class="history-tag">历史记录</span>
          <span v-else-if="isFuture" class="future-tag">未开始</span>
        </div>
      </div>
    </header>

    <!-- 加载中 -->
    <div class="wb-game-stage">
      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <span>加载中...</span>
      </div>

      <!-- 准备环节：房间已创建、等待开始 -->
      <div v-else-if="showLobby" class="minigame-section">
        <MinigameLobby :roomId="activeRoom.roomId" :gameTitle="activeRoom.minigameName"
          :rules="activeRoom.options?.rules || ''"
          :participants="activeRoom.participants" :myId="myId" />
      </div>

      <!-- 小游戏模式：有活跃房间且玩家在参与者中 -->
      <div v-else-if="showMinigame" class="minigame-section">
        <component :is="gameComponent" :roomId="activeRoom.roomId"
          :participants="activeRoom.participants" :gameTitle="activeRoom.minigameName" @finished="onMinigameFinished" />
      </div>

      <MinigameSpectatorPanel v-else-if="activeRoom?.spectatorState && !currentHoh"
        :title="activeRoom.minigameName" :game-id="activeRoom.minigameId"
        :status="activeRoom.status" :players="activeRoom.spectatorState" />

      <!-- 已有结果 -->
      <div v-else-if="currentHoh" class="hoh-announcement">
        <div class="hoh-card" :class="{ 'is-me': isMe(currentHoh.winnerName) }">
          <BBAvatar :name="currentHoh.winnerName" :avatar="(currentHoh as any).winnerAvatar || avatarOf(currentHoh.winnerName)" size="lg" />
          <div class="hoh-body">
            <div class="hoh-label">一家之主（HOH）</div>
            <div class="hoh-name">
              {{ currentHoh.winnerName }}
              <span v-if="isMe(currentHoh.winnerName)" class="me-badge">我</span>
            </div>
            <div class="hoh-desc" v-if="!isHistory">
              {{ isMe(currentHoh.winnerName) ? '恭喜！你是本周的 HOH，请前往提名页面选择两名被提名人。' : `${currentHoh.winnerName} 成为了本周的 HOH，将负责提名两名房客面临淘汰。` }}
            </div>
          </div>
        </div>
      </div>

      <!-- 上一轮 HOH 不能连任 -->
      <div v-else-if="isPrevHoh" class="hoh-card prev-hoh">
        <div class="hoh-crown"><BBIcon name="crown" /></div>
        <div class="hoh-body">
          <div class="hoh-label">不能连任</div>
          <div class="hoh-hint">你上一轮是 HOH，不能参加本轮 HOH 竞争，请等待 HOH 竞争结果。</div>
        </div>
      </div>

      <!-- 等待中 -->
      <div v-else class="hoh-card pending">
        <div class="hoh-crown"><BBIcon name="crown" /></div>
        <div class="hoh-body">
          <div class="hoh-label">HOH 竞争尚未进行</div>
          <div class="hoh-hint">等待管理员开启 HOH 竞争</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, markRaw, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { bbGetHohHistory, bbGetActiveMinigameRoom, bbRunHohCompetition, bbGetHohEligible, bbGetActiveHouseguests } from '../../../services/bbApi'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import MinigameLobby from '../../../components/bigbrother/MinigameLobby.vue'
import MinigameSpectatorPanel from '../../../components/bigbrother/MinigameSpectatorPanel.vue'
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
import type { BBHohRecord, MinigameRoom } from '../../../types/bigbrother'

const route = useRoute()
const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()

const roundNum = computed(() => Number(route.params.round) || 1)
const isHistory = computed(() => seasonStore.isStageCompleted(roundNum.value, 'hoh_competition'))
const isFuture = computed(() => seasonStore.getStageStatus(roundNum.value, 'hoh_competition') === 'future')
const isCurrentRound = computed(() => roundNum.value === seasonStore.currentRoundNumber)

const currentHoh = ref<BBHohRecord | null>(null)
const activeRoom = ref<MinigameRoom | null>(null)
const gameComponent = ref<Component | null>(null)
const loading = ref(true)
const isPrevHoh = ref(false)

const myId = computed(() => authStore.currentUser?.id || '')
const myName = computed(() => authStore.currentUser?.name || '')

const showMinigame = computed(() => {
  if (!activeRoom.value || activeRoom.value.status === 'finished') return false
  if (!activeRoom.value.participants) return false
  return activeRoom.value.participants.some(p => p.playerId === myId.value)
})

const showLobby = computed(() => showMinigame.value && activeRoom.value?.status === 'waiting')

const gameComponentMap: Record<string, Component> = {
  'click-speed': markRaw(ClickSpeedGame),
  'memory-match': markRaw(MemoryMatchGame),
  'quick-math': markRaw(QuickMathGame),
  'balance-bar': markRaw(BalanceBarGame),
  'dice-duel': markRaw(DiceDuelGame),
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
  'hide-and-go-veto': markRaw(HideAndGoVetoGame),
  'power-challenge': markRaw(PowerChallengeGame)
}

function isMe(name: string): boolean {
  return name === myName.value
}

const avatarMap = ref<Record<string, string | null>>({})
function avatarOf(name: string) { return avatarMap.value[name] || null }

async function onMinigameFinished(winner: { playerId: string; playerName: string }) {
  if (!winner.playerId) {
    activeRoom.value = null
    return
  }
  // 通知后端记录获胜者
  try {
    const result = await bbRunHohCompetition({
      winnerId: winner.playerId,
      winnerName: winner.playerName,
      minigameId: activeRoom.value?.minigameId || '',
      scores: {}
    })
    currentHoh.value = result
    activeRoom.value = null
  } catch (e: any) {
    console.error('记录 HOH 结果失败:', e)
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let checking = false

async function loadCurrentHoh(): Promise<boolean> {
  try {
    const history = await bbGetHohHistory()
    const roundKey = `round-${roundNum.value}`
    const rec = history.find(h => h.roundId === roundKey) || null
    currentHoh.value = rec
    if (rec) isPrevHoh.value = false
    return !!rec
  } catch { return false }
}

async function checkRoom() {
  if (checking) return
  checking = true
  try {
  // 优先刷新 HOH 结果：管理员指定 / 比赛结束后无需刷新页面即可跳转
  if (await loadCurrentHoh()) {
    activeRoom.value = null
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
    return
  }
  if (activeRoom.value?.status === 'finished') {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
    return
  }
  try {
    const room = await bbGetActiveMinigameRoom('hoh')
    if (room && (room.roundIndex ?? seasonStore.currentRoundNumber) === roundNum.value) {
      activeRoom.value = room
      if (room.minigameId?.startsWith('custom-')) {
        gameComponent.value = markRaw(CustomGamePlayer)
      } else {
        gameComponent.value = gameComponentMap[room.minigameId] || null
      }
      if (room.status === 'finished' && pollTimer) {
        clearInterval(pollTimer)
        pollTimer = null
      }
    } else {
      activeRoom.value = null
    }
  } catch {}
  } finally { checking = false }
}

async function initEligibility() {
  if (!currentHoh.value && isCurrentRound.value) {
    try {
      const eligible = await bbGetHohEligible()
      if (eligible.excludedHoh && eligible.excludedHoh.id === myId.value) {
        isPrevHoh.value = true
      }
    } catch {}
  }
}

// 任意实时广播（含管理员指定 HOH）→ 立即刷新
useBbRefresh(checkRoom,
  '/hoh', '/minigame/create-room', '/minigame/stop', '/minigame/set-winner', '/round-twist', '/season/set', '/season/next', '/season/reset'
)

onMounted(async () => {
  await loadCurrentHoh()

  // 加载房客头像映射
  try {
    const list: any = await bbGetActiveHouseguests()
    for (const h of (Array.isArray(list) ? list : [])) {
      if (h?.name) avatarMap.value[h.name] = h.avatar || null
    }
  } catch {}

  await initEligibility()
  await checkRoom()

  if (!currentHoh.value && (!activeRoom.value || activeRoom.value.status !== 'finished')) {
    pollTimer = setInterval(checkRoom, 4000)
  }

  loading.value = false
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<style scoped>
.bb-hoh-player { max-width: 600px; margin: 0 auto; padding: 16px; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.history-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.future-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.minigame-section { margin-bottom: 20px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; overflow: hidden; }
.hoh-announcement { animation: fadeIn 0.4s ease; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
.hoh-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 32px 24px; display: flex; align-items: center; gap: 20px; }
.hoh-card.is-me { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.hoh-card.pending { border-color: var(--e-ink-rule); }
.hoh-card.prev-hoh { border-color: var(--e-ink-rule); opacity: 0.8; }
.hoh-crown { font-size: 56px; flex-shrink: 0; }
.hoh-body { flex: 1; }
.hoh-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
.hoh-name { font-size: 28px; font-weight: 700; margin-bottom: 8px; }
.hoh-card:not(.is-me) .hoh-name { color: var(--e-ink-text); }
.hoh-card.is-me .hoh-name { color: var(--e-ink-text); }
.me-badge { background: var(--e-ink-paper); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 13px; font-weight: 600; margin-left: 8px; vertical-align: middle; }
.hoh-desc { font-size: 14px; line-height: 1.6; }
.hoh-card:not(.is-me) .hoh-desc { color: var(--e-ink-muted); }
.hoh-card.is-me .hoh-desc { color: var(--e-ink-text); }
.hoh-hint { color: var(--e-ink-muted); font-size: 14px; margin-top: 8px; }
.loading-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 60px 20px; color: var(--e-ink-muted); font-size: 14px; }
.loading-spinner { width: 32px; height: 32px; border: 3px solid var(--e-ink-rule-soft); border-top-color: var(--e-ink-text); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
