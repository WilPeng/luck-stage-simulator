<template>
  <div class="poker17">
    <div v-if="combinedError" class="p17-error"><BBIcon name="warning" /> {{ combinedError }}</div>

    <!-- 倒计时 -->
    <div v-if="showCountdown" class="p17-countdown">
      <div class="p17-countdown-label">比赛即将开始</div>
      <div class="p17-countdown-value">{{ Math.ceil(countdown) }}</div>
    </div>

    <!-- 同步牌局 -->
    <div v-else-if="showSyncing" class="p17-countdown">
      <div class="p17-countdown-label">正在同步牌局…</div>
    </div>

    <!-- 牌桌 -->
    <div v-else-if="gs" class="p17-table">
      <div class="p17-topbar">
        <div class="p17-round">第 {{ gs.round }} / {{ gs.totalRounds }} 局</div>
        <div class="p17-phase">{{ gs.phaseLabel }}</div>
        <div class="p17-pot">底池 <strong>{{ gs.pot }}</strong></div>
      </div>

      <!-- 对手 -->
      <div class="p17-player opponent" :class="{ active: gs.turnPlayerId === opponentId }">
        <BBAvatar :name="opponentName" :avatar="avatarOf(opponentId)" size="md" />
        <div class="p17-player-info">
          <div class="p17-player-name">{{ opponentName }}</div>
          <div class="p17-player-chips"><BBIcon name="circle" /> {{ chipsOf(opponentId) }}</div>
        </div>
        <div class="p17-player-bet" v-if="betsOf(opponentId)">下注 {{ betsOf(opponentId) }}</div>
        <div class="p17-opponent-hand">
          <template v-if="!opponentHandRevealed">
            <div v-for="n in opponentHandCount" :key="n" class="p17-card back"><BBIcon name="cards" /></div>
          </template>
          <template v-else>
            <div v-for="(card, i) in opponentHand" :key="'o' + i" class="p17-card" :class="card.color">
              <span class="rank">{{ card.joker ? 'J' : card.rank }}</span>
              <span class="suit">{{ card.joker ? '🃏' : card.suit }}</span>
            </div>
          </template>
        </div>
      </div>

      <div class="p17-center">
        <div class="p17-pot-big"><BBIcon name="circle" /> {{ gs.pot }}</div>
        <div class="p17-status">{{ statusHint }}</div>
        <div v-if="gs.currentBet > 0 && (gs.phase === 'bet1' || gs.phase === 'bet2')" class="p17-current-bet">
          当前需跟注 {{ gs.action.callAmount }}
        </div>
      </div>

      <!-- 自己 -->
      <div class="p17-player me" :class="{ active: gs.turnPlayerId === myId }">
        <BBAvatar :name="myName" :avatar="avatarOf(myId)" size="md" />
        <div class="p17-player-info">
          <div class="p17-player-name">{{ myName }}<span class="p17-me">（你）</span></div>
          <div class="p17-player-chips"><BBIcon name="circle" /> {{ chipsOf(myId) }}</div>
        </div>
        <div class="p17-player-bet" v-if="betsOf(myId)">下注 {{ betsOf(myId) }}</div>
      </div>

      <!-- 自己的手牌 -->
      <div class="p17-hand-wrap">
        <div class="p17-hand">
          <div
            v-for="(card, index) in myHand"
            :key="card.id"
            class="p17-card hand-card"
            :class="[
              card.color,
              { joker: card.joker, selected: selectedIndices.includes(index), selectable: canSelectCards }
            ]"
            @click="toggleCard(index)"
          >
            <span class="rank">{{ card.joker ? 'JOKER' : card.rank }}</span>
            <span class="suit">{{ card.joker ? '🃏' : card.suit }}</span>
          </div>
          <div v-if="!myHand.length" class="p17-no-hand">等待发牌…</div>
        </div>
        <div v-if="phase === 'exchange' && gs.exchange.isMyTurn" class="p17-exchange-hint">
          点击手牌选择交换 · 已选 {{ selectedIndices.length }} / {{ gs.exchange.maxSelectable }} 张
          · 剩余牌堆 {{ gs.exchange.remainingDeck }} 张
        </div>
      </div>

      <!-- 操作区 -->
      <div class="p17-controls">
        <!-- 切牌 -->
        <template v-if="phase === 'cut'">
          <div class="p17-ctrl-title">切牌阶段</div>
          <p class="p17-ctrl-desc">双方各有一次切牌机会，切牌只改变牌堆顺序，不会公开牌面。</p>
          <div class="p17-btn-row">
            <button v-if="gs.cut.canCut" class="p17-btn primary" @click="cutDeck">切牌（随机）</button>
            <span v-else class="p17-muted">你已切牌，等待对手…</span>
            <span class="p17-muted">对手：{{ gs.cut.done[opponentId] ? '已切牌' : '未切牌' }}</span>
          </div>
        </template>

        <!-- 第一 / 第二轮下注 -->
        <template v-else-if="phase === 'bet1' || phase === 'bet2'">
          <div class="p17-ctrl-title">
            {{ phase === 'bet1' ? '第一轮下注' : '第二轮下注' }}
            <span class="p17-turn-tag" :class="{ mine: isMyTurn }">{{ isMyTurn ? '轮到你' : '等待对手' }}</span>
          </div>
          <template v-if="isMyTurn">
            <div class="p17-bet-meta">
              <span v-if="available.includes('bet')">最低下注 {{ action.minBet }} · 最高 {{ action.maxBet }}</span>
              <span v-else-if="available.includes('raise')">加注范围 {{ action.raiseMin }} - {{ action.raiseMax }}（个人累计上限 30）</span>
              <span v-else-if="available.includes('call')">需跟注 {{ action.callAmount }}</span>
            </div>
            <div v-if="showWager" class="p17-wager">
              <input v-model.number="wager" type="range" :min="wagerMin" :max="wagerMax" :step="wagerStep" />
              <span class="p17-wager-value">{{ wager }}</span>
            </div>
            <div class="p17-btn-row">
              <button v-if="available.includes('check')" class="p17-btn" @click="doCheck">过牌 Check</button>
              <button v-if="available.includes('bet')" class="p17-btn primary" @click="doBet">下注 {{ wager }}</button>
              <button v-if="available.includes('call')" class="p17-btn primary" @click="doCall">跟注 {{ action.callAmount }}</button>
              <button v-if="available.includes('raise')" class="p17-btn" @click="doRaise">加注到 {{ wager }}</button>
              <button v-if="available.includes('fold')" class="p17-btn danger" @click="doFold">弃牌 Fold</button>
            </div>
          </template>
          <p v-else class="p17-muted">等待 {{ opponentName }} 行动…</p>
        </template>

        <!-- 换牌 -->
        <template v-else-if="phase === 'exchange'">
          <div class="p17-ctrl-title">
            换牌阶段
            <span class="p17-turn-tag" :class="{ mine: gs.exchange.isMyTurn }">{{ gs.exchange.isMyTurn ? '轮到你' : '等待对手' }}</span>
          </div>
          <p class="p17-ctrl-desc">
            本局剩余牌堆 {{ gs.exchange.remainingDeck }} 张 · 双方合计最多换 7 张。
            <template v-if="gs.exchange.done[myId]">你已换牌，等待对手…</template>
            <template v-else-if="gs.exchange.isMyTurn">你最多可换 {{ gs.exchange.maxSelectable }} 张。</template>
            <template v-else>等待对手换牌…</template>
          </p>
          <div class="p17-btn-row">
            <button v-if="gs.exchange.isMyTurn" class="p17-btn primary" @click="confirmExchange">
              确认换牌（{{ selectedIndices.length }} 张）
            </button>
          </div>
        </template>

        <!-- 本局结算 -->
        <template v-else-if="phase === 'round_result'">
          <div class="p17-ctrl-title">第 {{ gs.round }} 局结算</div>
          <div v-if="lastResult" class="p17-result">
            <div v-if="lastResult.type === 'showdown'" class="p17-showdown">
              <div class="p17-showdown-row" :class="{ winner: lastResult.winnerIds.includes(myId) }">
                <div class="p17-showdown-name">{{ myName }}</div>
                <div class="p17-showdown-cards">
                  <span v-for="(c, i) in resultHand(myId)" :key="'m' + i" class="p17-mini-card" :class="c.color">{{ cardText(c) }}</span>
                </div>
                <div class="p17-showdown-type">{{ evalName(myId) }}</div>
                <div class="p17-showdown-delta" :class="deltaClass(myId)">{{ deltaText(myId) }}</div>
              </div>
              <div class="p17-vs">VS</div>
              <div class="p17-showdown-row" :class="{ winner: lastResult.winnerIds.includes(opponentId) }">
                <div class="p17-showdown-name">{{ opponentName }}</div>
                <div class="p17-showdown-cards">
                  <span v-for="(c, i) in resultHand(opponentId)" :key="'o' + i" class="p17-mini-card" :class="c.color">{{ cardText(c) }}</span>
                </div>
                <div class="p17-showdown-type">{{ evalName(opponentId) }}</div>
                <div class="p17-showdown-delta" :class="deltaClass(opponentId)">{{ deltaText(opponentId) }}</div>
              </div>
              <div class="p17-result-summary">
                {{ lastResult.winnerNames.join('、') }} 赢得全部底池 {{ lastResult.pot }} 枚（含双方底注）
              </div>
            </div>
            <div v-else-if="lastResult.type === 'fold'" class="p17-result-simple">
              <div class="p17-result-icon"><BBIcon name="flag" /></div>
              <div>
                <strong>{{ lastResult.folderName }}</strong> 弃牌，<strong>{{ lastResult.winnerNames.join('、') }}</strong>
                赢得全部底池 {{ lastResult.pot }} 枚（含双方底注）。
              </div>
            </div>
            <div v-else class="p17-result-simple">
              <div class="p17-result-icon"><BBIcon name="game" /></div>
              <div>双方连续过牌，本局 No Contest；双方底注共 {{ lastResult.refundedAnte }} 枚已退还。</div>
            </div>
          </div>
          <div class="p17-btn-row">
            <button v-if="gs.canNextRound" class="p17-btn primary" @click="nextRound">继续下一局</button>
            <span v-else class="p17-muted">第10局结束，正在结算比赛…</span>
          </div>
        </template>
      </div>

      <!-- 比赛结束 -->
      <div v-if="matchOver" class="p17-match-over">
        <div class="p17-final-title"><BBIcon name="trophy" /> 比赛结束</div>
        <div class="p17-final-players">
          <div v-for="p in finalPlayers" :key="p.playerId" class="p17-final-player" :class="{ winner: p.isWinner }">
            <BBAvatar :name="p.playerName" :avatar="avatarOf(p.playerId)" size="sm" />
            <div class="p17-final-name">{{ p.playerName }}<span v-if="p.playerId === myId">（你）</span></div>
            <div class="p17-final-chips">最终筹码 <strong>{{ p.chips }}</strong></div>
            <div class="p17-final-net" :class="p.net >= 0 ? 'up' : 'down'">
              净收益 {{ p.net >= 0 ? '+' : '' }}{{ p.net }}
            </div>
            <div v-if="p.isWinner" class="p17-final-badge">获胜</div>
          </div>
        </div>
        <div class="p17-final-winner">
          {{ finalResult?.isTie ? '双方并列获胜' : `${finalResult?.winnerNames?.join('、') || winner?.playerName || ''} 最终获胜` }}
        </div>
        <div v-if="finalDecisionText" class="p17-final-reason">{{ finalDecisionText }}</div>
        <div class="p17-final-total">
          双方总筹码 {{ finalResult?.totalChips ?? gs.totalChips ?? 200 }} 枚
        </div>
      </div>
    </div>

    <div v-else class="p17-countdown">
      <div class="p17-countdown-label">等待比赛数据…</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import BBAvatar from '../BBAvatar.vue'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useMinigameSocket } from '../../../composables/useMinigameSocket'
