<template>
  <div class="bb-veto-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>否决权竞争</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
          <span v-if="isHistory" class="history-tag">历史记录</span>
          <span v-else-if="isFuture" class="future-tag">未开始</span>
        </div>
      </div>
    </header>

    <!-- POV 抽卡（存活 > 6） -->
    <div class="wb-game-stage">
      <div v-if="cardState && !cardDrawDone" class="card-draw-wrap wb-panel">
        <h3>POV 抽卡</h3>
        <VetoCardDraw :state="cardState" :myId="myId" :isAdmin="false" :canDeal="false" @draw="drawCard" />
      </div>

      <!-- 加载中 -->
      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <span>加载中...</span>
      </div>

      <!-- 准备环节 -->
      <div v-else-if="showLobby" class="minigame-section">
        <MinigameLobby :roomId="activeRoom.roomId" :gameTitle="activeRoom.minigameName"
          :rules="activeRoom.options?.rules || ''"
          :participants="activeRoom.participants" :myId="myId" />
      </div>

      <!-- 小游戏模式 -->
      <div v-else-if="showMinigame" class="minigame-section">
        <component :is="gameComponent" :roomId="activeRoom.roomId"
          :participants="activeRoom.participants" :gameTitle="activeRoom.minigameName" @finished="onMinigameFinished" />
      </div>

      <MinigameSpectatorPanel v-else-if="activeRoom?.spectatorState && !veto?.winnerId"
        :title="activeRoom.minigameName" :game-id="activeRoom.minigameId"
        :status="activeRoom.status" :players="activeRoom.spectatorState" />

      <!-- 等待进入比赛：room 已创建且我是参与者，但尚未开始 -->
      <div v-else-if="activeRoom && isParticipant" class="veto-card empty">
        <p><BBIcon name="game" /> 否决权比赛房间已就绪，等待管理员开始比赛...</p>
      </div>

      <!-- 已有结果 -->
      <template v-else-if="veto">
        <!-- 所有参与者展示 -->
        <div v-if="veto.participants && veto.participants.length > 0" class="participants-section">
          <div class="section-title">
            <span class="section-icon"><BBIcon name="game" /></span>
            <span>POV 参与者（{{ veto.participants.length }}人）</span>
            <span v-if="veto.winnerId" class="has-winner-tag">已有获胜者</span>
          </div>
          <div class="participant-grid">
            <div v-for="p in veto.participants" :key="p.playerId" class="participant-card"
              :class="{
                winner: p.playerId === veto.winnerId,
                hoh: p.playerId === hohId,
                nominee: nomineeIds.includes(p.playerId),
                picked: p.source === 'picked',
                self: p.playerId === myId
              }">
              <div class="p-avatar-wrap">
                <BBAvatar :name="p.playerName" :avatar="(p as any).avatar || avatarMap[p.playerId] || null" size="md" />
                <span v-if="p.playerId === veto.winnerId" class="p-crown"><BBIcon name="trophy" /></span>
              </div>
              <div class="p-name">{{ p.playerName }}</div>
              <div class="p-tags">
                <span v-if="p.playerId === hohId" class="p-tag hoh-tag">HOH</span>
                <span v-if="nomineeIds.includes(p.playerId)" class="p-tag nom-tag">提名</span>
                <span v-if="p.source === 'drawn'" class="p-tag drawn-tag">抽中</span>
                <span v-if="p.source === 'picked'" class="p-tag picked-tag">
                  自选自 {{ getPickerName(p.pickedBy) }}
                </span>
                <span v-if="p.source === 'default' && p.playerId !== hohId && !nomineeIds.includes(p.playerId)" class="p-tag default-tag">必定</span>
                <span v-if="p.playerId === veto.winnerId" class="p-tag winner-tag"><BBIcon name="trophy" /> 获胜者</span>
                <span v-if="p.playerId === myId" class="p-tag self-tag">我</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 获胜者展示 -->
        <div v-if="veto.winnerId" class="veto-card winner-card">
          <div class="veto-icon"><BBIcon name="shield" /></div>
          <div class="veto-info">
            <div class="veto-label">否决权获得者</div>
            <div class="veto-winner">{{ veto.winnerName }}</div>
            <div v-if="isMe(veto.winnerName)" class="me-badge">恭喜你赢得了否决权！</div>
          </div>
        </div>
      </template>

      <!-- 自选区域：仅 HOH/被抽中的提名者可见 -->
      <div v-if="showPickSection" class="pick-section wb-panel">
        <div class="pick-header">
          <span class="pick-icon"><BBIcon name="target" /></span>
          <div class="pick-header-text">
            <div class="pick-title">你被抽中参加 POV，请选择一名房客加入！</div>
            <div class="pick-subtitle">作为 {{ myPickRole === 'hoh' ? 'HOH' : '被提名者' }}，你可以额外选 1 人参加否决权竞争</div>
          </div>
        </div>
        <div v-if="myPickedPlayer" class="pick-done">
          <span class="pick-done-icon"><BBIcon name="check" /></span>
          <span>你已选择：<strong>{{ myPickedPlayer }}</strong></span>
        </div>
        <div v-else class="pick-form">
          <div class="pick-options">
            <div v-for="opt in pickableOptions" :key="opt.playerId" class="pick-option"
              :class="{ selected: selectedPickId === opt.playerId }" @click="selectedPickId = opt.playerId">
              <BBAvatar :name="opt.playerName" :avatar="avatarMap[opt.playerId] || null" size="sm" />
              <span class="pick-option-name">{{ opt.playerName }}</span>
              <span v-if="selectedPickId === opt.playerId" class="pick-check">✓</span>
            </div>
          </div>
          <button class="bb-btn bb-btn-pick" :disabled="!selectedPickId || picking" @click="confirmPick">
            {{ picking ? '确认中...' : '确认自选' }}
          </button>
        </div>
      </div>

      <!-- 等待中 -->
      <div v-if="!veto && !activeRoom" class="veto-card empty">
        <p>否决权竞争尚未进行，等待管理员开始</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, markRaw, watch, type Component } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useRoute } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { bbGetVetoHistory, bbGetActiveMinigameRoom, bbRunVetoCompetition, bbGetCurrentHoh, bbGetCurrentNomination, bbPickVetoParticipant, bbGetVetoPickable, bbGetCurrentVeto, bbGetActiveHouseguests } from '../../../services/bbApi'
