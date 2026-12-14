<template>
  <div class="minigame german-heart">
    <div v-if="finished" class="game-finished">
      <div class="game-icon"><BBIcon name="trophy" /></div>
      <h2>比赛结束！</h2>
      <div class="winner-info">
        <span class="winner-name">{{ winner?.playerName || '无胜者' }}</span>
        <span v-if="winner" class="winner-label">获胜！</span>
      </div>
    </div>

    <div v-else-if="!started" class="game-waiting">
      <div class="game-icon"><BBIcon name="game" /><BBIcon name="bell" /></div>
      <h2>德国心脏病</h2>
      <p>观察桌面上的水果牌：当<strong>恰好出现 5 个相同水果</strong>时，最快抢铃者 +1 分。</p>
      <p>没有 5 个相同水果时抢铃视为错误，每次 -3 分，并且<strong>下一轮不得抢铃</strong>（每人每轮仅可抢一次）。</p>
      <p>先得到 <strong>{{ targetPoints }}</strong> 分获胜；或只剩一人得分为正数时获胜。</p>
      <div v-if="countdown > 0" class="countdown-big"><CountdownDisplay :value="countdown" /></div>
      <p v-else class="waiting-text">等待管理员开始比赛...</p>
    </div>

    <div v-else class="game-playing">
      <div class="game-header">
        <span class="round-info">第 {{ round }} 轮 · {{ phase === 'live' ? '抢铃中' : '结算中' }}</span>
        <span class="my-score" :class="{ neg: myScore < 0 }">我的得分：{{ myScore }}</span>
      </div>

      <div class="scoreboard">
        <span
          v-for="p in participants"
          :key="p.playerId"
          class="score-chip"
          :class="{ me: p.playerId === myId, neg: scoreOf(p.playerId) < 0, ban: isSuspended(p.playerId) }"
        >
          {{ p.playerName }}<b>{{ scoreOf(p.playerId) }}</b>
          <em v-if="isSuspended(p.playerId)" class="ban-tag">禁抢</em>
        </span>
      </div>

      <div class="table-area">
        <div class="table-label">桌面水果牌</div>
        <div class="card-grid">
          <div
            v-for="(fruit, i) in cards"
            :key="`${round}-${i}`"
            class="fruit-card"
            :style="{ animationDelay: `${Math.min(i * 25, 400)}ms` }"
          >
            {{ fruit }}
          </div>
        </div>
      </div>

      <div v-if="phase === 'live'" class="action-area">
        <div class="timer-bar">
          <div class="timer-fill" :class="{ low: secondsLeft <= 2 }" :style="{ width: timeProgress + '%' }"></div>
        </div>
        <button
          class="bell-btn"
          :class="{ rung: !!myRing, wrong: myRing && !myRing.correct, banned: mySuspended }"
          :disabled="!!myRing || mySuspended"
          @click="ring"
        >
          <span class="bell-icon"><BBIcon :name="mySuspended ? 'bell-off' : 'bell'" /></span>
          <span class="bell-text">{{ mySuspended ? '本轮禁抢' : (myRing ? (myRing.correct ? '抢铃成功' : '抢铃错误') : '抢铃！') }}</span>
        </button>
        <p v-if="mySuspended" class="hint bad">你上轮抢铃失败，本轮不得抢铃，请等待下一轮。</p>
        <p v-else-if="!myRing" class="hint">恰好 5 个相同水果出现时立刻抢铃；抢错扣 3 分且下一轮禁抢。</p>
        <p v-else-if="!myRing.correct" class="hint bad">本轮没有 5 个相同水果，你被扣除 3 分，下一轮禁抢。</p>
        <p v-else class="hint good">抢铃成功，+1 分！</p>
      </div>

      <div v-else class="reveal-area">
        <div class="reveal-title" :class="roundResult?.valid ? 'good' : 'bad'">
          {{ roundResult?.valid ? `出现了 5 个 ${roundResult?.fruit}！` : '本轮没有 5 个相同水果' }}
        </div>
        <div v-if="roundResult?.winnerId" class="reveal-line good">
          <BBIcon name="trophy" /> {{ nameOf(roundResult.winnerId) }} 抢铃成功 +1 分
        </div>
        <div v-else-if="wrongList.length" class="reveal-line bad">
          错误抢铃：{{ wrongList.map(nameOf).join('、') }}（各 -3 分，下一轮禁抢）
        </div>
        <div v-else class="reveal-line">本轮无人抢铃</div>
        <div class="next-hint">下一轮 {{ secondsLeft }} 秒后开始…</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useMinigameSocket } from '../../../composables/useMinigameSocket'