import {
  bbGetActiveHouseguests,
  type Poker17RoomPlayer
} from '../../../services/bbApi'

const props = withDefaults(defineProps<{
  roomId: string
  participants?: Poker17RoomPlayer[]
  gameTitle?: string
}>(), {
  participants: () => [],
  gameTitle: '17 Poker'
})

const emit = defineEmits<{
  (e: 'finished', winner: { playerId: string; playerName: string }): void
}>()

const authStore = useBbAuthStore()
const myId = computed(() => authStore.currentUser?.id || '')
const myName = computed(() => authStore.currentUser?.name || '我')

const activeRoomId = ref<string | null>(props.roomId)
const selectedIndices = ref<number[]>([])
const wager = ref(5)
const finishedEmitted = ref(false)
const avatarDirectory = ref<Record<string, string | null>>({})

const {
  gameState: gs, countdown, participants: sockParticipants,
  winner, scores, finished, error, connect, joinRoom, sendAction, disconnect
} = useMinigameSocket(activeRoomId)

const phase = computed(() => gs.value?.phase || '')
const action = computed(() => gs.value?.action || {
  available: [], minBet: 0, maxBet: 0, callAmount: 0, raiseMin: 0, raiseMax: 0, maxSelectable: 0
})
const available = computed<string[]>(() => action.value.available || [])
const myHand = computed<any[]>(() => gs.value?.myHand || [])
const opponentId = computed(() => {
  const players = gs.value?.players || []
  const other = players.find((p: any) => p.playerId !== myId.value)
  return other?.playerId || ''
})
const opponentName = computed(() => {
  const other = (gs.value?.players || []).find((p: any) => p.playerId === opponentId.value)
  return other?.playerName || '对手'
})
const opponentHand = computed<any[]>(() => gs.value?.opponentHand || [])
const opponentHandCount = computed(() => gs.value?.opponentHandCount ?? 0)
const opponentHandRevealed = computed(() => Array.isArray(gs.value?.opponentHand) && gs.value.opponentHand.length > 0)
const isMyTurn = computed(() => !!gs.value && gs.value.turnPlayerId === myId.value)
const lastResult = computed(() => gs.value?.lastResult || null)
const finalResult = computed(() => gs.value?.finalResult || null)
const matchOver = computed(() => !!gs.value?.matchOver || !!finished.value)
const inGame = computed(() => !!gs.value?.phase)
const showCountdown = computed(() => !inGame.value && countdown.value > 0)
const showSyncing = computed(() => !inGame.value && !showCountdown.value && !matchOver.value)