import { useBbRealtimeStore } from '../../../stores/bbRealtimeStore'
import VetoCardDraw from '../../../components/bigbrother/VetoCardDraw.vue'
import MinigameLobby from '../../../components/bigbrother/MinigameLobby.vue'
import MinigameSpectatorPanel from '../../../components/bigbrother/MinigameSpectatorPanel.vue'
import ClickSpeedGame from '../../../components/bigbrother/minigames/ClickSpeedGame.vue'
import MemoryMatchGame from '../../../components/bigbrother/minigames/MemoryMatchGame.vue'
import QuickMathGame from '../../../components/bigbrother/minigames/QuickMathGame.vue'
import BalanceBarGame from '../../../components/bigbrother/minigames/BalanceBarGame.vue'
import DiceDuelGame from '../../../components/bigbrother/minigames/DiceDuelGame.vue'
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
import type { BBVetoRecord, MinigameRoom } from '../../../types/bigbrother'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'

const route = useRoute()
const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()

const roundNum = computed(() => Number(route.params.round) || 1)
const isHistory = computed(() => seasonStore.isStageCompleted(roundNum.value, 'veto_competition'))
const isFuture = computed(() => seasonStore.getStageStatus(roundNum.value, 'veto_competition') === 'future')
const veto = ref<BBVetoRecord | null>(null)
const activeRoom = ref<MinigameRoom | null>(null)
const gameComponent = ref<Component | null>(null)
const hohId = ref('')
const nomineeIds = ref<string[]>([])
const pickablePlayers = ref<{ playerId: string; playerName: string }[]>([])
const loading = ref(true)
const avatarMap = ref<Record<string, string | null>>({})

