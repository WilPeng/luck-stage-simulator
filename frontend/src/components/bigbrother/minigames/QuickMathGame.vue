<template>
  <div class="minigame quick-math">
    <div v-if="!gameStarted" class="game-waiting">
      <div class="game-icon"><BBIcon name="list" /></div>
      <h2>快速算术</h2>
      <p>完成10道两位数加减法，用时最短者获胜！</p>
      <div v-if="countdown > 0" class="countdown-big"><CountdownDisplay :value="countdown" /></div>
      <p v-else class="waiting-text">等待管理员开始比赛...</p>
    </div>

    <div v-else-if="!finished" class="game-playing">
      <div class="game-header">
        <span>进度: {{ currentIndex }}/{{ totalQuestions }}</span>
        <span v-if="gameState?.retryAvailable" class="retry-benefit">免冷却重试 · 1 次</span>
      </div>
      <div v-if="currentIndex < totalQuestions" class="question-area">
        <div class="question">{{ currentQuestion }} = ?</div>
        <div class="answer-input">
          <input ref="inputRef" v-model="userAnswer" type="number"
            class="math-input" placeholder="输入答案" :disabled="cooling"
            @keyup.enter="submitAnswer" />
          <button class="submit-btn" :disabled="cooling" @click="submitAnswer">{{ cooling ? `冷却 ${coolRemain}s` : '确认' }}</button>
        </div>
        <div v-if="cooling" class="result-feedback wrong"><BBIcon name="close" /> 答错，{{ coolRemain }} 秒后可重试</div>
        <div v-else-if="lastResult" class="result-feedback" :class="{ correct: lastResult.correct, wrong: !lastResult.correct }">
          {{ lastResult.correct ? '正确！' : lastResult.retryUsed ? '已使用免冷却重试，可以立即作答' : '错误，请重试' }}
        </div>
      </div>
      <div v-else class="completed">
        <span class="done-msg">全部完成！等待其他玩家...</span>
      </div>
    </div>

    <div v-else class="game-finished">
      <div class="game-icon"><BBIcon name="trophy" /></div>
      <h2>比赛结束！</h2>
      <div class="winner-info">
        <span class="winner-name">{{ winner?.playerName || '未知' }}</span>
        <span class="winner-label">获胜！</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useMinigameSocket } from '../../../composables/useMinigameSocket'
import { useBbAuthStore } from '../../../stores/bbAuthStore'

const props = defineProps<{ roomId: string; participants: { playerId: string; playerName: string }[] }>()
const emit = defineEmits<{ (e: 'finished', winner: { playerId: string; playerName: string }): void }>()

const authStore = useBbAuthStore()
const myId = computed(() => authStore.currentUser?.id || '')

const roomIdRef = ref(props.roomId)
const { gameState, countdown, winner, finished, connect, sendAction } = useMinigameSocket(roomIdRef)

const gameStarted = computed(() => gameState.value && (countdown.value === -1 || countdown.value === 0))
const currentQuestion = computed(() => gameState.value?.currentQuestion || '')
const currentIndex = computed(() => gameState.value?.currentIndex || 0)
const totalQuestions = computed(() => gameState.value?.totalQuestions || 10)
const lastResult = computed(() => gameState.value?.lastResult || gameState.value?.actionResult || null)

const userAnswer = ref('')
const inputRef = ref<HTMLInputElement | null>(null)
const now = ref(Date.now())
let cooldownTimer: ReturnType<typeof setInterval> | null = null
const cooldownUntil = computed(() => Number(gameState.value?.cooldownUntil || gameState.value?.actionResult?.cooldownUntil || 0))
const cooling = computed(() => cooldownUntil.value > now.value)
const coolRemain = computed(() => Math.max(0, Math.ceil((cooldownUntil.value - now.value) / 1000)))

function submitAnswer() {
  if (!userAnswer.value || cooling.value) return
  sendAction({ type: 'answer', answer: userAnswer.value })
  userAnswer.value = ''
  nextTick(() => inputRef.value?.focus())
}

watch(finished, (val) => {
  if (val && winner.value) emit('finished', winner.value)
})

onMounted(() => {
  connect()
  cooldownTimer = setInterval(() => { now.value = Date.now() }, 300)
})
onUnmounted(() => { if (cooldownTimer) clearInterval(cooldownTimer) })
</script>

<style scoped>
.retry-benefit { margin-left: 8px; color: var(--e-ink-text); }
.quick-math { text-align: center; padding: 20px; }
.game-icon { font-size: 64px; margin-bottom: 16px; }
.game-waiting h2 { font-size: 22px; color: var(--e-ink-text); margin-bottom: 8px; }
.game-waiting p { color: var(--e-ink-muted); font-size: 14px; }
.countdown-big { font-size: 72px; font-weight: 700; color: var(--e-ink-text); margin: 20px 0; }
.waiting-text { color: var(--e-ink-muted); margin-top: 12px; }
.game-header { margin-bottom: 24px; color: var(--e-ink-muted); font-size: 14px; }
.question { font-size: 36px; font-weight: 700; color: var(--e-ink-text); margin-bottom: 20px; }
.answer-input { display: flex; gap: 12px; justify-content: center; align-items: center; }
.math-input {
  background: var(--e-ink-paper); border: 2px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 10px 16px;
  border-radius: 0; font-size: 24px; width: 140px; text-align: center; outline: none;
}
.math-input:focus { border-color: var(--e-ink-text); }
.submit-btn {
  background: var(--e-ink-text); border: 1px solid var(--e-ink-text); color: var(--e-ink-paper); padding: 10px 24px;
  border-radius: 0; font-size: 16px; cursor: pointer; transition: all 0.2s;
}
.submit-btn:hover { background: var(--e-ink-muted); color: var(--e-ink-paper); }
.result-feedback { margin-top: 12px; font-size: 16px; font-weight: 600; }
.result-feedback.correct { color: var(--e-ink-text); }
.result-feedback.wrong { color: var(--e-ink-muted); }
.completed { margin-top: 40px; }
.done-msg { font-size: 18px; color: var(--e-ink-text); }
.game-finished h2 { font-size: 22px; color: var(--e-ink-text); margin-bottom: 16px; }
.winner-name { font-size: 28px; font-weight: 700; color: var(--e-ink-text); }
.winner-label { display: block; font-size: 14px; color: var(--e-ink-text); margin-top: 4px; }
@media (max-width: 480px) {
  .quick-math { padding: 12px; }
  .countdown-big { font-size: 52px; }
  .game-icon { font-size: 48px; }
  .question { font-size: 28px; }
  .math-input { width: 110px; font-size: 20px; }
}
</style>