const combinedError = computed(() => error.value || '')

const displayParticipants = computed<Poker17RoomPlayer[]>(() => {
  const live = (sockParticipants.value || []) as Poker17RoomPlayer[]
  if (live.length) return live
  return (props.participants || []) as Poker17RoomPlayer[]
})

const wagerMin = computed(() => {
  if (available.value.includes('raise')) return action.value.raiseMin
  if (available.value.includes('bet')) return action.value.minBet
  return 0
})
const wagerMax = computed(() => {
  if (available.value.includes('raise')) return action.value.raiseMax
  if (available.value.includes('bet')) return action.value.maxBet
  return 0
})
const showWager = computed(() => wagerMax.value > wagerMin.value)
const wagerStep = computed(() => {
  const diff = wagerMax.value - wagerMin.value
  return diff > 0 && diff % 5 === 0 ? 5 : 1
})

const canSelectCards = computed(() => phase.value === 'exchange' && !!gs.value?.exchange?.isMyTurn)
const maxSelectable = computed(() => gs.value?.exchange?.maxSelectable || 0)

const finalDecisionText = computed(() => {
  const fr = finalResult.value
  if (!fr) return ''
  if (fr.endReason === 'chips_zero') {
    const loser = (gs.value?.players || []).find((p: any) => (fr.chips?.[p.playerId] ?? 0) <= 0)
    return `${loser?.playerName || '对手'} 筹码归零，${fr.winnerNames?.[0] || ''} 直接获胜`
  }
  if (fr.endReason === 'round10') return '10局后双方筹码相同，按第10局筹码增加判定胜负'
  if (fr.endReason === 'tie') return '10局后双方筹码相同，且第10局无净增，比赛平局'
  if (fr.endReason === 'chips') return '10局后筹码更多者获胜'
  return ''
})

