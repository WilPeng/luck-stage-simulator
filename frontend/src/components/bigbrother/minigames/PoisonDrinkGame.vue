<template>
  <div class="minigame poison-drink">
    <div v-if="finished" class="game-finished">
      <div class="game-icon"><BBIcon name="game" /></div>
      <h2>毒酒游戏结束！</h2>
      <div class="winner-info">
        <span class="winner-name">{{ winner?.playerName || winnerNameFallback || '无胜者' }}</span>
        <span v-if="winner || winnerNameFallback" class="winner-label">获得本轮胜利！</span>
      </div>
      <div class="final-board">
        <div
          v-for="(p, i) in finalRanking"
          :key="p.playerId"
          class="final-row"
          :class="{ me: p.playerId === myId, top: i === 0 && p.alive }"
        >
          <span class="rank-no">{{ i + 1 }}</span>
          <span class="rank-name">{{ p.playerName }}</span>
          <span class="rank-hp">{{ '❤️'.repeat(Math.max(0, p.hp)) || '💀' }}</span>
          <span class="rank-status">{{ p.alive ? '存活' : '淘汰' }}</span>
        </div>
      </div>
    </div>

    <div v-else-if="!started" class="game-waiting">
      <div class="game-icon"><BBIcon name="game" /></div>
      <h2>毒酒</h2>
      <p>每位玩家初始 <strong>3 点生命</strong>。比赛开始前先按<strong>随机顺序自由选座</strong>，选定后座位固定；随后随机产生庄家。</p>
      <p>每轮根据存活人数生成同样数量的酒杯，其中随机 <strong>1 ~ N-1 杯有毒</strong>；毒酒具体位置仅庄家知道，但所有玩家都能看到本轮毒酒数量。</p>
      <p>庄家把酒杯分配给所有存活玩家；非庄家玩家从庄家下一位开始，按顺时针依次选择「不动 / 顺时针 1 格 / 顺时针 2 格」，选择结果即时公开并转动转盘。</p>
      <p>喝到毒酒生命 -1，生命归零淘汰；最后存活者获胜。</p>
      <div v-if="countdown > 0" class="countdown-big"><CountdownDisplay :value="countdown" /></div>
      <p v-else class="waiting-text">等待管理员开始比赛...</p>
    </div>

    <div v-else class="game-playing">
      <div class="game-header">
        <span v-if="phase !== 'seat'">第 {{ state.round }} 轮</span>
        <span v-else>比赛准备</span>
        <span v-if="phase !== 'seat'" class="dealer-tag">庄家：{{ dealerName }}</span>
        <span v-if="phase !== 'seat'" class="poison-tag" title="本轮毒酒数量（位置未知）">☠️ 毒酒 {{ state.poisonCount || 0 }} 杯</span>
        <span class="phase-tag" :class="phase">{{ phaseLabel }}</span>
        <span class="timer" :class="{ urgent: secondsLeft <= 5 }"><BBIcon name="clock" /> {{ secondsLeft }}s</span>
      </div>

      <!-- 选座转盘：直接在转盘外圈点击座位 -->
      <div v-if="phase === 'seat'" class="turntable-wrap">
        <div class="turntable seat-turntable">
          <div class="wheel-disc seat-disc"></div>
          <div class="wheel-hub">
            <div class="hub-label">自由选座</div>
            <div class="hub-value">{{ seatChosenCount }}/{{ (state.seats || []).length }}</div>
          </div>
          <button
            v-for="s in state.seats || []"
            :key="s.seat"
            class="seat-pick"
            :class="{ taken: !!s.playerId, mine: s.isMe, selectable: state.my?.canPickSeat && !s.playerId }"
            :style="seatPickStyle(s.seat)"
            :disabled="!state.my?.canPickSeat || !!s.playerId"
            @click="pickSeat(s.seat)"
          >
            <span class="seat-pick-no">座位 {{ s.seat + 1 }}</span>
            <span v-if="s.playerName" class="seat-pick-name">{{ s.playerName }}</span>
            <span v-else class="seat-pick-empty">{{ state.my?.canPickSeat ? '点击选择' : '空位' }}</span>
          </button>
        </div>
        <div class="turn-banner" :class="{ mine: state.my?.canPickSeat }">
          <template v-if="state.my?.canPickSeat"><BBIcon name="target" /> 轮到你选座，请点击转盘上的空座位</template>
          <template v-else-if="state.currentSeatChooserId">等待 {{ nameOf(state.currentSeatChooserId) }} 选座…</template>
          <template v-else>正在进入下一阶段…</template>
        </div>
      </div>

      <!-- 转盘 -->
      <div v-if="phase !== 'seat'" class="turntable-wrap">
        <div class="turntable">
          <div class="wheel-disc" :style="{ transform: `rotate(${wheelRotationDeg}deg)` }">
            <div
              v-for="(cup, i) in wheelCups"
              :key="i"
              class="wheel-arm"
              :style="{ transform: `rotate(${i * wheelStepDeg}deg)` }"
            >
              <div class="wheel-cup" :class="{ poison: poisonVisible && cup && cup.poison, empty: !cup }">
                <span v-if="cup">{{ cup.emoji }}</span>
                <span v-else>·</span>
              </div>
            </div>
          </div>
          <div class="wheel-hub">
            <div class="hub-label">转盘</div>
            <div class="hub-value">{{ state.currentRotation || 0 }} 格</div>
          </div>
          <div
            v-for="(p, i) in wheelSeats"
            :key="p.playerId"
            class="seat-marker"
            :class="{
              me: p.playerId === myId,
              dead: !p.alive,
              dealer: p.isDealer,
              turn: p.playerId === state.currentActorId
            }"
            :style="seatMarkerStyle(i)"
          >
            <div class="seat-name">{{ p.playerName }}<span v-if="p.isDealer" class="seat-crown"><BBIcon name="crown" /></span></div>
            <div class="seat-hp">{{ '❤️'.repeat(Math.max(0, p.hp)) || '💀' }}</div>
            <div v-if="cupAtSeat(i)" class="seat-cup" :class="{ poison: poisonVisible && cupAtSeat(i)?.poison }">
              <span>{{ cupAtSeat(i)?.emoji }}</span>
              <span class="seat-cup-name">{{ cupAtSeat(i)?.name }}</span>
              <span v-if="poisonVisible && cupAtSeat(i)?.poison" class="seat-poison">☠️</span>
            </div>
            <div v-if="!p.alive" class="seat-out">已淘汰</div>
          </div>
        </div>
        <div v-if="state.phase === 'rotate'" class="turn-banner" :class="{ mine: state.my?.isMyTurn }">
          <template v-if="state.my?.isMyTurn"><BBIcon name="target" /> 轮到你选择转盘操作</template>
          <template v-else-if="state.currentActorId">等待 {{ nameOf(state.currentActorId) }} 选择…</template>
          <template v-else>正在结算…</template>
        </div>
      </div>

      <div v-if="phase !== 'seat'" class="players-section">
        <button class="players-toggle" @click="showPlayers = !showPlayers">
          <span>玩家状态 · {{ alivePlayers.length }}/{{ (state.players || []).length }} 存活</span>
          <span class="toggle-arrow" :class="{ open: showPlayers }">▾</span>
        </button>
        <div v-show="showPlayers" class="players-board">
          <div
            v-for="p in state.players || []"
            :key="p.playerId"
            class="p-card"
            :class="{ me: p.playerId === myId, dead: !p.alive, dealer: p.isDealer, acting: p.playerId === state.currentActorId }"
          >
            <div class="p-top">
              <span class="p-name">{{ p.playerName }}</span>
              <span v-if="p.isDealer" class="crown" title="庄家"><BBIcon name="crown" /></span>
            </div>
            <div class="p-hp">{{ '❤️'.repeat(Math.max(0, p.hp)) || '💀' }}</div>
            <div v-if="p.cup" class="p-cup">
              <span class="cup-emoji">{{ p.cup.emoji }}</span>
              <span class="cup-name">{{ p.cup.name }}</span>
            </div>
            <div v-if="state.phase === 'rotate' && p.alive && !p.isDealer" class="p-rot" :class="{ acting: p.playerId === state.currentActorId }">
              {{ p.rotation != null ? `旋转 ${p.rotation} 格` : (p.playerId === state.currentActorId ? '轮到选择…' : '等待中') }}
            </div>
            <div v-if="!p.alive" class="p-dead">已淘汰</div>
          </div>
        </div>
      </div>

      <!-- 自由选座阶段 -->
      <div v-if="state.phase === 'seat'" class="phase-area seat-phase">
        <div class="section-title">自由选座 · 按随机顺序依次选择</div>
        <div class="seat-order">
          <span class="seat-order-label">选座顺序：</span>
          <span
            v-for="(n, i) in state.seatPickOrderNames || []"
            :key="i"
            class="seat-order-item"
            :class="{ current: i === state.seatPickIndex, done: i < state.seatPickIndex }"
          >{{ n }}</span>
        </div>
        <div class="turn-rule">超时未选择将自动随机安排一个空座位，然后轮到下一位</div>
      </div>

      <!-- 分配阶段 -->
      <div v-if="state.phase === 'assign'" class="phase-area">
        <template v-if="state.my?.canAssign">
          <div class="section-title">你是庄家：分配酒杯（ 为毒酒，仅你可见）</div>
          <div class="cup-pool">
            <div v-for="c in state.dealerCups || []" :key="c.id" class="cup-chip" :class="{ poison: c.poison }">
              <span class="cup-emoji">{{ c.emoji }}</span>
              <span class="cup-name">{{ c.name }}</span>
              <span v-if="c.poison" class="poison-mark">☠️</span>
            </div>
          </div>
          <div class="assign-list">
            <div v-for="p in alivePlayers" :key="p.playerId" class="assign-row">
              <span class="assign-name">{{ p.playerName }}</span>
              <select v-model="assignDraft[p.playerId]" class="bb-select">
                <option value="">选择酒杯</option>
                <option
                  v-for="c in state.dealerCups || []"
                  :key="c.id"
                  :value="c.id"
                  :disabled="cupUsedByOther(p.playerId, c.id)"
                >{{ c.emoji }} {{ c.name }}{{ c.poison ? ' ☠️' : '' }}</option>
              </select>
            </div>
          </div>
          <div class="assign-actions">
            <button class="bb-btn" @click="randomAssign">随机分配</button>
            <button class="bb-btn bb-btn-primary" :disabled="!allAssigned" @click="confirmAssign">确认分配</button>
          </div>
          <div class="turn-rule">超时未确认将由系统随机分配酒杯</div>
        </template>
        <template v-else>
          <div class="waiting-msg">庄家正在分配酒杯，请稍候…（庄家超时将随机分配）</div>
          <div class="poison-count-hint">本轮毒酒数量：<strong>{{ state.poisonCount || 0 }}</strong> 杯（具体位置仅庄家可见）</div>
          <div class="cup-pool">
            <div v-for="c in state.cups || []" :key="c.id" class="cup-chip">
              <span class="cup-emoji">{{ c.emoji }}</span>
              <span class="cup-name">{{ c.name }}</span>
            </div>
          </div>
        </template>
      </div>

      <!-- 转盘阶段：按顺时针依次选择，结果即时公开 -->
      <div v-else-if="state.phase === 'rotate'" class="phase-area">
        <template v-if="state.my?.canRotate">
          <div class="section-title">轮到你选择（选择后立即公开并转动转盘）</div>
          <div v-if="state.my.myCup" class="my-cup">
            你的酒杯：<span class="cup-emoji">{{ state.my.myCup.emoji }}</span>
            <strong>{{ state.my.myCup.name }}</strong>
          </div>
          <div class="rotate-buttons">
            <button class="rotate-btn" @click="chooseRotation(0)">不动<small>0 格</small></button>
            <button class="rotate-btn" @click="chooseRotation(1)">顺时针<small>1 格</small></button>
            <button class="rotate-btn" @click="chooseRotation(2)">顺时针<small>2 格</small></button>
          </div>
        </template>
        <template v-else-if="state.my?.isDealer">
          <div class="waiting-msg">你是庄家，本轮不参与转盘操作；当前轮到 {{ nameOf(state.currentActorId) }} 选择…</div>
        </template>
        <template v-else-if="state.my && !state.my.alive">
          <div class="waiting-msg">你已被淘汰，观战中…</div>
        </template>
        <template v-else-if="state.my?.rotationChosen">
          <div class="waiting-msg">你已选择旋转 {{ state.my.myRotation }} 格，等待下一位…</div>
        </template>
        <template v-else>
          <div class="waiting-msg">当前轮到 {{ nameOf(state.currentActorId) }} 选择…</div>
        </template>
        <div class="submit-count">{{ chosenCount }} / {{ rotatorCount }} 人已选择</div>
        <div class="turn-rule">超时未选择将自动「不动」，并把选择权交给下一位</div>
        <div v-if="rotationHistory.length" class="rotation-history">
          <div class="history-title">已公开的选择</div>
          <div class="history-list">
            <span v-for="(h, i) in rotationHistory" :key="i" class="history-item" :class="{ auto: h.auto }">
              <b>{{ i + 1 }}. {{ h.playerName }}</b> +{{ h.rotation }} 格 → 转盘 {{ h.cumulativeRotation }} 格
              <em v-if="h.auto">（超时自动不动）</em>
            </span>
          </div>
        </div>
      </div>

      <!-- 结算阶段 -->
      <div v-else-if="state.phase === 'reveal' && state.lastResult" class="phase-area">
        <div class="section-title">第 {{ state.lastResult.round }} 轮结算 · 转盘累计 {{ state.lastResult.totalRotation }} 格</div>
        <div class="reveal-list">
          <div
            v-for="r in state.lastResult.rows"
            :key="r.playerId"
            class="reveal-row"
            :class="{ me: r.playerId === myId, poison: r.poison, out: r.eliminated }"
          >
            <span class="rr-name">{{ r.playerName }}</span>
            <span class="rr-cup">{{ r.emoji }} {{ r.drinkName }}</span>
            <span class="rr-tag" :class="r.poison ? 'bad' : 'good'">{{ r.poison ? '☠️ 毒酒' : '✅ 安全' }}</span>
            <span class="rr-hp">{{ r.hpBefore }} → {{ r.hpAfter }}</span>
            <span v-if="r.rotation != null" class="rr-rot">旋转 {{ r.rotation }} 格</span>
            <span v-if="r.eliminated" class="rr-out">出局</span>
          </div>
        </div>
        <div class="next-hint">下一轮 {{ secondsLeft }} 秒后开始…</div>
      </div>

      <div v-if="errorMsg" class="error-msg">{{ errorMsg }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { useMinigameSocket } from '../../../composables/useMinigameSocket'
import { useBbAuthStore } from '../../../stores/bbAuthStore'

const props = defineProps<{ roomId: string; participants: { playerId: string; playerName: string }[]; gameTitle?: string }>()
const emit = defineEmits<{ (e: 'finished', winner: { playerId: string; playerName: string }): void }>()

const authStore = useBbAuthStore()
const myId = computed(() => authStore.currentUser?.id || '')

const roomIdRef = ref(props.roomId)
const { gameState, countdown, winner, finished, connect, sendAction, disconnect } = useMinigameSocket(roomIdRef)

const state = computed<any>(() => gameState.value || {})
const started = computed(() => !!state.value.started)
const showPlayers = ref(false)
const phase = computed(() => state.value.phase || 'assign')
const secondsLeft = computed(() => state.value.secondsLeft || 0)
const dealerName = computed(() => state.value.dealerName || '—')

const phaseLabel = computed(() => ({
  seat: '自由选座',
  assign: '庄家分配酒杯',
  rotate: '转盘操作',
  reveal: '结算中',
  finished: '已结束'
} as Record<string, string>)[phase.value] || phase.value)

const alivePlayers = computed<any[]>(() => (state.value.players || []).filter((p: any) => p.alive))
const chosenCount = computed(() => {
  const list = (state.value.players || []).filter((p: any) => p.alive && !p.isDealer && p.rotation != null)
  return list.length
})
const rotatorCount = computed(() => (state.value.players || []).filter((p: any) => p.alive && !p.isDealer).length)

const winnerNameFallback = computed(() => {
  const wid = state.value.winnerId
  if (!wid) return ''
  const p = (state.value.players || []).find((x: any) => x.playerId === wid)
  return p ? p.playerName : ''
})

const finalRanking = computed(() => {
  return [...(state.value.players || [])]
    .sort((a: any, b: any) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1
      return (b.hp || 0) - (a.hp || 0)
    })
})