import { useBbAuthStore } from '../../../stores/bbAuthStore'

const props = defineProps<{ roomId: string; participants: { playerId: string; playerName: string }[] }>()
const emit = defineEmits<{ (e: 'finished', winner: { playerId: string; playerName: string }): void }>()

const roomIdRef = ref(props.roomId)
const { gameState, countdown, winner, finished, connect, sendAction, disconnect } = useMinigameSocket(roomIdRef)

const authStore = useBbAuthStore()
const myId = computed(() => authStore.currentUser?.id || '')
const ringSent = ref(false)

const state = computed<any>(() => gameState.value || {})
const started = computed(() => !!state.value.started)
const phase = computed(() => state.value.phase || 'live')
const round = computed(() => state.value.round || 0)
const cards = computed<string[]>(() => Array.isArray(state.value.cards) ? state.value.cards : [])
const scores = computed<Record<string, number>>(() => state.value.scores || {})
const myScore = computed(() => state.value.myScore || 0)
const suspended = computed<string[]>(() => Array.isArray(state.value.suspended) ? state.value.suspended : [])
const mySuspended = computed(() => !!state.value.mySuspended || (!!myId.value && suspended.value.includes(myId.value)))
const myRing = computed<any>(() => state.value.myRing || null)
const targetPoints = computed(() => state.value.targetPoints || 5)
const roundTime = computed(() => state.value.roundTime || 5)
const secondsLeft = computed(() => state.value.secondsLeft || 0)
const roundResult = computed<any>(() => state.value.roundResult || null)
const wrongList = computed<string[]>(() => Array.isArray(roundResult.value?.wrong) ? roundResult.value.wrong : [])
const timeProgress = computed(() => {
  if (phase.value !== 'live') return 0
  return Math.max(0, Math.min(100, (secondsLeft.value / roundTime.value) * 100))
})

function scoreOf(pid: string): number {
  return scores.value[pid] || 0
}
function nameOf(pid: string): string {
  return props.participants.find(p => p.playerId === pid)?.playerName || pid.slice(0, 4)
}
function isSuspended(pid: string): boolean {
  return suspended.value.includes(pid)
}

function ring() {
  if (ringSent.value || myRing.value || mySuspended.value) return
  ringSent.value = true
  sendAction({ type: 'ring' })
}

watch(round, () => { ringSent.value = false })
watch(finished, (val) => { if (val && winner.value) emit('finished', winner.value) })

onMounted(() => { connect() })
onUnmounted(() => { disconnect() })
</script>