const finalPlayers = computed(() => {
  const fr = finalResult.value
  const fallbackChips = scores.value || {}
  return (gs.value?.players || []).map((p: any) => ({
    ...p,
    chips: fr?.chips?.[p.playerId] ?? fallbackChips[p.playerId] ?? p.chips,
    net: fr?.net?.[p.playerId] ?? ((fallbackChips[p.playerId] ?? p.chips) - 100),
    isWinner: fr?.winnerIds?.includes(p.playerId) || winner.value?.playerId === p.playerId
  }))
})

const statusHint = computed(() => {
  if (!gs.value) return ''
  if (gs.value.phase === 'cut') return '切牌中 · 牌面不会公开'
  if (gs.value.phase === 'bet1') return isMyTurn.value ? '轮到你下注' : `等待 ${opponentName.value} 下注`
  if (gs.value.phase === 'exchange') return gs.value.exchange?.isMyTurn ? '轮到你的换牌' : `等待 ${opponentName.value} 换牌`
  if (gs.value.phase === 'bet2') return isMyTurn.value ? '轮到你行动' : `等待 ${opponentName.value} 行动`
  if (gs.value.phase === 'round_result') return '本局结算'
  if (gs.value.phase === 'match_over') return '比赛结束'
  return ''
})

function chipsOf(pid: string): number {
  return Number(gs.value?.chips?.[pid] ?? 0)
}
function betsOf(pid: string): number {
  return Number(gs.value?.bets?.[pid] ?? 0)
}
function avatarOf(pid: string): string | null {
  const p = displayParticipants.value.find(x => x.playerId === pid)
  if (p?.avatar) return p.avatar
  if (pid && avatarDirectory.value[pid]) return avatarDirectory.value[pid]
  if (pid === myId.value && authStore.currentUser?.avatar) return authStore.currentUser.avatar
  const gp = (gs.value?.players || []).find((x: any) => x.playerId === pid)
  return gp?.avatar || null
}