// ===== 分配草稿 =====
const assignDraft = reactive<Record<string, string>>({})
const errorMsg = ref('')
let errorTimer: ReturnType<typeof setTimeout> | null = null

function showError(text: string) {
  errorMsg.value = text
  if (errorTimer) clearTimeout(errorTimer)
  errorTimer = setTimeout(() => { errorMsg.value = '' }, 3000)
}

watch(() => state.value.round, () => {
  for (const k of Object.keys(assignDraft)) delete assignDraft[k]
}, { immediate: true })

watch(alivePlayers, (list) => {
  if (!state.value.my?.canAssign) return
  for (const p of list) {
    if (!(p.playerId in assignDraft)) assignDraft[p.playerId] = ''
  }
  for (const k of Object.keys(assignDraft)) {
    if (!list.some((p: any) => p.playerId === k)) delete assignDraft[k]
  }
}, { immediate: true })

function cupUsedByOther(playerId: string, cupId: string): boolean {
  return Object.entries(assignDraft).some(([pid, cid]) => pid !== playerId && cid === cupId)
}

const allAssigned = computed(() => {
  const cups = state.value.dealerCups || []
  const ids = alivePlayers.value.map((p: any) => assignDraft[p.playerId]).filter(Boolean)
  if (alivePlayers.value.length !== cups.length) return false
  return ids.length === cups.length && new Set(ids).size === cups.length
})

