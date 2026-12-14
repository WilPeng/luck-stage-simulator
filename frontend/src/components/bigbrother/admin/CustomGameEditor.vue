<template>
  <div class="editor-overlay" @click.self="$emit('close')">
    <div class="editor-panel">
      <div class="editor-header">
        <h2>{{ isEdit ? '编辑自定义游戏' : '新建自定义游戏' }}</h2>
        <button class="close-btn" @click="$emit('close')">✕</button>
      </div>

      <div class="editor-body">
        <!-- 基本信息 -->
        <div class="form-section">
          <h3>基本信息</h3>
          <div class="form-row">
            <label>图标</label>
            <div class="icon-picker">
              <button v-for="e in emojiOptions" :key="e" class="emoji-btn" :class="{ active: form.icon === e }" @click="form.icon = e">{{ e }}</button>
            </div>
          </div>
          <div class="form-row">
            <label>游戏名称 *</label>
            <input v-model="form.name" class="bb-input" placeholder="如：成语接龙" maxlength="30" />
          </div>
          <div class="form-row">
            <label>描述</label>
            <textarea v-model="form.description" class="bb-input" rows="2" placeholder="简要描述游戏规则" maxlength="200"></textarea>
          </div>
          <div class="form-row">
            <label>规则说明（选手准备页展示）</label>
            <textarea v-model="form.rules" class="bb-input" rows="4" placeholder="填写选手比赛前准备页面展示的完整规则说明" maxlength="2000"></textarea>
          </div>
          <div class="form-row-inline">
            <div class="form-row">
              <label>游戏类型 *</label>
              <select v-model="form.type" class="bb-input" @change="onTypeChange">
                <option value="quiz">答对赛制</option>
                <option value="score">积分赛制</option>
                <option value="elim-last">模式1 · 最后作答出局</option>
                <option value="first-pick">模式2 · 首个作答定胜负</option>
                <option value="duel">模式3 · 1v1 对决</option>
                <option value="survive-tb">模式4 · 限时淘汰 + 数字TB</option>
                <option value="score-tb">模式5 · 限时积分 + 数字TB</option>
                <option value="lives-build">模式6 · 记忆回溯（生命值）</option>
                <option value="race-score">模式7 · 众里寻他千百度（抢分赛）</option>
              </select>
            </div>
            <div class="form-row">
              <label>最少人数</label>
              <input v-model.number="form.playerCount.min" type="number" class="bb-input" min="2" max="20" />
            </div>
            <div class="form-row">
              <label>最多人数</label>
              <input v-model.number="form.playerCount.max" type="number" class="bb-input" min="2" max="20" />
            </div>
          </div>
        </div>

        <!-- 比赛内容附件 -->
        <div class="form-section">
          <h3>比赛内容附件（可选）</h3>
          <div class="form-row">
            <div v-if="form.media && form.media.url" class="media-preview">
              <span><BBIcon :name="form.media.kind === 'video' ? 'camera' : 'music'" /> {{ form.media.name || form.media.url }}</span>
              <button class="mini-btn" @click="form.media = null">移除</button>
            </div>
            <BBUploadBox v-else accept="audio/*,video/*" icon="🎵🎬" label="点击或拖拽上传音乐 / 视频" hint="支持 MP3 / MP4 等" :busy="uploadingMedia" @file="onMediaFile" />
          </div>
          <div v-if="form.media && form.media.url" class="form-row-inline">
            <label class="radio-inline"><input type="radio" value="free" v-model="form.media.playMode" /> 选手自由播放</label>
            <label class="radio-inline"><input type="radio" value="once" v-model="form.media.playMode" /> 统一播放一次</label>
          </div>
        </div>

        <!-- 规则设置 -->
        <div class="form-section">
          <h3>规则设置</h3>

          <template v-if="isQuizOrScore">
          <div class="form-row-inline">
            <div class="form-row">
              <label>题目放出方式</label>
              <select v-model="form.questionRelease" class="bb-input">
                <option value="all">同时放出（全部题目一起展示）</option>
                <option value="sequential">逐题放出（一题一题展示）</option>
              </select>
            </div>
            <div class="form-row">
              <label>提交次数上限（0=无限）</label>
              <input v-model.number="form.maxAttempts" type="number" class="bb-input" min="0" max="999" />
            </div>
            <div class="form-row">
              <label>提交间隔（秒）</label>
              <input v-model.number="form.cooldownSeconds" type="number" class="bb-input" min="0" max="600" />
            </div>
          </div>

          <div class="form-row-inline">
            <div class="form-row">
              <label>答错反馈</label>
              <select v-model="form.wrongFeedback" class="bb-input">
                <option value="none">不告知</option>
                <option value="count">告知答对数量（不告知具体）</option>
                <option value="reveal">告知正确答案</option>
                <option value="all_correct_only">仅全部答对时告知</option>
              </select>
            </div>
            <div class="form-row">
              <label>答错是否锁定该题</label>
              <select v-model="form.lockOnWrong" class="bb-input">
                <option :value="false">不锁定（可重答）</option>
                <option :value="true">锁定（该题不可再答）</option>
              </select>
            </div>
            <div class="form-row" v-if="form.questionRelease === 'sequential'">
              <label>答错后进入下一题（每题仅作答一次）</label>
              <select v-model="form.advanceOnWrong" class="bb-input">
                <option :value="false">否（答错可重答）</option>
                <option :value="true">是（答错不计分，直接下一题）</option>
              </select>
            </div>
            <div class="form-row">
              <label>答错提示内容（全部答对 / 首个答对即胜时必提示“答案有误”）</label>
              <select v-model="form.wrongHint" class="bb-input">
                <option value="wrong_only">仅提示“答案有误”</option>
                <option value="wrong_count">答案有误 + 答对数量</option>
                <option value="wrong_detail">答案有误 + 答错题号</option>
                <option value="wrong_count_detail">答案有误 + 答对数量 + 答错题号</option>
              </select>
            </div>
          </div>

          <template v-if="form.type === 'quiz'">
            <div class="form-row-inline">
              <div class="form-row">
                <label>胜利条件</label>
                <select v-model="form.winCondition" class="bb-input">
                  <option value="all_correct">全部答对（先全部答对者胜）</option>
                  <option value="target_correct">答对指定数量即可</option>
                  <option value="admin_judge">无正确答案（管理员评判）</option>
                  <option value="first_correct">首个答对即胜</option>
                  <option value="most_correct">答对最多者胜</option>
                </select>
              </div>
              <div class="form-row" v-if="form.winCondition === 'target_correct'">
                <label>需答对题数</label>
                <input v-model.number="form.targetCorrect" type="number" class="bb-input" min="1" :max="form.questions.length || 99" />
              </div>
            </div>
            <p v-if="form.winCondition === 'admin_judge'" class="hint-line">管理员评判模式：选手提交后不自动判定，由管理员查看提交并手动选定胜者（题目可不填正确答案）。</p>
          </template>

          <template v-else>
            <div class="form-row-inline">
              <div class="form-row">
                <label>时间限制（秒）</label>
                <input v-model.number="form.timeLimit" type="number" class="bb-input" min="10" max="3600" />
              </div>
              <div class="form-row">
                <label>胜利条件</label>
                <select v-model="form.winCondition" class="bb-input">
                  <option value="highest_score">最高分胜</option>
                  <option value="most_correct">答对最多者胜</option>
                </select>
              </div>
              <div class="form-row">
                <label>计分规则</label>
                <select v-model="form.scoringRule" class="bb-input">
                  <option value="correct_only">仅按答对计分</option>
                  <option value="timed_bonus">答对 + 时间加成</option>
                </select>
              </div>
            </div>
          </template>
          </template>

          <template v-else>
            <div class="form-row-inline" v-if="['elim-last', 'first-pick', 'duel'].includes(form.type)">
              <div class="form-row">
                <label>每题限时（秒）</label>
                <input v-model.number="form.answerTimeLimit" type="number" class="bb-input" min="5" max="600" />
              </div>
            </div>

            <div class="form-row-inline" v-if="form.type === 'elim-last'">
              <div class="form-row">
                <label>出局规则</label>
                <select v-model="form.eliminateRule" class="bb-input">
                  <option value="last">最后一个作答者出局</option>
                  <option value="first_wrong">第一个答错者出局</option>
                </select>
              </div>
              <div class="form-row">
                <label>选手可见他人提交情况</label>
                <select v-model="form.showSubmissions" class="bb-input">
                  <option :value="true">可见</option>
                  <option :value="false">不可见</option>
                </select>
              </div>
            </div>

            <template v-if="form.type === 'survive-tb' || form.type === 'score-tb'">
              <div class="form-row-inline">
                <div class="form-row">
                  <label>基本题限时（秒）</label>
                  <input v-model.number="form.basicTimeLimit" type="number" class="bb-input" min="5" max="600" />
                </div>
                <div class="form-row">
                  <label>数字加时题限时（秒）</label>
                  <input v-model.number="form.tiebreakTimeLimit" type="number" class="bb-input" min="5" max="600" />
                </div>
              </div>
            </template>

            <template v-if="form.type === 'lives-build'">
              <div class="form-row-inline">
                <div class="form-row">
                  <label>初始生命值</label>
                  <input v-model.number="form.lives" type="number" class="bb-input" min="1" max="10" />
                </div>
                <div class="form-row">
                  <label>每题限时（秒）</label>
                  <input v-model.number="form.answerTimeLimit" type="number" class="bb-input" min="5" max="600" />
                </div>
                <div class="form-row">
                  <label>每轮结算展示（秒）</label>
                  <input v-model.number="form.revealTime" type="number" class="bb-input" min="1" max="60" />
                </div>
              </div>
            </template>

            <template v-if="form.type === 'race-score'">
              <div class="form-row-inline">
                <div class="form-row">
                  <label>目标总分（先到者胜）</label>
                  <input v-model.number="form.raceTarget" type="number" class="bb-input" min="1" max="999" />
                </div>
                <div class="form-row">
                  <label>每题限时（秒）</label>
                  <input v-model.number="form.answerTimeLimit" type="number" class="bb-input" min="5" max="600" />
                </div>
                <div class="form-row">
                  <label>每轮结算展示（秒）</label>
                  <input v-model.number="form.revealTime" type="number" class="bb-input" min="1" max="60" />
                </div>
              </div>
              <div class="form-row">
                <label>每题名次得分（按答对顺序，逗号分隔，如 4,2,1）</label>
                <input v-model="form.racePointsText" class="bb-input" placeholder="4,2,1" />
              </div>
            </template>

            <p class="hint-line">{{ modeHint }}</p>
          </template>
        </div>

        <!-- 题目管理 -->
        <div class="form-section">
          <div class="section-header">
            <h3>题目设置 ({{ form.questions.length }}题)</h3>
            <button class="bb-btn-xs btn-add" @click="addQuestion">+ 添加题目</button>
          </div>
          <div v-if="form.questions.length === 0" class="empty-hint">请至少添加一道题目</div>
          <div v-for="(q, qi) in form.questions" :key="q.id" class="question-card">
            <div class="question-header">
              <span class="q-num">Q{{ qi + 1 }}</span>
              <div class="q-actions">
                <button v-if="qi > 0" class="q-btn" @click="moveQuestion(qi, -1)">↑</button>
                <button v-if="qi < form.questions.length - 1" class="q-btn" @click="moveQuestion(qi, 1)">↓</button>
                <button class="q-btn q-btn-del" @click="removeQuestion(qi)">✕</button>
              </div>
            </div>
            <div class="form-row">
              <label>题目文本 *（支持加粗 / 图片 / 链接）</label>
              <RichTextEditor v-model="q.text" placeholder="输入题目，可加粗、插入图片与链接" />
            </div>
            <div class="form-row">
              <label>题目类型</label>
              <select v-model="q.qtype" class="bb-input" @change="onQtypeChange(q)">
                <option value="text">填空</option>
                <option value="choice">选择</option>
                <option value="number">数字</option>
                <option value="judge">判断</option>
                <option value="match">连线</option>
              </select>
            </div>
            <div class="form-row">
              <label>题目媒体（视频 / 音频，可选）</label>
              <div v-if="q.media && q.media.url" class="media-preview">
                <span><BBIcon :name="q.media.kind === 'video' ? 'camera' : 'music'" /> {{ q.media.name || q.media.url }}</span>
                <button type="button" class="mini-btn" @click="q.media = null">移除</button>
              </div>
              <BBUploadBox
                v-else
                accept="audio/*,video/*"
                icon="🎵🎬"
                label="点击或拖拽上传视频 / 音频"
                hint="支持 MP3 / MP4 等"
                :busy="!!uploadingQuestionMedia[q.id]"
                @file="onQuestionMediaFile(q, $event)"
              />
            </div>
            <div class="form-row" v-if="q.qtype === 'choice'">
              <label>选项（每行一个）</label>
              <textarea v-model="q.optionsText" class="bb-input" rows="2" placeholder="选项A&#10;选项B&#10;选项C&#10;选项D" @blur="parseOptions(q)"></textarea>
            </div>
            <div class="form-row" v-else-if="q.qtype === 'judge'">
              <label>选项（每行一个，默认 对/错）</label>
              <input v-model="q.optionsText" class="bb-input" placeholder="对&#10;错" @blur="parseOptions(q)" />
            </div>
            <div class="form-row" v-else-if="q.qtype === 'match'">
              <label>连线配对（左 → 右，至少 2 组）</label>
              <div class="match-editor">
                <div v-for="(pair, pi) in q.pairs" :key="pi" class="match-edit-row">
                  <input v-model="pair.left" class="bb-input" placeholder="左侧项" />
                  <span class="match-arrow">→</span>
                  <input v-model="pair.right" class="bb-input" placeholder="右侧项" />
                  <button type="button" class="mini-btn" @click="removePair(q, pi)">删除</button>
                </div>
                <button type="button" class="mini-btn" @click="addPair(q)">+ 添加配对</button>
              </div>
            </div>
            <div class="form-row-inline">
              <div class="form-row" v-if="q.qtype !== 'match'">
                <label>正确答案 {{ isAdminJudge ? '（可留空）' : '*' }}</label>
                <input v-if="q.qtype === 'number'" v-model.number="q.correctAnswer" type="number" class="bb-input" placeholder="目标数字" />
                <input v-else v-model="q.correctAnswer" class="bb-input" :placeholder="isAdminJudge ? '可留空' : '正确答案'" />
              </div>
              <div class="form-row" style="max-width: 100px;">
                <label>分值</label>
                <input v-model.number="q.points" type="number" class="bb-input" min="1" max="100" />
              </div>
              <div class="form-row" style="max-width: 150px;" v-if="isMode4or5">
                <label>题目用途</label>
                <select v-model="q.tb" class="bb-input">
                  <option :value="false">普通题</option>
                  <option :value="true">数字加时TB题</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="editor-footer">
        <button class="bb-btn" @click="$emit('close')">取消</button>
        <button class="bb-btn bb-btn-primary" :disabled="!isValid || saving" @click="save">
          {{ saving ? '保存中...' : (isEdit ? '保存修改' : '创建游戏') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { bbCreateCustomGame, bbUpdateCustomGame, bbUploadGameMedia } from '../../../services/bbApi'
import type { BBCustomGameDef, CustomGameQuestion } from '../../../types/bigbrother'
import RichTextEditor from './RichTextEditor.vue'
import BBUploadBox from '../BBUploadBox.vue'
import { hasRichContent } from '../../../utils/richText'

const props = defineProps<{ game: BBCustomGameDef | null }>()
const emit = defineEmits<{ save: []; close: [] }>()

const isEdit = computed(() => !!props.game?.id)
const saving = ref(false)

const emojiOptions = [
  // 游戏 / 娱乐
  '🎮', '🕹️', '🎲', '🎯', '🧩', '🃏', '🎰', '🎳', '🎱', '🪀', '🧸', '🎪', '🎭', '🎨', '🎬',
  '🎤', '🎧', '🎼', '🎵', '🎺', '🥁', '🎸', '🎹', '🎊', '🎉', '🎈', '🎁', '🔮', '🪄', '🧿',
  // 运动 / 竞技
  '🏆', '🏅', '🥇', '🥈', '🥉', '⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🏓', '🏸', '🥊',
  '🥋', '🥅', '🏒', '🏹', '🎣', '🤿', '🏊', '🏃', '🚴', '🧗', '⛳', '🛹', '🛼', '🏋️', '🤺', '💪',
  // 头脑 / 学习
  '🧠', '💡', '📚', '📖', '📝', '✏️', '🖊️', '📐', '📏', '🔢', '🔠', '🔡', '🧮', '🔍', '🔎',
  '🧪', '🔬', '🧬', '🗺️', '🧭', '📊', '📈', '🗂️', '📌', '📍', '🔖', '📎', '🧷', '📋', '🗒️',
  // 动物 / 自然
  '🦁', '🐯', '🐺', '🦊', '🐸', '🐵', '🐼', '🐨', '🦄', '🐉', '🦅', '🦉', '🐙', '🦋', '🐝',
  '🐬', '🦈', '🐢', '🐧', '🦖', '🌟', '⭐', '✨', '🔥', '💧', '🌈', '🌙', '☀️', '❄️', '🌪️', '⚡',
  // 物品 / 角色
  '💎', '💰', '💣', '🔔', '🔑', '🗝️', '🛡️', '⚔️', '📦', '🚀', '✈️', '🚗', '🏰', '🏠', '🚪',
  '🪑', '🕯️', '👑', '🤖', '👽', '🧙', '🧛', '🦸', '🦹', '🧟', '👻', '💀', '🤡', '😈', '🐲',
  // 食物
  '🍎', '🍌', '🍕', '🍔', '🍟', '🍩', '🎂', '🍫', '🍬', '🍭', '☕', '🍵', '🧃', '🍇', '🍉',
  '🍓', '🥑', '🍪', '🍦', '🍿'
]

interface QuestionForm extends CustomGameQuestion {
  optionsText: string
  pairs: { left: string; right: string }[]
  media: { url: string; kind: 'audio' | 'video'; name?: string } | null
}

function createBlankQuestion(idx: number): QuestionForm {
  return {
    id: `q-${Date.now()}-${idx}`,
    text: '',
    qtype: 'text',
    options: [],
    optionsText: '',
    correctAnswer: '',
    points: 1,
    tb: false,
    pairs: [],
    media: null
  }
}

const form = reactive({
  name: '',
  description: '',
  rules: '',
  icon: '🎮',
  type: 'quiz' as string,
  questions: [] as QuestionForm[],
  submitMode: 'single' as 'single' | 'batch',
  questionRelease: 'all' as 'all' | 'sequential',
  wrongFeedback: 'none' as 'none' | 'count' | 'reveal' | 'all_correct_only',
  wrongHint: 'wrong_only' as 'wrong_only' | 'wrong_count' | 'wrong_detail' | 'wrong_count_detail',
  lockOnWrong: false,
  advanceOnWrong: false,
  targetCorrect: 1,
  cooldownSeconds: 5,
  maxAttempts: 0,
  timeLimit: 120,
  scoringRule: 'correct_only' as 'correct_only' | 'timed_bonus',
  winCondition: 'all_correct' as string,
  eliminateRule: 'last' as 'last' | 'first_wrong',
  showSubmissions: true,
  answerTimeLimit: 30,
  basicTimeLimit: 30,
  tiebreakTimeLimit: 30,
  lives: 2,
  raceTarget: 10,
  racePointsText: '4,2,1',
  revealTime: 5,
  playerCount: { min: 2, max: 20 },
  media: null as any
})

const uploadingMedia = ref(false)
const uploadingQuestionMedia = ref<Record<string, boolean>>({})

async function onMediaFile(file: File) {
  uploadingMedia.value = true
  try {
    const res = await bbUploadGameMedia(file)
    form.media = { url: res.url, kind: res.kind, name: res.name, playMode: 'free' }
  } catch (e: any) {
    alert(e?.message || '上传失败')
  } finally {
    uploadingMedia.value = false
  }
}

async function onQuestionMediaFile(q: QuestionForm, file: File) {
  uploadingQuestionMedia.value = { ...uploadingQuestionMedia.value, [q.id]: true }
  try {
    const res = await bbUploadGameMedia(file)
    q.media = { url: res.url, kind: res.kind, name: res.name }
  } catch (e: any) {
    alert(e?.message || '上传失败')
  } finally {
    uploadingQuestionMedia.value = { ...uploadingQuestionMedia.value, [q.id]: false }
  }
}

const MODE_TYPES = ['elim-last', 'first-pick', 'duel', 'survive-tb', 'score-tb']
const isQuizOrScore = computed(() => form.type === 'quiz' || form.type === 'score')
const isMode4or5 = computed(() => form.type === 'survive-tb' || form.type === 'score-tb')
const modeHint = computed(() => {
  switch (form.type) {
    case 'elim-last': return '模式1：所有选手同时收到同一道题并作答。每轮根据设置淘汰「最后作答者」或「第一个答错者」，直到只剩 1 人。'
    case 'first-pick': return '模式2：只检查第一个作答的选手。答对可任选 1 人出局，答错自己出局，直到只剩 1 人。'
    case 'duel': return '模式3：第一轮随机抽取 2 人进行 1v1；之后由上一局胜者选择本轮 PK 的 2 名选手。每轮开始前公示 8 秒；只检查第一个作答者，答对则对方出局，答错自己出局。作答超时无人回答时两人都淘汰（若已是全场最后 2 人则随机判负一人）。'
    case 'survive-tb': return '模式4：每题有限时，限时内可切换答案，结束后锁定。错误和未作答本轮出局（全员错误则无事发生）。基本题用完后进入数字加时题，更接近且不超过目标数字者获胜。'
    case 'score-tb': return '模式5：每题有限时，限时内可切换答案，结束后锁定。正确积 1 分。基本题用完后若唯一最高分则获胜，否则并列最高分者进入数字加时题。'
    case 'lives-build': return '模式6：每位选手初始拥有 N 点生命。每轮给出 1 道数字题，选手用 +1 / +5 等按钮凑出目标数字并提交；答错后数字清零，可立即重试。每轮最后一个未答对的选手失去 1 点生命，生命耗尽出局，最后存活者获胜。'
    case 'race-score': return '模式7：题目逐个放出。每题按答对顺序得分（默认第 1 位 +4、第 2 位 +2、第 3 位 +1），满额后本题结束并结算；其余选手不得分。最先累计达到目标总分的选手获胜。'
    default: return ''
  }
})

const isAdminJudge = computed(() => form.type === 'quiz' && form.winCondition === 'admin_judge')

function onTypeChange() {
  if (form.type === 'quiz') form.winCondition = 'all_correct'
  else if (form.type === 'score') form.winCondition = 'highest_score'
}

function onQtypeChange(q: QuestionForm) {
  if (q.qtype === 'judge' && !q.optionsText.trim()) {
    q.optionsText = '对\n错'
    q.options = ['对', '错']
  }
  if (q.qtype === 'number') q.options = []
  if (q.qtype === 'match' && (!Array.isArray(q.pairs) || q.pairs.length < 2)) {
    q.pairs = [{ left: '', right: '' }, { left: '', right: '' }]
  }
}

function addPair(q: QuestionForm) {
  if (!Array.isArray(q.pairs)) q.pairs = []
  q.pairs.push({ left: '', right: '' })
}

function removePair(q: QuestionForm, index: number) {
  if (!Array.isArray(q.pairs)) return
  q.pairs.splice(index, 1)
}

onMounted(() => {
  if (props.game) {
    form.name = props.game.name
    form.description = props.game.description
    form.rules = props.game.rules || ''
    form.icon = props.game.icon
    form.type = props.game.type
    form.submitMode = (props.game as any).submitMode || 'single'
    form.questionRelease = (props.game as any).questionRelease || ((props.game as any).submitMode === 'batch' ? 'all' : 'sequential')
    form.wrongFeedback = (props.game as any).wrongFeedback || 'none'
    form.wrongHint = (props.game as any).wrongHint || 'wrong_only'
    form.lockOnWrong = !!(props.game as any).lockOnWrong
    form.advanceOnWrong = !!(props.game as any).advanceOnWrong
    form.targetCorrect = (props.game as any).targetCorrect ?? 1
    form.cooldownSeconds = props.game.cooldownSeconds
    form.maxAttempts = props.game.maxAttempts
    form.timeLimit = props.game.timeLimit
    form.scoringRule = props.game.scoringRule
    form.winCondition = props.game.winCondition
    form.eliminateRule = (props.game as any).eliminateRule || 'last'
    form.showSubmissions = (props.game as any).showSubmissions ?? true
    form.answerTimeLimit = (props.game as any).answerTimeLimit ?? 30
    form.basicTimeLimit = (props.game as any).basicTimeLimit ?? 30
    form.tiebreakTimeLimit = (props.game as any).tiebreakTimeLimit ?? 30
    form.lives = (props.game as any).lives ?? 2
    form.raceTarget = (props.game as any).raceTarget ?? 10
    form.racePointsText = Array.isArray((props.game as any).racePoints)
      ? (props.game as any).racePoints.join(',')
      : '4,2,1'
    form.revealTime = (props.game as any).revealTime ?? 5
    form.playerCount = { ...props.game.playerCount }
    form.media = (props.game as any).media || null
    form.questions = props.game.questions.map(q => ({
      ...q,
      qtype: (q as any).qtype || ((q.options && q.options.length) ? 'choice' : 'text'),
      tb: !!(q as any).tb,
      pairs: Array.isArray((q as any).pairs)
        ? (q as any).pairs.map((p: any) => ({ left: p.left || '', right: p.right || '' }))
        : [],
      media: (q as any).media || null,
      optionsText: q.options.join('\n')
    }))
  }
})

function parseOptions(q: QuestionForm) {
  q.options = q.optionsText.split('\n').map(s => s.trim()).filter(Boolean)
}

function parseRacePoints(text: string): number[] {
  const nums = String(text || '')
    .split(/[\s,，、|/]+/)
    .map(s => parseInt(s, 10))
    .filter(n => Number.isFinite(n) && n >= 0)
  return nums.length ? nums : [4, 2, 1]
}

function addQuestion() {
  form.questions.push(createBlankQuestion(form.questions.length))
}

function removeQuestion(idx: number) {
  form.questions.splice(idx, 1)
}

function moveQuestion(idx: number, dir: -1 | 1) {
  const target = idx + dir
  if (target < 0 || target >= form.questions.length) return
  const temp = form.questions[idx]
  form.questions[idx] = form.questions[target]
  form.questions[target] = temp
}

const isValid = computed(() => {
  if (!form.name.trim()) return false
  if (form.questions.length === 0) return false
  if (form.type === 'quiz' && form.winCondition === 'target_correct') {
    if (!form.targetCorrect || form.targetCorrect < 1) return false
  }
  return form.questions.every(q => {
    if (!hasRichContent(q.text)) return false
    if (q.qtype === 'match') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) return false
      if (!q.pairs.every(p => String(p.left).trim() && String(p.right).trim())) return false
      return true
    }
    if (!isAdminJudge.value) {
      if (q.qtype === 'number') {
        if (q.correctAnswer === '' || q.correctAnswer === null || Number.isNaN(Number(q.correctAnswer))) return false
      } else if (!String(q.correctAnswer).trim()) return false
    }
    return true
  })
})