async function loadAvatarDirectory() {
  try {
    const list = await bbGetActiveHouseguests()
    const map: Record<string, string | null> = {}
    for (const h of (list || [])) {
      if (h?.id) map[h.id] = h.avatar || null
    }
    avatarDirectory.value = map
  } catch { /* ignore */ }
}
function cardText(card: any): string {
  if (!card) return ''
  return card.joker ? '🃏' : `${card.rank}${card.suit || ''}`
}
function resultHand(pid: string): any[] {
  const lr = lastResult.value
  if (lr?.hands?.[pid]) return lr.hands[pid]
  if (pid === myId.value) return myHand.value
  return opponentHand.value
}
function evalName(pid: string): string {
  const ev = lastResult.value?.evaluations?.[pid]
  return ev?.categoryName || ''
}
function deltaText(pid: string): string {
  const d = lastResult.value?.chipDeltas?.[pid]
  if (d == null) return ''
  return `${d >= 0 ? '+' : ''}${d}`
}
function deltaClass(pid: string): string {
  const d = lastResult.value?.chipDeltas?.[pid] || 0
  return d > 0 ? 'up' : d < 0 ? 'down' : ''
}

function toggleCard(index: number) {
  if (!canSelectCards.value) return
  const pos = selectedIndices.value.indexOf(index)
  if (pos >= 0) {
    selectedIndices.value.splice(pos, 1)
    return
  }
  if (selectedIndices.value.length >= maxSelectable.value) return
  selectedIndices.value.push(index)
}