// ===== 转盘展示 =====
const revealActive = computed(() => phase.value === 'reveal' || !!state.value.finished)
const poisonVisible = computed(() => !!state.value.my?.isDealer || revealActive.value)
// 结算阶段保留本轮 0 血玩家在转盘上，下一轮开始时再离开
const wheelSeats = computed<any[]>(() => {
  const rows = state.value.lastResult?.rows
  if (revealActive.value && Array.isArray(rows) && rows.length) {
    const ids = new Set(rows.map((r: any) => r.playerId))
    const list = (state.value.players || []).filter((p: any) => ids.has(p.playerId))
    if (list.length) return list
  }
  return alivePlayers.value
})
const wheelStepDeg = computed(() => wheelSeats.value.length ? 360 / wheelSeats.value.length : 0)
// 视觉旋转使用未取模的累计格数，避免转满一圈时 CSS 反向回转
const wheelRotationDeg = computed(() => {
  if (phase.value === 'assign') return 0
  const raw = (state.value.rotationHistory || []).reduce((sum: number, h: any) => sum + (Number(h.rotation) || 0), 0)
  return raw * wheelStepDeg.value
})
const cupMap = computed(() => new Map((state.value.cups || []).map((c: any) => [c.id, c])))

const wheelCups = computed(() => {
  const seats = wheelSeats.value
  if (phase.value === 'assign') {
    const hasDraft = seats.some((p: any) => !!assignDraft[p.playerId])
    if (hasDraft) {
      return seats.map((p: any) => {
        const draft = assignDraft[p.playerId]
        return draft ? (cupMap.value.get(draft) || null) : null
      })
    }
    return seats.map((_: any, i: number) => (state.value.cups || [])[i] || null)
  }
  return seats.map((p: any) => {
    const cid = state.value.assignments?.[p.playerId]
    return cid ? (cupMap.value.get(cid) || null) : null
  })
})

