<template>
  <div class="minigame custom-game">
    <div v-if="finished" class="game-finished">
      <div class="game-icon"><BBIcon name="trophy" /></div>
      <h2>比赛结束！</h2>
      <div v-if="winner" class="winner-info">
        <span class="winner-name">{{ winner.playerName }}</span>
        <span class="winner-label">获胜！</span>
      </div>
      <div v-else class="winner-info"><span class="winner-label">无胜者</span></div>
      <div v-if="!isModeGame" class="final-stats">
        <div>最终得分: {{ score }}</div>
        <div>答对: {{ correctCount }}/{{ totalQuestions }}</div>
      </div>
    </div>

    <div v-else-if="!gameStarted" class="game-waiting">
      <div class="game-icon"><BBIcon name="game" /></div>
      <h2>{{ gameTitle }}</h2>
      <p>等待管理员开始比赛...</p>
      <div v-if="countdown > 0" class="countdown-big"><CountdownDisplay :value="countdown" /></div>
    </div>

    <div v-else class="game-playing">
      <div v-if="media && media.url" class="cg-media">
        <div class="cg-media-title">{{ media.kind === 'video' ? '比赛视频' : '比赛音乐' }}
          <span class="cg-media-tag">{{ media.playMode === 'once' ? '统一播放一次' : '可自由播放' }}</span>
        </div>
        <MediaPlayer
          :media="media"
          :autoplay="media.playMode === 'once'"
          @ended="onOnceMediaEnded"
        />
      </div>
      <CustomModeArena v-if="isModeGame && !mediaLocked" :state="modeState" :myId="myId" @action="sendAction" />
      <div v-else-if="mediaLocked" class="media-lock">
        <div class="media-lock-icon"><BBIcon name="camera" /></div>
        <div>比赛视频播放中</div>
        <div class="media-lock-sub">视频播放结束后自动进入答题</div>
      </div>
      <template v-else-if="!isModeGame">
      <!-- 顶部信息栏 -->
      <div class="game-header">
        <div class="header-left">
          <span v-if="gameType === 'score' && timerEndTime" class="timer" :class="{ urgent: timeRemaining <= 10 }">
            <BBIcon name="clock" /> {{ formatTime(timeRemaining) }}
          </span>
          <span v-else class="timer"><BBIcon name="clock" /> {{ formatTime(elapsed) }}</span>
        </div>
        <div class="header-center">
          得分: <strong>{{ score }}</strong> · 答对 {{ correctCount }}/{{ totalQuestions }}
        </div>
        <div class="header-right">
          <span v-if="cooldownRemaining > 0" class="cooldown"><BBIcon name="clock" /> {{ cooldownRemaining }}s</span>
          <span v-if="maxAttempts > 0" class="attempts">提交 {{ attemptsUsed }}/{{ maxAttempts }}</span>
        </div>
      </div>

      <!-- 进度条 -->
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>

      <!-- 管理员评判模式提示 -->
      <div v-if="isAdminJudge" class="judge-banner"><BBIcon name="list" /> 有明确答案的题目会自动判定；其余提交由管理员评判</div>

      <!-- 全部一起提交模式 -->
      <template v-if="isBatch">
        <div v-if="done" class="completed">
          <span class="done-msg">已完成，等待其他玩家...</span>
        </div>
        <div v-else-if="attemptsExhausted" class="completed">
          <span class="done-msg"><BBIcon name="warning" /> 提交次数已用完，等待管理员结束比赛...</span>
        </div>
        <template v-else>
          <div class="batch-list">
            <div v-for="(q, qi) in batchQuestions" :key="q.id" class="batch-q" :class="{ locked: q.locked, wrong: wrongQids.includes(q.id), right: q.correct === true }">
              <div class="batch-q-head">
                <span class="q-index">Q{{ qi + 1 }}</span>
                <span v-if="q.locked" class="q-locked"><BBIcon name="lock" /> 已锁定</span>
                <span v-if="wrongQids.includes(q.id)" class="q-wrong"><BBIcon name="close" /> 答错</span>
                <span v-else-if="q.correct === true" class="q-right">答对</span>
              </div>
              <div class="batch-q-text" v-html="sanitizeRichText(q.text)"></div>
              <MediaPlayer v-if="q.media" :media="q.media" />
              <div v-if="q.options && q.options.length" class="options-grid">
                <button
                  v-for="opt in q.options"
                  :key="opt"
                  class="option-btn"
                  :class="{ selected: batchAnswers[q.id] === opt }"
                  :disabled="q.locked || cooldownRemaining > 0"
                  @click="batchAnswers[q.id] = opt"
                >{{ opt }}</button>
              </div>
              <NumberPad
                v-else-if="q.qtype === 'number'"
                :modelValue="Number(batchAnswers[q.id] || 0)"
                :disabled="q.locked || cooldownRemaining > 0"
                @update:modelValue="batchAnswers[q.id] = String($event)"
              />
              <MatchAnswer
                v-else-if="q.qtype === 'match'"
                :leftItems="q.leftItems || []"
                :rightItems="q.rightItems || []"
                :modelValue="batchAnswers[q.id] || ''"
                :disabled="q.locked || cooldownRemaining > 0"
                @update:modelValue="batchAnswers[q.id] = $event"
              />
              <input
                v-else
                v-model="batchAnswers[q.id]"
                class="bb-input"
                placeholder="输入答案"
                :disabled="q.locked || cooldownRemaining > 0"
              />
            </div>
          </div>
          <button class="submit-btn" :disabled="!hasBatchAnswer || cooldownRemaining > 0" @click="submitBatch">
            {{ cooldownRemaining > 0 ? `冷却中 ${cooldownRemaining}s` : (isAdminJudge ? '提交给管理员' : '提交全部答案') }}
          </button>
        </template>
      </template>

      <!-- 单题提交模式 -->
      <template v-else>
        <div v-if="done" class="completed">
          <span class="done-msg">已完成，等待其他玩家...</span>
        </div>
        <div v-else-if="attemptsExhausted" class="completed">
          <span class="done-msg"><BBIcon name="warning" /> 提交次数已用完，等待管理员结束比赛...</span>
        </div>
        <div v-else-if="currentQuestion" class="question-area">
          <div class="question-text" v-html="sanitizeRichText(currentQuestion.text)"></div>
          <MediaPlayer v-if="currentQuestion.media" :media="currentQuestion.media" />
          <div v-if="currentQuestion.points > 1" class="points-hint">本题 {{ currentQuestion.points }} 分</div>

          <div v-if="currentQuestion.options && currentQuestion.options.length" class="options-grid">
            <button
              v-for="opt in currentQuestion.options"
              :key="opt"
              class="option-btn"
              :class="{ selected: userAnswer === opt }"
              :disabled="cooldownRemaining > 0"
              @click="selectOption(opt)"
            >{{ opt }}</button>
          </div>
          <NumberPad
            v-else-if="currentQuestion.qtype === 'number'"
            v-model="numberAnswer"
            :disabled="cooldownRemaining > 0"
            @submit="submitNumberAnswer"
          />
          <template v-else-if="currentQuestion.qtype === 'match'">
            <MatchAnswer
              v-model="userAnswer"
              :leftItems="currentQuestion.leftItems || []"
              :rightItems="currentQuestion.rightItems || []"
              :disabled="cooldownRemaining > 0"
            />
            <button class="submit-btn" :disabled="!matchAnswerComplete || cooldownRemaining > 0" @click="submitAnswer">
              {{ cooldownRemaining > 0 ? `冷却中 ${cooldownRemaining}s` : '提交连线答案' }}
            </button>
          </template>
          <div v-else class="answer-input">
            <input ref="inputRef" v-model="userAnswer" class="bb-input" placeholder="输入答案"
              :disabled="cooldownRemaining > 0" @keyup.enter="submitAnswer" />
            <button class="submit-btn" :disabled="!userAnswer || cooldownRemaining > 0" @click="submitAnswer">
              {{ cooldownRemaining > 0 ? `冷却中 ${cooldownRemaining}s` : '提交' }}
            </button>
          </div>
        </div>
        <div v-else class="completed">
          <span class="done-msg">已答完所有题目，等待比赛结束...</span>
        </div>
      </template>

      <!-- 反馈 -->
      <div v-if="feedback" class="result-feedback" :class="feedback.type">
        <div>{{ feedback.text }}</div>
        <div v-if="feedback.detail" class="fb-detail">{{ feedback.detail }}</div>
      </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick, onUnmounted } from 'vue'