function cutDeck() {
  sendAction({ type: 'cut' })
}
function doCheck() {
  sendAction({ type: 'bet', move: 'check' })
}
function doBet() {
  sendAction({ type: 'bet', move: 'bet', amount: wager.value })
}
function doCall() {
  sendAction({ type: 'bet', move: 'call' })
}
function doRaise() {
  sendAction({ type: 'bet', move: 'raise', amount: wager.value })
}
function doFold() {
  if (!window.confirm('确定弃牌吗？')) return
  sendAction({ type: 'bet', move: 'fold' })
}
function confirmExchange() {
  if (!canSelectCards.value) return
  sendAction({ type: 'exchange', indices: selectedIndices.value.slice() })
  selectedIndices.value = []
}
function nextRound() {
  sendAction({ type: 'next_round' })
}

watch(() => props.roomId, (value) => {
  if (!value || value === activeRoomId.value) return
  activeRoomId.value = value
  selectedIndices.value = []
  wager.value = 5
  finishedEmitted.value = false
  disconnect()
  connect()
  nextTick(() => joinRoom(value))
})

watch(() => [wagerMin.value, wagerMax.value], () => {
  if (wagerMax.value < wager.value) wager.value = wagerMax.value
  if (wager.value < wagerMin.value) wager.value = wagerMin.value
}, { immediate: true })

watch(() => phase.value, () => {
  selectedIndices.value = []
})

watch(myHand, () => {
  selectedIndices.value = selectedIndices.value.filter(i => i < myHand.value.length)
})

watch(finished, (value) => {
  if (value && !finishedEmitted.value) {
    finishedEmitted.value = true
    if (winner.value) emit('finished', winner.value)
  }
})

onMounted(() => {
  loadAvatarDirectory()
  connect()
  nextTick(() => { if (activeRoomId.value) joinRoom(activeRoomId.value) })
})
</script>

<style scoped>
.poker17 { max-width: 860px; margin: 0 auto; color: var(--e-ink-text); }
.p17-error { background: var(--e-ink-panel); border: 1px solid var(--e-ink-text); color: var(--e-ink-text); padding: 10px 14px; border-radius: 0; margin-bottom: 12px; font-size: 13px; }

/* 等待房 */
.p17-waiting { text-align: center; padding: 40px 20px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.p17-waiting-icon { font-size: 64px; margin-bottom: 8px; }
.p17-waiting h2 { margin: 0 0 8px; font-size: 26px; color: var(--e-ink-text); letter-spacing: 1px; }
.p17-waiting-sub { color: var(--e-ink-muted); font-size: 14px; margin: 0 0 20px; }
.p17-room-code { display: inline-flex; align-items: center; gap: 10px; background: var(--e-ink-paper); border: 1px dashed var(--e-ink-rule); border-radius: 0; padding: 8px 14px; margin-bottom: 22px; color: var(--e-ink-muted); font-size: 12px; }
.p17-room-code code { color: var(--e-ink-text); font-size: 13px; user-select: all; }
.p17-waiting-players { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; margin-bottom: 24px; }
.p17-seat { display: flex; align-items: center; gap: 10px; min-width: 200px; padding: 12px 14px; border: 1px solid var(--e-ink-rule-soft); border-radius: 0; background: var(--e-ink-paper-tint); text-align: left; }
.p17-seat.online { border-color: var(--e-ink-rule); }
.p17-seat.empty { border-style: dashed; opacity: 0.7; }
.p17-empty-avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--e-ink-paper-tint); display: flex; align-items: center; justify-content: center; color: var(--e-ink-muted); font-size: 20px; }
.p17-seat-name { font-size: 14px; color: var(--e-ink-text); }
.p17-me { color: var(--e-ink-text); font-size: 11px; margin-left: 4px; }
.p17-seat-meta { display: flex; gap: 8px; margin-top: 4px; font-size: 11px; color: var(--e-ink-muted); }
.p17-host { color: var(--e-ink-text); }
.p17-online { color: var(--e-ink-text); }
.p17-offline { color: var(--e-ink-muted); }
.p17-waiting-actions { display: flex; gap: 12px; justify-content: center; align-items: center; flex-wrap: wrap; }
.p17-wait-hint { color: var(--e-ink-muted); font-size: 13px; }