// 当前累计旋转后，第 i 个座位上的酒杯
function cupAtSeat(i: number) {
  const seats = wheelSeats.value
  const n = seats.length
  if (!n) return null
  const rotation = phase.value === 'assign' ? 0 : (state.value.currentRotation || 0)
  const sourceIndex = ((i - rotation) % n + n) % n
  const pid = seats[sourceIndex]?.playerId
  const cid = pid ? state.value.assignments?.[pid] : null
  return cid ? (cupMap.value.get(cid) || null) : null
}

function ringMarkerStyle(index: number, total: number) {
  const angle = (index / Math.max(1, total)) * Math.PI * 2 - Math.PI / 2
  const radius = 41
  return {
    left: `${50 + radius * Math.cos(angle)}%`,
    top: `${50 + radius * Math.sin(angle)}%`
  }
}

function seatMarkerStyle(i: number) {
  return ringMarkerStyle(i, wheelSeats.value.length)
}

function seatPickStyle(i: number) {
  return ringMarkerStyle(i, (state.value.seats || []).length)
}

const seatChosenCount = computed(() => (state.value.seats || []).filter((s: any) => s.playerId).length)

const rotationHistory = computed<any[]>(() => state.value.rotationHistory || [])

function nameOf(pid: string | null | undefined) {
  if (!pid) return '—'
  const p = (state.value.players || []).find((x: any) => x.playerId === pid)
  return p ? p.playerName : pid
}