import { useMinigameSocket } from '../../../composables/useMinigameSocket'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import CustomModeArena from './CustomModeArena.vue'
import NumberPad from './NumberPad.vue'
import MatchAnswer from './MatchAnswer.vue'
import MediaPlayer from './MediaPlayer.vue'
import { sanitizeRichText } from '../../../utils/richText'

const props = defineProps<{ roomId: string; participants: { playerId: string; playerName: string }[]; gameTitle?: string }>()
const emit = defineEmits<{ (e: 'finished', winner: { playerId: string; playerName: string }): void }>()

const bbAuth = useBbAuthStore()
const myId = computed(() => bbAuth.currentUser?.id || '')

const roomIdRef = ref(props.roomId)
const { gameState, countdown, winner, finished, connect, sendAction, disconnect } = useMinigameSocket(roomIdRef)

const media = computed<any>(() => (gameState.value as any)?.media || null)
const onceVideo = computed(() => {
  const m = media.value
  return !!(m && m.url && m.kind === 'video' && m.playMode === 'once')
})
const mediaEnded = ref(true)
const mediaLocked = computed(() => onceVideo.value && !mediaEnded.value)

watch(onceVideo, (v) => {
  mediaEnded.value = !v
}, { immediate: true })

function onOnceMediaEnded() {
  mediaEnded.value = true
}