/* 通用按钮 */
.p17-btn { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 10px 20px; border-radius: 0; font-size: 14px; cursor: pointer; transition: all 0.18s; }
.p17-btn:hover:not(:disabled) { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.p17-btn.primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); font-weight: 600; }
.p17-btn.primary:hover:not(:disabled) { background: var(--e-ink-panel); }
.p17-btn.danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.p17-btn.danger:hover:not(:disabled) { background: var(--e-ink-panel); border-color: var(--e-ink-text); }
.p17-btn.ghost { border-color: var(--e-ink-rule-soft); color: var(--e-ink-muted); }
.p17-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* 倒计时 */
.p17-countdown { text-align: center; padding: 90px 20px; }
.p17-countdown-label { color: var(--e-ink-muted); font-size: 16px; }
.p17-countdown-value { font-size: 96px; font-weight: 700; color: var(--e-ink-text); line-height: 1.1; }

/* 牌桌 */
.p17-table { position: relative; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 16px; }
.p17-topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 8px 14px; font-size: 13px; color: var(--e-ink-muted); }
.p17-phase { color: var(--e-ink-text); font-weight: 600; }
.p17-pot strong { color: var(--e-ink-text); }
.p17-player { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 0; background: var(--e-ink-paper-tint); border: 1px solid transparent; transition: border-color 0.2s; }
.p17-player.active { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.p17-player-info { min-width: 90px; }
.p17-player-name { font-size: 14px; color: var(--e-ink-text); }
.p17-player-chips { font-size: 12px; color: var(--e-ink-text); margin-top: 2px; }
.p17-player-bet { margin-left: auto; font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); padding: 3px 8px; border-radius: 0; }
.p17-opponent-hand { display: flex; gap: 3px; margin-left: 8px; }
.p17-opponent-hand .p17-card { width: 34px; height: 48px; font-size: 12px; }
.p17-center { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px 8px; }
.p17-pot-big { font-size: 26px; font-weight: 700; color: var(--e-ink-text); }
.p17-status { font-size: 13px; color: var(--e-ink-muted); }
.p17-current-bet { font-size: 12px; color: var(--e-ink-text); }

.p17-hand-wrap { margin-top: 14px; }
.p17-hand { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; min-height: 92px; }
.p17-card { width: 62px; height: 88px; border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid var(--e-ink-rule); user-select: none; transition: transform 0.15s; }
.p17-card.red { color: var(--e-ink-muted); }
.p17-card.black { color: var(--e-ink-text); }
.p17-card.purple { color: var(--e-ink-muted); }
.p17-card.joker { background: var(--e-ink-panel); color: var(--e-ink-text); border-color: var(--e-ink-rule); }
.p17-card .rank { font-size: 20px; font-weight: 700; line-height: 1; }
.p17-card .suit { font-size: 20px; line-height: 1.1; }
.p17-card.hand-card.selectable { cursor: pointer; }
.p17-card.hand-card.selectable:hover { transform: translateY(-5px); }
.p17-card.hand-card.selected { transform: translateY(-8px); }
.p17-card.back { background: var(--e-ink-panel); color: var(--e-ink-text); align-items: center; justify-content: center; font-size: 22px; border-color: var(--e-ink-rule); }
.p17-no-hand { color: var(--e-ink-muted); font-size: 13px; padding: 30px; }
.p17-exchange-hint { text-align: center; color: var(--e-ink-text); font-size: 12px; margin-top: 8px; }