function randomAssign() {
  const cups = [...(state.value.dealerCups || [])]
  for (let i = cups.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cups[i], cups[j]] = [cups[j], cups[i]]
  }
  alivePlayers.value.forEach((p: any, i: number) => {
    assignDraft[p.playerId] = cups[i] ? cups[i].id : ''
  })
}

function confirmAssign() {
  if (!allAssigned.value) return
  const assignments: Record<string, string> = {}
  for (const p of alivePlayers.value) assignments[p.playerId] = assignDraft[p.playerId]
  sendAction({ type: 'assign', assignments })
}

function chooseRotation(rotation: number) {
  sendAction({ type: 'rotate', rotation })
}

function pickSeat(seat: number) {
  if (!state.value.my?.canPickSeat) return
  sendAction({ type: 'pick_seat', seat })
}

watch(() => state.value.actionResult, (r: any) => {
  if (!r) return
  if (r.error) showError(r.error)
})

watch(finished, (val) => {
  if (val && winner.value) emit('finished', winner.value)
})

onMounted(() => { connect() })
onUnmounted(() => {
  if (errorTimer) clearTimeout(errorTimer)
  disconnect()
})
</script>

<style scoped>
.poison-drink { max-width: 760px; margin: 0 auto; padding: 20px; }
.game-waiting, .game-finished { text-align: center; padding: 40px 20px; }
.game-icon { font-size: 64px; margin-bottom: 16px; }
h2 { color: var(--e-ink-text); margin: 0 0 8px; }
p { color: var(--e-ink-muted); font-size: 14px; line-height: 1.7; margin: 4px 0; }
p strong { color: var(--e-ink-text); }
.countdown-big { font-size: 72px; font-weight: 700; color: var(--e-ink-text); margin: 20px 0; }
.waiting-text { color: var(--e-ink-muted); margin-top: 12px; }
.game-header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; color: var(--e-ink-muted); font-size: 14px; margin-bottom: 14px; }
.dealer-tag { color: var(--e-ink-text); }
.poison-tag { color: var(--e-ink-muted); }
.phase-tag { padding: 2px 10px; border-radius: 0; font-size: 12px; background: var(--e-ink-panel); color: var(--e-ink-text); }
.phase-tag.seat { background: var(--e-ink-panel); color: var(--e-ink-text); }
.phase-tag.rotate { background: var(--e-ink-panel); color: var(--e-ink-text); }
.phase-tag.reveal { background: var(--e-ink-panel); color: var(--e-ink-text); }
.timer { margin-left: auto; font-weight: 700; }
.timer.urgent { color: var(--e-ink-text); }
.turntable-wrap { margin: 0 auto 18px; max-width: 560px; }
.turntable { position: relative; width: 100%; max-width: 520px; aspect-ratio: 1; margin: 0 auto; }
.wheel-disc {
  position: absolute; inset: 16%; border-radius: 0;
  border: 3px solid var(--e-ink-rule);
  background: var(--bb-panel);
  transition: transform 0.65s cubic-bezier(0.22, 0.85, 0.25, 1);
  z-index: 1;
}
.wheel-arm { position: absolute; inset: 0; }
.wheel-cup {
  position: absolute; left: 50%; top: 3%; transform: translateX(-50%);
  width: 42px; height: 42px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule);
}
.wheel-cup.poison { border-color: var(--e-ink-rule); background: var(--e-ink-paper); }
.wheel-cup.empty { opacity: 0.22; }
.wheel-hub {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: 26%; aspect-ratio: 1; border-radius: 0;
  background: var(--e-ink-paper);
  border: 2px solid var(--e-ink-rule);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  z-index: 2;
}
.hub-label { font-size: 11px; color: var(--e-ink-muted); }
.hub-value { font-size: 18px; font-weight: 700; color: var(--e-ink-text); }
.seat-marker {
  position: absolute; transform: translate(-50%, -50%);
  width: 92px; padding: 4px 6px; border-radius: 0;
  background: var(--e-ink-text); border: 1px solid var(--e-ink-rule-soft);
  text-align: center; z-index: 3;
  transition: border-color 0.2s;
}
.seat-marker.me { border-color: var(--e-ink-rule); }
.seat-marker.dealer { border-color: var(--e-ink-rule); }
.seat-marker.turn { border-color: var(--e-ink-rule); }
.seat-marker.dead { opacity: 0.85; border-color: var(--e-ink-rule); background: var(--e-ink-text); }
.seat-name { font-size: 11px; color: var(--e-ink-text); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.seat-out { margin-top: 2px; font-size: 10px; color: var(--e-ink-muted); font-weight: 700; }
.seat-crown { margin-left: 2px; }
.seat-hp { font-size: 10px; letter-spacing: -1px; }
.seat-cup { display: flex; align-items: center; justify-content: center; gap: 3px; margin-top: 2px; font-size: 11px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-radius: 5px; padding: 1px 3px; }
.seat-cup-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 58px; }
.seat-cup.poison { color: var(--e-ink-muted); background: var(--e-ink-panel); }
.seat-poison { font-size: 10px; }
.turn-banner { margin: 10px auto 0; text-align: center; font-size: 13px; color: var(--e-ink-muted); background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 7px 10px; }
.turn-banner.mine { color: var(--e-ink-muted); border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); font-weight: 700; }
.players-section { margin-bottom: 14px; }
.players-toggle {
  width: 100%; display: flex; align-items: center; justify-content: space-between;
  padding: 9px 14px; border-radius: 0; cursor: pointer;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-muted); font-size: 13px;
}
.players-toggle:hover { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.toggle-arrow { transition: transform 0.2s; color: var(--e-ink-muted); }
.toggle-arrow.open { transform: rotate(180deg); }
.players-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin-top: 10px; margin-bottom: 4px; }
.p-card { position: relative; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 10px 12px; color: var(--e-ink-text); }
.p-card.me { border-color: var(--e-ink-rule); }
.p-card.dead { opacity: 0.45; }
.p-card.dealer { border-color: var(--e-ink-rule); }
.p-card.acting { border-color: var(--e-ink-rule); }
.p-top { display: flex; align-items: center; gap: 6px; }
.p-name { flex: 1; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.crown { font-size: 14px; }
.p-hp { margin: 6px 0; font-size: 13px; letter-spacing: 1px; }
.p-cup { display: flex; align-items: center; gap: 6px; background: var(--e-ink-paper-tint); border-radius: 6px; padding: 4px 8px; }
.cup-emoji { font-size: 18px; }
.cup-name { font-size: 12px; color: var(--e-ink-text); }
.p-rot { margin-top: 6px; font-size: 12px; color: var(--e-ink-text); }
.p-rot.acting { color: var(--e-ink-muted); font-weight: 700; }
.p-dead { margin-top: 6px; font-size: 12px; color: var(--e-ink-muted); }
.rotation-history { margin-top: 12px; border-top: 1px dashed var(--e-ink-rule-soft); padding-top: 10px; }
.history-title { font-size: 12px; color: var(--e-ink-muted); margin-bottom: 6px; }
.history-list { display: flex; flex-wrap: wrap; gap: 6px; }
.history-item { font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 3px 9px; }
.history-item b { color: var(--e-ink-text); font-weight: 600; }
.history-item.auto { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.history-item em { font-style: normal; font-size: 11px; opacity: 0.8; margin-left: 4px; }
.turn-rule { text-align: center; font-size: 11px; color: var(--e-ink-muted); margin: -2px 0 8px; }
.phase-area { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 16px; }
.section-title { font-size: 14px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 12px; }
.seat-turntable .wheel-disc { opacity: 0.75; }
.seat-pick {
  position: absolute; transform: translate(-50%, -50%);
  width: 88px; min-height: 58px; padding: 6px 6px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  border-radius: 0; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft);
  color: var(--e-ink-muted); z-index: 3; cursor: not-allowed;
  transition: border-color 0.2s, background 0.2s;
}
.seat-pick.selectable { cursor: pointer; border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); color: var(--e-ink-text); }
.seat-pick.selectable:hover { border-color: var(--e-ink-rule); }
.seat-pick.taken { background: var(--e-ink-paper-tint); color: var(--e-ink-text); }
.seat-pick.mine { border-color: var(--e-ink-rule); }
.seat-pick-no { font-size: 10px; color: var(--e-ink-muted); }
.seat-pick-name { font-size: 13px; font-weight: 700; color: var(--e-ink-text); max-width: 76px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.seat-pick.mine .seat-pick-name { color: var(--e-ink-text); }
.seat-pick-empty { font-size: 11px; color: var(--e-ink-muted); }
.seat-order { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 8px; }
.seat-order-label { font-size: 12px; color: var(--e-ink-muted); }
.seat-order-item { font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 2px 9px; }
.seat-order-item.done { opacity: 0.5; text-decoration: line-through; }
.seat-order-item.current { color: var(--e-ink-muted); border-color: var(--e-ink-text); background: var(--e-ink-panel); font-weight: 700; }
.cup-pool { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.cup-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 8px; font-size: 12px; color: var(--e-ink-text); }
.cup-chip.poison { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.poison-mark { color: var(--e-ink-muted); }
.assign-list { display: flex; flex-direction: column; gap: 8px; }
.assign-row { display: flex; align-items: center; gap: 10px; }
.assign-name { width: 120px; font-size: 14px; color: var(--e-ink-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bb-select { flex: 1; padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 13px; outline: none; }
.assign-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 18px; border-radius: 0; cursor: pointer; font-size: 14px; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.my-cup { font-size: 15px; color: var(--e-ink-text); margin-bottom: 14px; }
.rotate-buttons { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.rotate-btn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 18px 10px; border: 2px solid var(--e-ink-rule-soft); border-radius: 0; background: var(--e-ink-paper); color: var(--e-ink-text); font-size: 16px; font-weight: 700; cursor: pointer; }
.rotate-btn:hover { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.rotate-btn small { font-size: 12px; font-weight: 400; color: var(--e-ink-muted); }
.submit-count, .waiting-msg { text-align: center; color: var(--e-ink-muted); font-size: 14px; padding: 10px 0; }
.poison-count-hint { text-align: center; color: var(--e-ink-muted); font-size: 13px; padding: 2px 0 8px; }
.reveal-list { display: flex; flex-direction: column; gap: 8px; }
.reveal-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 12px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; font-size: 13px; color: var(--e-ink-text); }
.reveal-row.me { border-color: var(--e-ink-rule); }
.reveal-row.poison { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.reveal-row.out { opacity: 0.65; }
.rr-name { font-weight: 600; min-width: 70px; }
.rr-cup { color: var(--e-ink-text); }
.rr-tag { padding: 1px 8px; border-radius: 0; font-size: 12px; }
.rr-tag.bad { color: var(--e-ink-muted); background: var(--e-ink-panel); }
.rr-tag.good { color: var(--e-ink-text); background: var(--e-ink-panel); }
.rr-hp { color: var(--e-ink-text); }
.rr-rot { color: var(--e-ink-text); font-size: 12px; }
.rr-out { color: var(--e-ink-muted); margin-left: auto; }
.next-hint { text-align: center; color: var(--e-ink-muted); font-size: 12px; margin-top: 12px; }
.error-msg { margin-top: 12px; text-align: center; color: var(--e-ink-text); background: var(--e-ink-panel); border: 1px solid var(--e-ink-text); border-radius: 0; padding: 8px; font-size: 13px; }
.winner-name { font-size: 26px; font-weight: 700; color: var(--e-ink-text); }
.winner-label { display: block; font-size: 14px; color: var(--e-ink-text); margin-top: 4px; }
.final-board { max-width: 420px; margin: 24px auto 0; display: flex; flex-direction: column; gap: 6px; }
.final-row { display: flex; align-items: center; gap: 12px; padding: 8px 14px; border-radius: 0; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text); font-size: 14px; }
.final-row.me { border-color: var(--e-ink-rule); }
.final-row.top { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); color: var(--e-ink-text); }
.rank-no { width: 20px; color: var(--e-ink-muted); }
.final-row.top .rank-no { color: var(--e-ink-text); }
.rank-name { flex: 1; text-align: left; }
.rank-hp { font-size: 12px; letter-spacing: 1px; }
.rank-status { font-size: 12px; color: var(--e-ink-muted); width: 36px; text-align: right; }
@media (max-width: 560px) {
  .seat-marker { width: 74px; padding: 3px 4px; }
  .seat-pick { width: 72px; min-height: 52px; padding: 4px; }
  .seat-pick-name { font-size: 11px; max-width: 62px; }
  .seat-pick-no { font-size: 9px; }
  .seat-name { font-size: 10px; }
  .seat-cup-name { max-width: 42px; }
  .wheel-cup { width: 34px; height: 34px; font-size: 18px; }
  .hub-value { font-size: 14px; }
  .hub-label { font-size: 9px; }
}
@media (max-width: 480px) {
  .poison-drink { padding: 12px; }
  .rotate-buttons { grid-template-columns: 1fr; }
  .assign-row { flex-direction: column; align-items: stretch; }
  .assign-name { width: auto; }
}
</style>