const myId = computed(() => authStore.currentUser?.id || '')
const myName = computed(() => authStore.currentUser?.name || '')

// POV 抽卡
const realtime = useBbRealtimeStore()
const vetoRecord = ref<any>(null)
const myRoundId = computed(() => `round-${roundNum.value}`)
const cardState = computed(() => {
  const rt = realtime.lastVetoCard
  if (rt && rt.roundId === myRoundId.value && rt.cardDraw) return rt.cardDraw
  return vetoRecord.value?.cardDraw || null
})
const cardDrawDone = computed(() => {
  const cs = cardState.value
  if (!cs) return false
  if (cs.finished != null) return cs.finished
  return (cs.drawerIndex || 0) >= (cs.drawerOrder || []).length
})
async function drawCard() {
  const res = await realtime.vetoDraw()
  if (!res.success) alert(res.error || '抽卡失败')
  await loadVeto()
}
async function loadVeto() {
  try { vetoRecord.value = await bbGetCurrentVeto() } catch {}
}

const isParticipant = computed(() => {
  if (!activeRoom.value?.participants) return false
  return activeRoom.value.participants.some(p => p.playerId === myId.value)
})

const showMinigame = computed(() => {
  if (!activeRoom.value || activeRoom.value.status === 'finished') return false
  if (!activeRoom.value.participants) return false
  return isParticipant.value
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
  'hide-and-go-veto': markRaw(HideAndGoVetoGame)
}

function isMe(name: string): boolean { return name === myName.value }

// ===== 自选逻辑 =====
const selectedPickId = ref('')
const picking = ref(false)

// 当前用户是否为可自选的 HOH/被抽中的提名者（通过 API 判断）
const myCanPick = computed(() => {
  return pickablePlayers.value.length > 0
})

const myPickRole = computed<'hoh' | 'nominee' | ''>(() => {
  if (myId.value === hohId.value) return 'hoh'
  if (nomineeIds.value.includes(myId.value)) return 'nominee'
  return ''
})

// 我已经自选了谁
const myPickedPlayer = computed(() => {
  if (!veto.value || !myCanPick.value) return ''
  const picked = veto.value.participants?.find(p => p.source === 'picked' && p.pickedBy === myId.value)
  return picked?.playerName || ''
})

// 可选池：从 API 获取
const pickableOptions = computed(() => {
  return pickablePlayers.value
})

function getPickerName(pickedBy?: string): string {
  if (!pickedBy) return ''
  const p = veto.value?.participants?.find(pp => pp.playerId === pickedBy)
  return p?.playerName || ''
}

async function confirmPick() {
  if (!selectedPickId.value || picking.value || !myCanPick.value) return
  picking.value = true
  try {
    const result = await bbPickVetoParticipant(myId.value, selectedPickId.value) as any
    veto.value = result as BBVetoRecord
    selectedPickId.value = ''
    // 刷新 pickable 数据
    await loadPickable()
  } catch (e: any) {
    alert(e?.message || '自选失败')
  } finally {
    picking.value = false
  }
}

async function loadPickable() {
  try {
    const res = await bbGetVetoPickable()
    if (res.canPick) {
      pickablePlayers.value = res.pickablePlayers || []
    } else {
      pickablePlayers.value = []
    }
  } catch {}
}

// 显示自选区域的条件：从 API 获取 canPick 信息
const showPickSection = computed(() => {
  if (pickablePlayers.value.length === 0) return false
  if (myPickedPlayer.value) return false  // 已选过
  if (veto.value?.winnerId) return false  // 已有获胜者
  if (activeRoom.value) return false      // 已进入小游戏
  // 抽卡模式下：必须等全部抽卡结束
  if (cardState.value && !cardDrawDone.value) return false
  return true
})

async function onMinigameFinished(winner: { playerId: string; playerName: string }) {
  if (!winner.playerId) {
    activeRoom.value = null
    return
  }
  try {
    const result = await bbRunVetoCompetition({
      winnerId: winner.playerId,
      winnerName: winner.playerName,
      minigameId: activeRoom.value?.minigameId || '',
      scores: {}
    })
    veto.value = result as any
    activeRoom.value = null
  } catch (e: any) {
    console.error('记录 Veto 结果失败:', e)
  }
}

// 加载 HOH 和提名信息
async function loadHohAndNom() {
  try {
    const hoh = await bbGetCurrentHoh()
    hohId.value = (hoh as any)?.winnerId || ''
  } catch {}
  try {
    const nom = await bbGetCurrentNomination()
    nomineeIds.value = (nom as any)?.nomineeIds || []
  } catch {}
}

watch(() => realtime.lastVetoCard, async (v) => {
  if (!v || v.roundId !== myRoundId.value) return
  await loadVeto()
  await loadPickable()
})

async function loadRoundVeto() {
  try {
    const history = await bbGetVetoHistory()
    const roundKey = `round-${roundNum.value}`
    veto.value = history.find(h => h.roundId === roundKey) || null
  } catch {}
}

useBbRefresh(async () => {
  await loadRoundVeto()
  if (roundNum.value !== seasonStore.currentRoundNumber) return
  await Promise.all([loadHohAndNom(), loadPickable(), loadVeto()])
}, '/veto', '/nomination/set', '/round-twist', '/season/set', '/season/next', '/season/reset')

let pollTimer: ReturnType<typeof setInterval> | null = null
let pickPollTimer: ReturnType<typeof setInterval> | null = null
let disposed = false

onUnmounted(() => {
  disposed = true
  if (pollTimer) clearInterval(pollTimer)
  if (pickPollTimer) clearInterval(pickPollTimer)
})

onMounted(async () => {
  await loadRoundVeto()

  await loadHohAndNom()
  await loadPickable()
  await loadVeto()

  try {
    const list = await bbGetActiveHouseguests()
    const m: Record<string, string | null> = {}
    for (const h of (list || [])) m[h.id] = h.avatar || null
    avatarMap.value = m
  } catch {}

  // 检查活跃的小游戏房间
  const checkRoom = async () => {
    try {
      const room = await bbGetActiveMinigameRoom('veto')
      if (room && (room.roundIndex ?? seasonStore.currentRoundNumber) === roundNum.value) {
        activeRoom.value = room
        if (room.minigameId?.startsWith('custom-')) {
          gameComponent.value = markRaw(CustomGamePlayer)
        } else {
          gameComponent.value = gameComponentMap[room.minigameId] || null
        }
      } else {
        const hadRoom = !!activeRoom.value
        activeRoom.value = null
        if (hadRoom) await loadRoundVeto()
      }
    } catch {}

    if (veto.value?.winnerId) {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
      return
    }
  }

  await checkRoom()
  if (disposed) return
  if (!veto.value?.winnerId) {
    pollTimer = setInterval(checkRoom, 4000)
  }

  // 如果需要自选，轮询 veto 记录以获取最新状态
  if (!veto.value?.winnerId) {
    pickPollTimer = setInterval(async () => {
      if (activeRoom.value || veto.value?.winnerId) return
      await loadRoundVeto()
      if (!veto.value?.winnerId) await loadPickable()
    }, 3000)
  }

  loading.value = false

})
</script>

<style scoped>
.bb-veto-player { max-width: 700px; margin: 0 auto; padding: 16px; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.history-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.future-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.loading-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 60px 20px; color: var(--e-ink-muted); font-size: 14px; }
.loading-spinner { width: 32px; height: 32px; border: 3px solid var(--e-ink-rule-soft); border-top-color: var(--e-ink-text); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.minigame-section { margin-bottom: 20px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; overflow: hidden; }

/* 参与者展示区 */
.participants-section {
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  padding: 20px;
  margin-bottom: 16px;
}
.section-title {
  display: flex; align-items: center; gap: 8px;
  font-size: 15px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 16px;
}
.section-icon { font-size: 18px; }
.has-winner-tag { margin-left: auto; font-size: 11px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); padding: 2px 10px; border-radius: 0; }

.participant-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}
.participant-card {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 12px 8px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  transition: all 0.2s;
}
.participant-card.winner { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.participant-card.hoh { border-color: var(--e-ink-rule); }
.participant-card.nominee { border-color: var(--e-ink-rule); }
.participant-card.picked { border-color: var(--e-ink-rule); }
.participant-card.self { border-color: var(--e-ink-rule); }

.p-avatar-wrap { position: relative; }
.p-avatar {
  width: 40px; height: 40px; border-radius: 50%;
  background: var(--e-ink-paper);
  display: flex; align-items: center; justify-content: center;
  font-size: 16px; font-weight: 600; color: var(--e-ink-text);
}
.winner .p-avatar { background: var(--e-ink-paper); }
.hoh .p-avatar { background: var(--e-ink-panel); }
.nominee .p-avatar { background: var(--e-ink-panel); }
.p-crown { position: absolute; top: -4px; right: -4px; font-size: 14px; }

.p-name { font-size: 12px; color: var(--e-ink-text); font-weight: 500; text-align: center; }
.winner .p-name { color: var(--e-ink-text); font-weight: 700; }

.p-tags { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.p-tag { font-size: 9px; padding: 1px 5px; border-radius: 0; font-weight: 500; }
.hoh-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.nom-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.drawn-tag { background: var(--e-ink-paper-tint); color: var(--e-ink-text); }
.picked-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.default-tag { background: var(--e-ink-paper-tint); color: var(--e-ink-muted); }
.winner-tag { background: var(--e-ink-panel); color: var(--e-ink-text); }
.self-tag { background: var(--e-ink-panel); color: var(--e-ink-text); }

/* 获胜者卡片 */
.veto-card {
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule); border-radius: 0;
  padding: 24px; display: flex; align-items: center; gap: 20px;
  margin-bottom: 16px;
}
.veto-card.empty { border-color: var(--e-ink-rule); }
.veto-card.empty p { text-align: center; color: var(--e-ink-muted); width: 100%; margin: 0; }
.veto-icon { font-size: 48px; }
.veto-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.veto-winner { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.me-badge { display: inline-block; margin-top: 8px; background: var(--e-ink-paper); color: var(--e-ink-text); padding: 4px 12px; border-radius: 0; font-size: 12px; font-weight: 600; }

/* 自选区域 */
.pick-section {
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  padding: 20px;
  margin-bottom: 16px;
}
.pick-header {
  display: flex; align-items: flex-start; gap: 12px; margin-bottom: 16px;
}
.pick-icon { font-size: 28px; }
.pick-header-text { flex: 1; }
.pick-title { font-size: 15px; font-weight: 600; color: var(--e-ink-text); }
.pick-subtitle { font-size: 12px; color: var(--e-ink-muted); margin-top: 4px; }

.pick-done {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 16px;
  background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0;
  font-size: 14px; color: var(--e-ink-text);
}
.pick-done-icon { font-size: 16px; }
.pick-done strong { font-weight: 600; }

.pick-form {
  display: flex; flex-direction: column; gap: 12px;
}
.pick-options { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
.pick-option { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; cursor: pointer; transition: all 0.15s; }
.pick-option:hover { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.pick-option.selected { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.pick-option-name { flex: 1; font-size: 14px; color: var(--e-ink-text); }
.pick-check { color: var(--e-ink-muted); font-weight: 700; }
.pick-select {
  flex: 1;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 10px 14px; border-radius: 0; font-size: 13px; outline: none;
}
.pick-select:focus { border-color: var(--e-ink-text); }
.pick-select option { background: var(--e-ink-paper); color: var(--e-ink-text); }

.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 10px 24px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px; }
.bb-btn:hover:not(:disabled) { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-pick { border-color: var(--e-ink-rule); color: var(--e-ink-muted); white-space: nowrap; }
.bb-btn-pick:hover:not(:disabled) { background: var(--e-ink-paper-tint); }
</style>