const userAnswer = ref('')
const numberAnswer = ref(0)
const modeState = ref<any>(null)
const inputRef = ref<HTMLInputElement>()
const batchAnswers = ref<Record<string, string>>({})
const startTime = ref(0)
const elapsed = ref(0)
let elapsedTimer: ReturnType<typeof setInterval> | null = null

const gameTitle = ref(props.gameTitle || '自定义游戏')
watch(() => props.gameTitle, (v) => { if (v) gameTitle.value = v })
const gameType = ref<'quiz' | 'score'>('quiz')
const winCondition = ref('')
const submitMode = ref<'single' | 'batch'>('single')
const wrongFeedback = ref('none')
const currentQuestion = ref<any>(null)
const batchQuestions = ref<any[]>([])
const currentIndex = ref(0)
const totalQuestions = ref(0)
const score = ref(0)
const correctCount = ref(0)
const attemptsUsed = ref(0)
const maxAttempts = ref(0)
const cooldownRemaining = ref(0)
const wrongQids = ref<string[]>([])
const timerEndTime = ref(0)
const done = ref(false)
const feedback = ref<{ type: string; text: string; detail?: string } | null>(null)

let cooldownTimer: ReturnType<typeof setInterval> | null = null
let startSent = false

const isAdminJudge = computed(() => winCondition.value === 'admin_judge')
const isModeGame = computed(() => !!modeState.value)
const isBatch = computed(() => submitMode.value === 'batch' || isAdminJudge.value)
const attemptsExhausted = computed(() => maxAttempts.value > 0 && attemptsUsed.value >= maxAttempts.value)

const gameStarted = computed(() => {
  const gs: any = gameState.value
  if (!gs) return false
  return gs.totalQuestions !== undefined || gs.currentQuestion !== undefined
})

const progressPercent = computed(() => {
  if (totalQuestions.value === 0) return 0
  return (correctCount.value / totalQuestions.value) * 100
})

const timeRemaining = computed(() => {
  if (!timerEndTime.value) return 0
  return Math.max(0, Math.ceil((timerEndTime.value - Date.now()) / 1000))
})

const hasBatchAnswer = computed(() => Object.values(batchAnswers.value).some(v => {
  const s = String(v == null ? '' : v).trim()
  return !!s && s !== '{}'
}))