<style scoped>
.german-heart { max-width: 640px; margin: 0 auto; text-align: center; padding: 20px; }
.game-waiting, .game-finished { padding: 40px 20px; }
.game-icon { font-size: 64px; margin-bottom: 16px; }
h2 { color: var(--e-ink-text); margin: 0 0 8px; }
p { color: var(--e-ink-muted); font-size: 14px; line-height: 1.6; }
p strong { color: var(--e-ink-text); }
.countdown-big { font-size: 72px; font-weight: 700; color: var(--e-ink-text); margin: 20px 0; }
.waiting-text { color: var(--e-ink-muted); margin-top: 12px; }
.game-header { display: flex; justify-content: space-between; align-items: center; color: var(--e-ink-muted); font-size: 14px; margin-bottom: 12px; }
.my-score { color: var(--e-ink-text); font-weight: 700; }
.my-score.neg { color: var(--e-ink-muted); }
.scoreboard { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-bottom: 16px; }
.score-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 13px; }
.score-chip b { color: var(--e-ink-text); font-size: 14px; }
.score-chip.me { border-color: var(--e-ink-rule); background: var(--e-ink-panel); }
.score-chip.neg b { color: var(--e-ink-muted); }
.score-chip.ban { opacity: 0.75; border-color: var(--e-ink-rule); }
.ban-tag { font-style: normal; font-size: 10px; color: var(--e-ink-muted); background: var(--e-ink-panel); border-radius: 0; padding: 1px 6px; }
.table-area { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 16px; margin-bottom: 16px; }
.table-label { font-size: 12px; color: var(--e-ink-muted); letter-spacing: 1px; margin-bottom: 10px; }
.card-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(44px, 1fr)); gap: 8px; justify-items: center; }
.fruit-card { width: 100%; max-width: 56px; aspect-ratio: 3 / 4; display: flex; align-items: center; justify-content: center; font-size: clamp(20px, 5vw, 30px); background: var(--e-ink-panel); border-radius: 0; border: 1px solid var(--e-ink-rule); animation: cardIn 0.28s ease both; }
@keyframes cardIn { from { opacity: 0; transform: translateY(-12px) rotate(-6deg) scale(0.8); } to { opacity: 1; transform: translateY(0) rotate(0) scale(1); } }
.action-area { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.timer-bar { width: 100%; height: 8px; background: var(--e-ink-paper-tint); border-radius: 0; overflow: hidden; }
.timer-fill { height: 100%; background: var(--e-ink-text); border-radius: 0; transition: width 0.2s linear; }
.timer-fill.low { background: var(--e-ink-text); }
.bell-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 150px; height: 150px; border-radius: 50%; border: 3px solid var(--e-ink-rule); background: var(--e-ink-panel); color: var(--e-ink-text); font-weight: 700; cursor: pointer; transition: transform 0.08s ease; user-select: none; -webkit-tap-highlight-color: transparent; }
.bell-btn:active:not(:disabled) { transform: scale(0.94); }
.bell-btn:disabled { cursor: default; }
.bell-btn.rung { border-color: var(--e-ink-rule); background: var(--e-ink-panel); color: var(--e-ink-text); }
.bell-btn.rung.wrong { border-color: var(--e-ink-rule); background: var(--e-ink-panel); }
.bell-btn.banned { border-color: var(--e-ink-rule); background: var(--e-ink-panel); color: var(--e-ink-text); opacity: 0.85; }
.bell-icon { font-size: 46px; line-height: 1; }
.bell-text { font-size: 16px; }
.hint { color: var(--e-ink-muted); font-size: 13px; margin: 0; }
.hint.good { color: var(--e-ink-text); }
.hint.bad { color: var(--e-ink-muted); }
.reveal-area { display: flex; flex-direction: column; gap: 10px; padding: 8px 0; }
.reveal-title { font-size: 20px; font-weight: 700; }
.reveal-title.good, .reveal-line.good { color: var(--e-ink-text); }
.reveal-title.bad, .reveal-line.bad { color: var(--e-ink-muted); }
.reveal-line { color: var(--e-ink-text); font-size: 15px; }
.next-hint { color: var(--e-ink-muted); font-size: 12px; }
.winner-name { font-size: 26px; font-weight: 700; color: var(--e-ink-text); }
.winner-label { display: block; font-size: 14px; color: var(--e-ink-text); margin-top: 4px; }
@media (max-width: 480px) {
  .german-heart { padding: 12px; }
  .countdown-big { font-size: 52px; }
  .game-icon { font-size: 48px; }
  .bell-btn { width: 124px; height: 124px; }
  .bell-icon { font-size: 38px; }
}
</style>