async function save() {
  if (!isValid.value || saving.value) return
  saving.value = true
  try {
    const payload: any = {
      name: form.name,
      description: form.description,
      rules: form.rules,
      icon: form.icon,
      type: form.type,
      questions: form.questions.map(q => ({
        id: q.id,
        text: q.text,
        qtype: q.qtype,
        options: q.options,
        correctAnswer: q.correctAnswer,
        points: q.points,
        tb: !!q.tb,
        pairs: q.qtype === 'match' ? q.pairs : [],
        media: q.media || null
      })),
      submitMode: form.questionRelease === 'sequential' ? 'single' : 'batch',
      questionRelease: form.questionRelease,
      wrongFeedback: form.wrongFeedback,
      wrongHint: form.wrongHint,
      lockOnWrong: form.lockOnWrong,
      advanceOnWrong: form.advanceOnWrong,
      targetCorrect: form.targetCorrect,
      cooldownSeconds: form.cooldownSeconds,
      maxAttempts: form.maxAttempts,
      timeLimit: form.timeLimit,
      scoringRule: form.scoringRule,
      winCondition: form.winCondition,
      eliminateRule: form.eliminateRule,
      showSubmissions: form.showSubmissions,
      answerTimeLimit: form.answerTimeLimit,
      basicTimeLimit: form.basicTimeLimit,
      tiebreakTimeLimit: form.tiebreakTimeLimit,
      lives: form.lives,
      raceTarget: form.raceTarget,
      racePoints: parseRacePoints(form.racePointsText),
      revealTime: form.revealTime,
      playerCount: form.playerCount,
      media: form.media
    }
    if (isEdit.value) {
      await bbUpdateCustomGame(props.game!.id, payload)
    } else {
      await bbCreateCustomGame(payload)
    }
    emit('save')
  } catch (e) {
    console.error(e)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.editor-overlay { position: fixed; inset: 0; background: var(--e-ink-scrim); z-index: 1000; display: flex; justify-content: center; align-items: flex-start; padding: 40px 20px; overflow-y: auto; }
.editor-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; width: 760px; max-width: 100%; }
.editor-header { display: flex; justify-content: space-between; align-items: center; padding: 20px 24px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.editor-header h2 { margin: 0; font-size: 20px; color: var(--e-ink-text); }
.close-btn { background: none; border: none; color: var(--e-ink-muted); font-size: 20px; cursor: pointer; padding: 4px 8px; }
.close-btn:hover { color: var(--e-ink-muted); }
.editor-body { padding: 20px 24px; max-height: 65vh; overflow-y: auto; }
.form-section { margin-bottom: 24px; }
.form-section h3 { font-size: 15px; color: var(--e-ink-text); margin: 0 0 12px 0; font-weight: 600; }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.section-header h3 { margin: 0; }
.form-row { margin-bottom: 12px; }
.form-row label { display: block; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 4px; }
.form-row-inline { display: flex; gap: 16px; }
.form-row-inline .form-row { flex: 1; }
.hint-line { color: var(--e-ink-text); font-size: 12px; margin: 2px 0 8px; line-height: 1.5; }
.media-preview { display: flex; align-items: center; justify-content: space-between; gap: 10px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 8px 12px; font-size: 13px; color: var(--e-ink-text); word-break: break-all; }
.mini-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; padding: 4px 12px; cursor: pointer; font-size: 12px; }
.radio-inline { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--e-ink-text); cursor: pointer; }
.radio-inline input { accent-color: var(--e-ink-text); }
.bb-input { width: 100%; padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 14px; outline: none; box-sizing: border-box; }
.bb-input:focus { border-color: var(--e-ink-text); }
select.bb-input { cursor: pointer; }
textarea.bb-input { resize: vertical; font-family: inherit; }
.icon-picker { display: flex; flex-wrap: wrap; gap: 6px; max-height: 168px; overflow-y: auto; padding: 6px; border: 1px solid var(--e-ink-rule-soft); border-radius: 0; }
.emoji-btn { width: 36px; height: 36px; font-size: 20px; border: 2px solid var(--e-ink-rule-soft); border-radius: 0; background: transparent; cursor: pointer; transition: all 0.15s; }
.emoji-btn:hover { border-color: var(--e-ink-rule); }
.emoji-btn.active { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-primary { border-color: var(--e-ink-text); background: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-xs { padding: 4px 12px; font-size: 12px; border-radius: 0; border: 1px solid var(--e-ink-rule); background: transparent; color: var(--e-ink-text); cursor: pointer; }
.bb-btn-xs:hover { background: var(--e-ink-panel); }
.btn-add { border-color: var(--e-ink-rule); }
.empty-hint { color: var(--e-ink-muted); font-size: 13px; padding: 12px 0; }
.question-card { border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 12px; margin-bottom: 12px; background: var(--e-ink-panel); }
.match-editor { display: flex; flex-direction: column; gap: 8px; }
.match-edit-row { display: flex; align-items: center; gap: 8px; }
.match-edit-row .bb-input { flex: 1; min-width: 0; }
.match-arrow { color: var(--e-ink-text); flex-shrink: 0; }
.question-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.q-num { font-size: 13px; font-weight: 700; color: var(--e-ink-text); }
.q-actions { display: flex; gap: 4px; }
.q-btn { width: 24px; height: 24px; border: 1px solid var(--e-ink-rule); border-radius: 0; background: transparent; color: var(--e-ink-muted); cursor: pointer; font-size: 12px; display: flex; align-items: center; justify-content: center; }
.q-btn:hover { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.q-btn-del:hover { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.editor-footer { display: flex; justify-content: flex-end; gap: 12px; padding: 16px 24px; border-top: 1px solid var(--e-ink-rule-soft); }
</style>