/* 操作区 */
.p17-controls { margin-top: 16px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 16px; }
.p17-ctrl-title { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 8px; }
.p17-turn-tag { font-size: 11px; font-weight: 500; color: var(--e-ink-muted); background: var(--e-ink-paper-tint); border-radius: 0; padding: 2px 9px; }
.p17-turn-tag.mine { color: var(--e-ink-text); background: var(--e-ink-paper-tint); }
.p17-ctrl-desc { margin: 0 0 10px; font-size: 12px; color: var(--e-ink-muted); line-height: 1.7; }
.p17-muted { color: var(--e-ink-muted); font-size: 13px; }
.p17-btn-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.p17-bet-meta { font-size: 12px; color: var(--e-ink-muted); margin-bottom: 8px; }
.p17-wager { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.p17-wager input[type="range"] { flex: 1; accent-color: var(--e-ink-text); }
.p17-wager-value { min-width: 44px; text-align: center; color: var(--e-ink-text); font-weight: 700; background: var(--e-ink-paper-tint); border-radius: 0; padding: 4px 8px; }

/* 结算 */
.p17-result { margin-bottom: 12px; }
.p17-showdown { display: flex; flex-direction: column; gap: 6px; }
.p17-showdown-row { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 0; background: var(--e-ink-paper-tint); border: 1px solid transparent; }
.p17-showdown-row.winner { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.p17-showdown-name { width: 86px; font-size: 13px; color: var(--e-ink-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.p17-showdown-cards { display: flex; gap: 4px; flex-wrap: wrap; }
.p17-mini-card { font-size: 12px; padding: 4px 7px; border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); font-weight: 700; }
.p17-mini-card.red { color: var(--e-ink-muted); }
.p17-mini-card.black { color: var(--e-ink-text); }
.p17-mini-card.purple { color: var(--e-ink-muted); }
.p17-showdown-row.winner .p17-mini-card { }
.p17-showdown-type { margin-left: auto; font-size: 12px; color: var(--e-ink-text); }
.p17-showdown-delta { width: 52px; text-align: right; font-weight: 700; font-size: 13px; }
.p17-vs { text-align: center; color: var(--e-ink-muted); font-size: 11px; letter-spacing: 2px; }
.up { color: var(--e-ink-text); }
.down { color: var(--e-ink-muted); }
.p17-result-summary { text-align: center; margin-top: 8px; font-size: 13px; color: var(--e-ink-text); }
.p17-result-simple { display: flex; gap: 12px; align-items: flex-start; font-size: 13px; color: var(--e-ink-text); line-height: 1.7; }
.p17-result-icon { font-size: 26px; }

/* 比赛结束 */
.p17-match-over { position: absolute; inset: 0; border-radius: 0; background: var(--e-ink-paper); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; z-index: 10; }
.p17-final-title { font-size: 26px; font-weight: 700; color: var(--e-ink-text); margin-bottom: 18px; }
.p17-final-players { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; margin-bottom: 16px; }
.p17-final-player { min-width: 190px; padding: 16px; border-radius: 0; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); text-align: center; }
.p17-final-player.winner { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.p17-final-name { margin-top: 8px; font-size: 14px; color: var(--e-ink-text); }
.p17-final-chips { margin-top: 6px; font-size: 13px; color: var(--e-ink-muted); }
.p17-final-chips strong { color: var(--e-ink-text); }
.p17-final-net { margin-top: 4px; font-size: 15px; font-weight: 700; }
.p17-final-badge { margin-top: 8px; display: inline-block; font-size: 11px; color: var(--e-ink-text); background: var(--e-ink-paper); border-radius: 0; padding: 2px 10px; }
.p17-final-winner { font-size: 16px; color: var(--e-ink-text); margin-bottom: 6px; }
.p17-final-reason { font-size: 12px; color: var(--e-ink-text); margin-bottom: 6px; }
.p17-final-total { font-size: 12px; color: var(--e-ink-muted); margin-bottom: 18px; }

@media (max-width: 640px) {
  .p17-table { padding: 10px; }
  .p17-card { width: 48px; height: 70px; }
  .p17-card .rank, .p17-card .suit { font-size: 16px; }
  .p17-opponent-hand .p17-card { width: 26px; height: 38px; font-size: 10px; }
  .p17-showdown-name { width: 62px; }
  .p17-showdown-type { margin-left: 0; }
  .p17-showdown-row { flex-wrap: wrap; }
  .p17-topbar { font-size: 12px; }
}
</style>