const matchAnswerComplete = computed(() => {
  const q = currentQuestion.value
  if (!q || q.qtype !== 'match') return false
  const total = (q.leftItems || []).length
  if (total === 0) return false
  try {
    const mapping = JSON.parse(userAnswer.value || '{}')
    for (let i = 0; i < total; i++) {
      if (!(i in mapping)) return false
    }
    return true
  } catch {
    return false
  }
})

function formatTime(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function selectOption(opt: string) {
  userAnswer.value = opt
  submitAnswer()
}

function submitAnswer() {
  if (!userAnswer.value || cooldownRemaining.value > 0) return
  wrongQids.value = []
  sendAction({ type: 'answer', answer: userAnswer.value })
  userAnswer.value = ''
  nextTick(() => inputRef.value?.focus())
}

function submitNumberAnswer(v: number) {
  if (cooldownRemaining.value > 0) return
  wrongQids.value = []
  sendAction({ type: 'answer', answer: v })
  numberAnswer.value = 0
}

function submitBatch() {
  if (!hasBatchAnswer.value || cooldownRemaining.value > 0) return
  const payload: Record<string, string> = {}
  for (const q of batchQuestions.value) {
    if (q.locked) continue
    const v = batchAnswers.value[q.id]
    if (v != null && String(v).trim()) payload[q.id] = String(v).trim()
  }
  wrongQids.value = []
  sendAction({ type: 'submit_all', answers: payload })
}

function questionLabel(qid: string): string {
  const idx = batchQuestions.value.findIndex(q => q.id === qid)
  return idx >= 0 ? `Q${idx + 1}` : qid
}

function startCooldownTimer() {
  if (cooldownTimer) clearInterval(cooldownTimer)
  cooldownTimer = setInterval(() => {
    if (cooldownRemaining.value > 0) cooldownRemaining.value--
    else { clearInterval(cooldownTimer!); cooldownTimer = null }
  }, 1000)
}

function buildFeedback(result: any) {
  if (!result) return
  if (result.error) {
    // 冷却和答错必须区分，避免把“冷却中”误报成“答错”
    if (result.cooldown || result.code === 'cooldown') {
      const sec = result.cooldownRemaining ?? cooldownRemaining.value
      feedback.value = { type: 'info', text: `⏳ 冷却中，还需 ${sec} 秒` }
      return
    }
    feedback.value = { type: 'wrong', text: result.error }
    return
  }
  const wrongIds: string[] = Array.isArray(result.wrongQuestionIds) ? result.wrongQuestionIds : []
  if (wrongIds.length) {
    // 批量提交中仍有答错：即使本次也答对了一部分，也必须明确提示错在哪里
    wrongQids.value = wrongIds
    let detail = ''
    if (result.gradedCount !== undefined) detail = `本次答对 ${result.gradedCorrect}/${result.gradedCount} 题`
    feedback.value = {
      type: 'wrong',
      text: `❌ 答案有误：其中 ${wrongIds.length} 题答错（${wrongIds.map(questionLabel).join('、')}）`,
      detail
    }
    return
  }
  if (result.submitted) {
    let text = '已提交'
    if (isAdminJudge.value) {
      text = result.autoGradedCount
        ? '已提交，部分题目已自动判定，其余等待管理员评判'
        : '已提交，等待管理员评判'
    } else if (result.correctCount !== undefined) {
      text = `已提交，当前答对 ${result.correctCount} 题`
    }
    feedback.value = { type: 'info', text }
    return
  }
  if (result.correct) {
    feedback.value = { type: 'correct', text: '✅ 正确' }
    return
  }
  // 错误（不透露正确答案）
  let detail = ''
  if (result.gradedCount !== undefined) {
    detail = `本次答对 ${result.gradedCorrect}/${result.gradedCount} 题`
    if (wrongIds.length) detail += `，答错：${wrongIds.map(questionLabel).join('、')}`
    if (result.pendingManual) detail += '，其余提交等待管理员评判'
  } else if (result.correctCount !== undefined) {
    detail = `当前答对 ${result.correctCount} 题`
  }
  feedback.value = { type: 'wrong', text: '❌ 答案有误，请重新检查', detail }
}

watch(gameState, (state: any) => {
  if (!state) return
  if (state.gameType === 'custom-mode') { modeState.value = state; return }
  if (state.gameType) gameType.value = state.gameType
  if (state.winCondition) winCondition.value = state.winCondition
  if (state.submitMode) submitMode.value = state.submitMode
  if (state.wrongFeedback) wrongFeedback.value = state.wrongFeedback
  if (state.currentQuestion !== undefined) currentQuestion.value = state.currentQuestion
  if (state.questions !== undefined) {
    batchQuestions.value = state.questions
    // 用服务端已保存答案初始化本地输入
    for (const q of state.questions) {
      if (q.userAnswer && batchAnswers.value[q.id] == null) batchAnswers.value[q.id] = q.userAnswer
    }
    // 答对即可结束的比赛：持久标记已提交且答错的题
    if (state.winCondition === 'first_correct' || state.winCondition === 'all_correct') {
      wrongQids.value = state.questions
        .filter((q: any) => q.correct === false && q.userAnswer)
        .map((q: any) => q.id)
    }
  }
  if (state.currentIndex !== undefined) currentIndex.value = state.currentIndex
  if (state.totalQuestions !== undefined) totalQuestions.value = state.totalQuestions
  if (state.score !== undefined) score.value = state.score
  if (state.correctCount !== undefined) correctCount.value = state.correctCount
  if (state.attemptsUsed !== undefined) attemptsUsed.value = state.attemptsUsed
  if (state.maxAttempts !== undefined) maxAttempts.value = state.maxAttempts
  if (state.timerEndTime) timerEndTime.value = state.timerEndTime
  if (state.done !== undefined) done.value = state.done
  if (state.cooldownRemaining !== undefined) {
    cooldownRemaining.value = state.cooldownRemaining
    if (state.cooldownRemaining > 0) startCooldownTimer()
  }
  if (state.actionResult) {
    buildFeedback(state.actionResult)
    setTimeout(() => { feedback.value = null }, 3500)
  }
})

function tryStartGame() {
  // 统一播放一次的赛前视频：必须等视频播放结束才开始答题
  if (!gameStarted.value || mediaLocked.value || startSent) return
  startSent = true
  sendAction({ type: 'start' })
  if (!elapsedTimer) {
    startTime.value = Date.now()
    elapsedTimer = setInterval(() => {
      elapsed.value = Math.floor((Date.now() - startTime.value) / 1000)
    }, 1000)
  }
}

watch(gameStarted, tryStartGame)
watch(mediaLocked, (locked) => { if (!locked) tryStartGame() })

watch(finished, (val) => {
  if (val && elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null }
})

watch(winner, (val) => { if (val) emit('finished', val) })

onMounted(() => connect())
onUnmounted(() => {
  if (elapsedTimer) clearInterval(elapsedTimer)
  if (cooldownTimer) clearInterval(cooldownTimer)
  disconnect()
})
</script>

<style scoped>
.minigame { max-width: 640px; margin: 0 auto; padding: 20px; }
.game-waiting, .game-finished { text-align: center; padding: 40px 20px; }
.game-icon { font-size: 64px; margin-bottom: 16px; }
h2 { color: var(--e-ink-text); margin: 0 0 8px 0; }
p { color: var(--e-ink-muted); margin: 0; }
.countdown-big { font-size: 72px; font-weight: 700; color: var(--e-ink-text); margin: 20px 0; animation: pulse 0.5s ease-in-out; }
@keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.2); } }
.game-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; font-size: 14px; color: var(--e-ink-muted); gap: 8px; flex-wrap: wrap; }
.header-center strong { color: var(--e-ink-text); }
.timer.urgent { color: var(--e-ink-text); font-weight: 700; }
.cooldown { color: var(--e-ink-text); }
.attempts { color: var(--e-ink-muted); }
.progress-bar { height: 4px; background: var(--e-ink-paper); border-radius: 0; margin-bottom: 18px; }
.progress-fill { height: 100%; background: var(--e-ink-text); border-radius: 0; transition: width 0.3s; }
.judge-banner { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; padding: 10px 14px; font-size: 13px; margin-bottom: 14px; }
.question-text { font-size: 20px; color: var(--e-ink-text); margin-bottom: 8px; line-height: 1.5; }
.points-hint { font-size: 12px; color: var(--e-ink-text); margin-bottom: 12px; }
.options-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
.option-btn { padding: 14px 16px; border: 2px solid var(--e-ink-rule); border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); font-size: 15px; cursor: pointer; transition: all 0.15s; text-align: left; }
.option-btn:hover:not(:disabled) { border-color: var(--e-ink-rule); background: var(--e-ink-paper); }
.option-btn.selected { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.option-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.answer-input { margin-bottom: 12px; }
.bb-input { width: 100%; padding: 12px 16px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 16px; outline: none; box-sizing: border-box; }
.bb-input:focus { border-color: var(--e-ink-text); }
.bb-input:disabled { opacity: 0.4; }
.submit-btn { width: 100%; padding: 12px; border: 1px solid var(--e-ink-text); border-radius: 0; background: var(--e-ink-text); color: var(--e-ink-paper); font-size: 15px; font-weight: 600; cursor: pointer; transition: all 0.2s; margin-top: 8px; }
.submit-btn:hover:not(:disabled) { background: var(--e-ink-panel); }
.submit-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.result-feedback { margin-top: 14px; padding: 12px; border-radius: 0; font-size: 14px; text-align: center; }
.result-feedback.correct { background: var(--e-ink-paper-tint); color: var(--e-ink-text); border: 1px solid var(--e-ink-rule); }
.result-feedback.wrong { background: var(--e-ink-paper-tint); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.result-feedback.info { background: var(--e-ink-paper-tint); color: var(--e-ink-text); border: 1px solid var(--e-ink-rule); }
.fb-detail { margin-top: 4px; font-size: 13px; opacity: 0.9; }
.batch-list { display: flex; flex-direction: column; gap: 14px; }
.batch-q { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px; }
.batch-q.locked { opacity: 0.6; }
.batch-q.wrong { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.batch-q.right { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.batch-q-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; font-size: 12px; }
.q-index { background: var(--e-ink-panel); color: var(--e-ink-text); border-radius: 0; padding: 1px 8px; }
.q-locked { color: var(--e-ink-text); }
.q-wrong { color: var(--e-ink-muted); }
.q-right { color: var(--e-ink-text); }
.q-reveal { color: var(--e-ink-text); margin-left: auto; }
.batch-q-text { color: var(--e-ink-text); font-size: 16px; margin-bottom: 10px; }
.batch-q .options-grid { margin-bottom: 0; }
.completed { text-align: center; padding: 40px 0; }
.done-msg { font-size: 18px; color: var(--e-ink-text); }
.winner-info { margin: 16px 0; }
.winner-name { font-size: 24px; font-weight: 700; color: var(--e-ink-text); }
.winner-label { font-size: 18px; color: var(--e-ink-muted); margin-left: 8px; }
.final-stats { margin-top: 16px; color: var(--e-ink-muted); font-size: 14px; }
.cg-media { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 14px; margin-bottom: 14px; }
.cg-media-title { font-size: 14px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }
.cg-media-tag { font-size: 11px; padding: 1px 8px; border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); }
.cg-media-el { width: 100%; max-height: 300px; border-radius: 0; background: var(--e-ink-paper); }
.media-lock { text-align: center; padding: 26px 16px; color: var(--e-ink-muted); font-size: 15px; background: var(--e-ink-paper); border: 1px dashed var(--e-ink-rule); border-radius: 0; }
.media-lock-icon { font-size: 34px; margin-bottom: 8px; }
.media-lock-sub { margin-top: 6px; font-size: 12px; color: var(--e-ink-muted); }
@media (max-width: 480px) {
  .minigame { padding: 12px; }
  .countdown-big { font-size: 52px; }
  .game-icon { font-size: 48px; }
  .options-grid { grid-template-columns: 1fr; }
}
</style>
