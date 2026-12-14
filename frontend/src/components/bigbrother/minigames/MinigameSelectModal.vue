<template>
  <Teleport to="body">
    <Transition name="mgs-fade">
      <div v-if="open" class="mgs-overlay" @click.self="close">
        <div class="mgs-modal">
          <div class="mgs-header">
            <div class="mgs-header-left">
              <span class="mgs-header-icon"><BBIcon name="game" /></span>
              <h3>{{ title }}</h3>
            </div>
            <button class="mgs-close" @click="close" aria-label="关闭">✕</button>
          </div>
          <div class="mgs-body">
            <template v-if="!pendingGame">
              <MinigameSelector :selectedId="null" :showTitle="false" @select="onSelect" />
            </template>
            <div v-else class="mgs-options">
              <div class="opt-title">
                <BBIcon :name="pendingGame.icon" /> {{ pendingGame.name }} · 配置
              </div>

              <!-- 拼图：上传 1:1 图片 -->
              <template v-if="pendingGame.id === 'jigsaw'">
                <p class="opt-hint">上传一张 1:1（正方形）的图片，系统会切成 5×5 共 25 片。建议图片清晰、方形。</p>
                <div v-if="uploadingImage" class="opt-loading">图片上传中…</div>
                <div v-else-if="options.imageUrl" class="opt-preview">
                  <img :src="previewUrl" alt="拼图预览" />
                  <BBUploadBox accept="image/*" icon="🖼️" label="重新上传" @file="onImageFile" />
                </div>
                <BBUploadBox v-else accept="image/*" icon="🖼️" label="点击或拖拽上传 1:1 图片" hint="支持 JPG / PNG" @file="onImageFile" />
                <p v-if="uploadError" class="opt-error">{{ uploadError }}</p>
              </template>

              <!-- 描述猜谜：M / N / K 配置 + 自定义题目模板 -->
              <template v-if="pendingGame.id === 'describe-guess'">
                <p class="opt-hint">每题呈 M 条描述，每条间隔 K 秒放出；选手任意时刻可作答（每题 1 次）。第 1 条后答对得 M+1 分，之后每多一条 -1 分。每题结束后公示得分分布（不公布具体选手），共 N 题，总分高者胜。</p>
                <div class="opt-row">
                  <label class="opt-label">每题描述数 M
                    <input v-model.number="options.clueCount" type="number" min="1" max="10" class="opt-number" />
                  </label>
                  <label class="opt-label">题目数 N
                    <input v-model.number="options.questionCount" type="number" min="1" max="30" class="opt-number" />
                  </label>
                  <label class="opt-label">放送间隔 K（秒）
                    <input v-model.number="options.interval" type="number" min="3" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">得分公示时长（秒）
                    <input v-model.number="options.revealTime" type="number" min="0" max="60" class="opt-number" />
                  </label>
                </div>
                <label class="opt-label">题目模板（每行一道题：答案|描述1|描述2|…）
                  <textarea v-model="options.questionsText" class="opt-textarea" rows="6"
                    placeholder="示例：&#10;太阳|它是一颗恒星|它从东方升起&#10;熊猫|它是中国国宝|它爱吃竹子"></textarea>
                </label>
                <p class="opt-hint">题目内容完全自定义；未填写时使用占位模板。</p>
              </template>

              <!-- Stay or Fold：时长 / 分值 / 散点数量 / 正确答案 -->
              <template v-if="pendingGame.id === 'stay-or-fold'">
                <p class="opt-hint">展示 emoji 散点图 → 估算目标数量 → 公布各自估算 → 决定 Stay/Fold → 公布正确数量并结算。每轮 Stay 中最接近者 +1 分，最远者淘汰；先到目标分者胜。</p>
                <div class="opt-row">
                  <label class="opt-label">展示时长(秒)
                    <input v-model.number="options.showDuration" type="number" min="3" max="60" class="opt-number" />
                  </label>
                  <label class="opt-label">估算时长(秒)
                    <input v-model.number="options.answerWindow" type="number" min="5" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">决策时长(秒)
                    <input v-model.number="options.decisionWindow" type="number" min="5" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">目标分
                    <input v-model.number="options.targetPoints" type="number" min="1" max="10" class="opt-number" />
                  </label>
                  <label class="opt-label">散点数量
                    <input v-model.number="options.gridSize" type="number" min="100" max="1600" class="opt-number" />
                  </label>
                </div>
                <label class="opt-label">每轮正确答案（目标 emoji 个数，按行或逗号分隔；留空则随机）
                  <textarea v-model="options.correctCountsText" class="opt-textarea" rows="3"
                    placeholder="例如：&#10;7&#10;5&#10;9"></textarea>
                </label>
              </template>

              <!-- 抓小三：选点时长 / 每回合时长 -->
              <template v-if="pendingGame.id === 'catch-mistress'">
                <p class="opt-hint">40 个藏身地点，每位选手秘密选择 1 个；随机顺序逐一揭开，被揭中者淘汰，躲到最后的人获胜。选手可以揭开自己的藏身处；若某次揭开导致所有剩余选手全部淘汰，则揭开该地点的选手获胜（即使他自己也被淘汰）。</p>
                <div class="opt-row">
                  <label class="opt-label">选点时长(秒)
                    <input v-model.number="options.hideTime" type="number" min="5" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">每次揭开限时(秒)
                    <input v-model.number="options.turnTime" type="number" min="5" max="120" class="opt-number" />
                  </label>
                </div>
              </template>

              <!-- 少数决：自定义题库（每轮一道题 + 两个选项） -->
              <template v-if="pendingGame.id === 'minority'">
                <p class="opt-hint">每轮限时 15 秒，选手在两道选项中选择一个；多数方与未作答者出局，存活到最后者胜。以下题库按顺序作为每一轮的题目；留空则使用内置题库。</p>
                <div class="opt-questions">
                  <div v-for="(q, i) in options.questions" :key="i" class="opt-question-row">
                    <div class="opt-question-head">
                      <span class="opt-question-no">第 {{ i + 1 }} 轮</span>
                      <button class="opt-remove" type="button" @click="removeMinorityQuestion(i)">删除</button>
                    </div>
                    <input v-model="q.text" class="opt-input" placeholder="问题，如：你更喜欢猫还是狗？" />
                    <div class="opt-question-options">
                      <input v-model="q.optionA" class="opt-input" placeholder="选项 A，如：猫" />
                      <input v-model="q.optionB" class="opt-input" placeholder="选项 B，如：狗" />
                    </div>
                  </div>
                  <button class="opt-add" type="button" @click="addMinorityQuestion">+ 添加一轮题目</button>
                </div>
              </template>

              <!-- 德国心脏病：目标分 / 每轮牌数 / 节奏 -->
              <template v-if="pendingGame.id === 'german-heart'">
                <p class="opt-hint">每轮桌面翻出一组水果牌。恰好出现 5 个相同水果时，最快抢铃者 +1 分；没有 5 个相同水果时抢铃，每次 -3 分且下一轮禁抢（每人每轮仅可抢一次）。先到目标分者胜；或只剩一人得分为正数时获胜。</p>
                <div class="opt-row">
                  <label class="opt-label">目标分
                    <input v-model.number="options.targetPoints" type="number" min="1" max="20" class="opt-number" />
                  </label>
                  <label class="opt-label">每轮限时(秒)
                    <input v-model.number="options.roundTime" type="number" min="2" max="20" class="opt-number" />
                  </label>
                  <label class="opt-label">结算展示(秒)
                    <input v-model.number="options.revealTime" type="number" min="1" max="10" class="opt-number" />
                  </label>
                  <label class="opt-label">每轮牌数
                    <input v-model.number="options.cardCount" type="number" min="8" max="20" class="opt-number" />
                  </label>
                </div>
              </template>

              <!-- 毒酒：分配时长 / 转盘时长 / 结算展示 -->
              <template v-if="pendingGame.id === 'poison-drink'">
                <p class="opt-hint">每位玩家 3 点生命。开局先按随机顺序自由选座，座位固定后随机产生庄家。每轮庄家为所有存活玩家分配酒杯（毒酒位置仅庄家可见）；非庄家从庄家下一位开始按顺时针依次选择转盘旋转 0 / 1 / 2 格，选择即时公开并转动转盘，最后统一结算。喝到毒酒 -1 生命，最后存活者获胜。</p>
                <div class="opt-row">
                  <label class="opt-label">每人选座时长（秒）
                    <input v-model.number="options.seatTime" type="number" min="5" max="300" class="opt-number" />
                  </label>
                  <label class="opt-label">庄家分配时长（秒）
                    <input v-model.number="options.assignTime" type="number" min="10" max="600" class="opt-number" />
                  </label>
                  <label class="opt-label">转盘选择时长（秒）
                    <input v-model.number="options.rotateTime" type="number" min="5" max="600" class="opt-number" />
                  </label>
                  <label class="opt-label">结算展示时长（秒）
                    <input v-model.number="options.revealTime" type="number" min="2" max="60" class="opt-number" />
                  </label>
                </div>
              </template>

              <!-- 数字占卜术：轮数 / 每轮时长 / 结算展示 -->
              <template v-if="pendingGame.id === 'number-divination'">
                <p class="opt-hint">每人持有数字 1–10，每轮同时打出 1 个未使用过的数字。未重复的数字获得该数字分数，其中最大的数字双倍；重复数字中重复次数最多者，其所有玩家扣除该数字分数。共 N 轮，最终最高分且不并列者获胜。</p>
                <div class="opt-row">
                  <label class="opt-label">轮数
                    <input v-model.number="options.roundCount" type="number" min="1" max="10" class="opt-number" />
                  </label>
                  <label class="opt-label">每轮限时(秒)
                    <input v-model.number="options.roundTime" type="number" min="5" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">结算展示(秒)
                    <input v-model.number="options.revealTime" type="number" min="2" max="30" class="opt-number" />
                  </label>
                </div>
              </template>

              <!-- 弹珠得分：地图区域 / 两种模式 / 节奏 -->
              <template v-if="pendingGame.id === 'marble-score'">
                <p class="opt-hint">每局开始随机生成一张由若干不规则区域组成的地图，每个区域有固定分值，本局内不变。方向箭头左右摆动、蓄力条上下起伏，两者周期与幅度都随机且不同；选手点击发射后按落点所在区域计分。</p>
                <div class="opt-row">
                  <label class="opt-label">比赛模式
                    <select v-model="options.mode" class="opt-number" style="min-width: 260px">
                      <option value="elimination">淘汰模式 · 每轮最低分淘汰 1 人</option>
                      <option value="single">单轮模式 · 随机顺序，最高分获胜</option>
                      <option value="points-all">多轮积分 · 每轮同时发射</option>
                      <option value="points-turn">多轮积分 · 逐个人轮流发射</option>
                      <option value="pk">随机 PK · 低分淘汰，胜者选下一组</option>
                    </select>
                  </label>
                  <label class="opt-label">每次发射时限(秒)
                    <input v-model.number="options.aimTime" type="number" min="5" max="60" class="opt-number" />
                  </label>
                  <label class="opt-label">结算展示(秒)
                    <input v-model.number="options.resultTime" type="number" min="1" max="15" class="opt-number" />
                  </label>
                  <label class="opt-label">区域数量
                    <input v-model.number="options.cellCount" type="number" min="3" class="opt-number" />
                  </label>
                  <label v-if="options.mode === 'points-all' || options.mode === 'points-turn'" class="opt-label">积分轮数
                    <input v-model.number="options.roundCount" type="number" min="1" max="99" class="opt-number" />
                  </label>
                  <label v-if="options.mode === 'pk'" class="opt-label">选择对决时限(秒)
                    <input v-model.number="options.pickTime" type="number" min="5" max="180" class="opt-number" />
                  </label>
                </div>
                <p class="opt-hint">淘汰模式：每轮所有存活选手同时发射一次，最低分淘汰 1 人，直到剩最后一人。单轮模式：随机顺序轮流发射，每人仅 1 次机会，最高分获胜。多轮积分：进行若干轮，累计得分最高者获胜；「同时发射」每轮全员一起投，「轮流发射」每轮按随机顺序逐个投。随机 PK：先随机 2 人 PK，低分者淘汰；胜者从场上剩余选手中选择 2 人进行下一场，直到剩最后 1 人。区域数量至少 3 个，不设上限；各区随机分数互不相同，区域越小越容易出高分，出发区固定 0 分，四周出界区也计 0 分。</p>
              </template>

              <!-- 藏否决权牌寻宝赛：藏牌 / 回合 / 翻找次数 -->
              <template v-if="pendingGame.id === 'hide-and-go-veto'">
                <p class="opt-hint">每位选手秘密选择一个藏点，藏好写有自己名字的否决权卡；随后按随机顺序轮流进屋翻找。翻出谁的卡，谁立即淘汰；同一藏点可藏多张卡，一次全部翻出。最后一张没被找到的卡的主人获胜。允许翻自己的藏点，若因此导致全员出局，翻找者获胜。</p>
                <div class="opt-row">
                  <label class="opt-label">藏牌时长(秒)
                    <input v-model.number="options.hideTime" type="number" min="10" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">每回合时限(秒)
                    <input v-model.number="options.turnTime" type="number" min="5" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">每回合翻找次数
                    <select v-model.number="options.searchesPerTurn" class="opt-number">
                      <option :value="1">1 次</option>
                      <option :value="2">2 次</option>
                      <option :value="3">3 次</option>
                    </select>
                  </label>
                </div>
                <p class="opt-hint">默认每回合 1 次，先手更公平；选 2–3 次会缩短对局，但先手优势更明显。开放房间数会按参赛人数自动调整（2–6 间）。</p>
              </template>

              <!-- OTEV 抢座问答赛：公共牌池 / 查看与拿牌 / 提交揭晓 -->
              <template v-if="pendingGame.id === 'otev'">
                <p class="opt-hint">
                  所有玩家共享一个公共牌池：查看是私有的、非独占的，可以多人同时看同一张；拿走是独占的，先到先得。
                  每题答案是 1 人或 2 人；单人答案必须拿“只有这个人”的牌，双人答案必须拿“同时有这两个人”的牌。
                  提交后统一揭晓：第一个答错者淘汰；如果前 N−1 人都正确，最后提交者淘汰。
                  超时未提交会自动携带最近查看过的牌；从未查看则随机带走一张，不会卡住本轮。
                </p>
                <div class="opt-row">
                  <label class="opt-label">OTEV 唱歌(秒)
                    <input v-model.number="options.riddleTime" type="number" min="3" max="20" class="opt-number" />
                  </label>
                  <label class="opt-label">公共翻找(秒)
                    <input v-model.number="options.searchTime" type="number" min="15" max="120" class="opt-number" />
                  </label>
                  <label class="opt-label">揭晓间隔(秒/人)
                    <input v-model.number="options.revealStepTime" type="number" min="0.6" max="3" step="0.1" class="opt-number" />
                  </label>
                  <label class="opt-label">结算展示(秒)
                    <input v-model.number="options.resultTime" type="number" min="2" max="15" class="opt-number" />
                  </label>
                  <label class="opt-label">总牌数(0=自动)
                    <input v-model.number="options.cardCount" type="number" min="0" max="48" class="opt-number" />
                  </label>
                </div>
                <p class="opt-hint">自动牌数 = 存活人数张正确牌 + 约 1.5N 张干扰牌；正确牌数量始终等于当前存活人数。</p>

                <div class="opt-row">
                  <label class="opt-label">题目来源
                    <select v-model="options.questionMode" class="opt-number" style="min-width: 250px">
                      <option value="auto">自动（本季淘汰/提名/角色数据）</option>
                      <option value="custom">自定义</option>
                    </select>
                  </label>
                  <label class="opt-label">泥浆主题
                    <select v-model="options.theme" class="opt-number">
                      <option value="random">随机</option>
                      <option value="mud">泥浆</option>
                      <option value="foam">泡沫</option>
                      <option value="ruins">废墟</option>
                    </select>
                  </label>
                  <label class="opt-label">OTEV 形象
                    <select v-model="options.otveAvatar" class="opt-number">
                      <option value="🐐">山羊</option>
                      <option value="🦎">变色龙</option>
                      <option value="🐷">猪</option>
                      <option value="👽">外星人</option>
                      <option value="🕊️">鸽子</option>
                    </select>
                  </label>
                </div>

                <template v-if="options.questionMode === 'custom'">
                  <label class="opt-label">自定义题目（每行：答案|线索1|线索2；两人答案用 + 连接）
                    <textarea v-model="options.questionsText" class="opt-textarea" rows="6"
                      placeholder="示例：&#10;小明|第 3 周我被 7 票淘汰|我进了陪审团&#10;小明+小红|第 4 周我们两人一起被提名|HOH 是阿力"></textarea>
                  </label>
                  <p class="opt-hint">答案必须是 1 个或 2 个房客姓名；超过 2 人、线索为空、线索中直接出现答案名字的行会被过滤。</p>
                </template>
                <p v-else class="opt-hint">自动模式会读取本季淘汰、提名、HOH、否决权、贫民屋等记录；数据不足时使用示例题兜底，建议重要比赛使用自定义题目。</p>

                <div class="opt-block">
                  <div class="opt-subtitle">OTEV 之歌（可选）</div>
                  <p class="opt-hint">上传后会在 OTEV 唱歌阶段播放；不传也能正常游玩。</p>
                  <div v-if="options.audioUrl" class="opt-media-preview">
                    <span><BBIcon name="music" /> {{ options.audioName || options.audioUrl }}</span>
                    <button class="opt-remove" type="button" @click="removeAudio">移除</button>
                  </div>
                  <BBUploadBox v-else accept="audio/*" icon="🎵" label="点击或拖拽上传 OTEV 之歌"
                    hint="支持 MP3 / WAV / OGG 等" :busy="uploadingAudio" @file="onAudioFile" />
                  <p v-if="audioError" class="opt-error">{{ audioError }}</p>
                </div>
              </template>

              <!-- 规则说明：所有游戏通用，选手准备页展示 -->
              <div class="opt-block">
                <label class="opt-label">比赛规则说明（选手准备页展示）
                  <textarea v-model="options.rules" class="opt-textarea" rows="4"
                    placeholder="填写本场比赛的规则说明，选手在准备页面可见；留空则不展示。"></textarea>
                </label>
                <p class="opt-hint">默认已填入游戏描述，管理员可在此补充或修改本场规则。</p>
              </div>

              <!-- 限时设置：所有游戏通用，可选无限时 -->
              <div class="opt-block">
                <label class="opt-check">
                  <input type="checkbox" v-model="options.noTimeLimit" />
                  <span>无限时</span>
                </label>
                <label v-if="!options.noTimeLimit" class="opt-label">限时（秒）
                  <input v-model.number="options.timeLimit" type="number" min="5" max="7200" class="opt-number" />
                </label>
                <p class="opt-hint">未勾选无限时时，到达限时后自动结算。</p>
              </div>

              <div class="opt-actions">
                <button class="opt-btn" @click="pendingGame = null">返回</button>
                <button class="opt-btn opt-primary" :disabled="!canConfirm" @click="confirmOptions">确定并创建</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import MinigameSelector from './MinigameSelector.vue'
import BBUploadBox from '../BBUploadBox.vue'
import { bbUploadGameImage, bbUploadGameMedia } from '../../../services/bbApi'
import type { MinigameDef } from '../../../types/bigbrother'

withDefaults(defineProps<{ open: boolean; title?: string }>(), {
  title: '选择小游戏'
})
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'select', id: string, options?: Record<string, any>): void
}>()

const pendingGame = ref<MinigameDef | null>(null)
const options = reactive<Record<string, any>>({})
const uploadingImage = ref(false)
const uploadError = ref('')
const uploadingAudio = ref(false)
const audioError = ref('')

const previewUrl = computed(() => {
  const u = options.imageUrl as string
  if (!u) return ''
  if (/^https?:\/\//.test(u)) return u
  const base = ((import.meta as any).env?.VITE_API_BASE || '').replace(/\/$/, '') || '/api'
  const root = base.replace(/\/api$/, '')
  return `${root}${u.startsWith('/') ? '' : '/'}${u}`
})

const canConfirm = computed(() => {
  if (!pendingGame.value) return false
  if (pendingGame.value.id === 'jigsaw') return !uploadingImage.value && !!options.imageUrl
  if (pendingGame.value.id === 'otev') {
    if (uploadingAudio.value) return false
    if (options.questionMode === 'custom') return parseOtevQuestions(options.questionsText).length > 0
    return true
  }
  return true
})

function close() {
  emit('update:open', false)
}

function onSelect(id: string, game?: MinigameDef) {
  if (game) {
    pendingGame.value = game
    options.imageUrl = ''
    options.rules = (game as any).rules || game.description || ''
    options.timeLimit = (game as any).duration || 120
    options.noTimeLimit = false
    options.clueCount = 5
    options.questionCount = 7
    options.interval = 15
    options.showDuration = 8
    options.answerWindow = 25
    options.decisionWindow = 15
    options.targetPoints = game.id === 'german-heart' ? 5 : 3
    options.roundTime = 5
    options.revealTime = 2
    options.cardCount = 10
    options.gridSize = 400
    options.hideTime = 30
    options.turnTime = 20
    options.seatTime = 30
    options.assignTime = 90
    options.rotateTime = 60
    options.mode = 'elimination'
    options.aimTime = 12
    options.resultTime = 4
    options.cellCount = 10
    options.roundCount = 5
    options.pickTime = 15
    options.questions = [{ text: '', optionA: '', optionB: '' }]
    if (game.id === 'describe-guess') {
      options.revealTime = 8
    }
    if (game.id === 'number-divination') {
      options.roundCount = 10
      options.roundTime = 15
      options.revealTime = 5
    }
    if (game.id === 'poison-drink') {
      options.revealTime = 8
    }
    if (game.id === 'hide-and-go-veto') {
      options.hideTime = 40
      options.turnTime = 20
      options.searchesPerTurn = 1
    }
    if (game.id === 'otev') {
      options.riddleTime = 5
      options.searchTime = 35
      options.revealStepTime = 1.2
      options.resultTime = 4
      options.cardCount = 0
      options.questionMode = 'auto'
      options.questionsText = ''
      options.theme = 'random'
      options.otveAvatar = '🐐'
      options.audioUrl = ''
      options.audioName = ''
      options.timeLimit = 1200
    }
    uploadError.value = ''
    audioError.value = ''
    return
  }
  emit('select', id)
  close()
}

async function onImageFile(file: File) {
  uploadingImage.value = true
  uploadError.value = ''
  try {
    const res = await bbUploadGameImage(file)
    options.imageUrl = res.url
  } catch (err: any) {
    uploadError.value = err?.message || '上传失败'
  } finally {
    uploadingImage.value = false
  }
}

async function onAudioFile(file: File) {
  uploadingAudio.value = true
  audioError.value = ''
  try {
    const res = await bbUploadGameMedia(file)
    options.audioUrl = res.url
    options.audioName = res.name || ''
  } catch (err: any) {
    audioError.value = err?.message || '上传失败'
  } finally {
    uploadingAudio.value = false
  }
}

function removeAudio() {
  options.audioUrl = ''
  options.audioName = ''
  audioError.value = ''
}

function confirmOptions() {
  if (!pendingGame.value || !canConfirm.value) return
  const payload: Record<string, any> = { ...options }
  if (payload.noTimeLimit) payload.timeLimit = 0
  delete payload.noTimeLimit
  if (pendingGame.value.id === 'otev') {
    if (payload.questionMode === 'custom') {
      payload.questions = parseOtevQuestions(payload.questionsText)
    } else {
      delete payload.questions
    }
    delete payload.questionsText
  }
  if (pendingGame.value.id === 'describe-guess') {
    const qs = parseQuestions(payload.questionsText)
    if (qs.length) payload.questions = qs
    delete payload.questionsText
  }
  if (pendingGame.value.id === 'stay-or-fold') {
    const counts = parseCounts(payload.correctCountsText)
    if (counts.length) payload.correctCounts = counts
    delete payload.correctCountsText
  }
  if (pendingGame.value.id === 'minority') {
    const qs = parseMinorityQuestions(payload.questions)
    if (qs.length) payload.questions = qs
    else delete payload.questions
  }
  emit('select', pendingGame.value.id, payload)
  pendingGame.value = null
  close()
}

// 解析题目模板：每行“答案|描述1|描述2…”
function parseQuestions(text: string): { answer: string; clues: string[] }[] {
  if (!text) return []
  return String(text).split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const parts = line.split(/[|｜]/).map(s => s.trim())
    const answer = parts.shift() || ''
    return { answer, clues: parts.filter(Boolean) }
  }).filter(q => q.answer && q.clues.length)
}

// 解析 OTEV 题目：每行“答案|线索1|线索2…”，答案可为 1 人或 2 人（用 + 连接）
function parseOtevQuestions(text: string): { answers: string[]; clues: string[] }[] {
  if (!text) return []
  return String(text).split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const parts = line.split(/[|｜]/).map(s => s.trim())
    const rawAnswer = parts.shift() || ''
    const answers = Array.from(new Set(
      rawAnswer.split(/[+＋、,&，]/).map(s => s.trim()).filter(Boolean)
    )).slice(0, 2)
    const clues = parts.filter(Boolean)
    const clueText = clues.join(' ')
    if (answers.some(a => clueText.includes(a))) return null
    return { answers, clues }
  }).filter(q => q && q.answers.length > 0 && q.clues.length > 0) as { answers: string[]; clues: string[] }[]
}

function parseCounts(text: string): number[] {
  if (!text) return []
  return String(text).split(/[\s,，、]+/).map(s => parseInt(s, 10)).filter(n => Number.isFinite(n) && n >= 0)
}

function addMinorityQuestion() {
  if (!Array.isArray(options.questions)) options.questions = []
  options.questions.push({ text: '', optionA: '', optionB: '' })
}

function removeMinorityQuestion(index: number) {
  if (!Array.isArray(options.questions)) return
  options.questions.splice(index, 1)
}

// 解析少数决题库：过滤掉问题或任一选项为空的行
function parseMinorityQuestions(raw: any): { text: string; options: [string, string] }[] {
  if (!Array.isArray(raw)) return []
  return raw.map(q => {
    const text = String(q?.text || '').trim()
    const a = String(q?.optionA || '').trim()
    const b = String(q?.optionB || '').trim()
    if (!text || !a || !b) return null
    return { text, options: [a, b] as [string, string] }
  }).filter(Boolean) as { text: string; options: [string, string] }[]
}
</script>

<style scoped>
.mgs-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--e-ink-scrim);
}

.mgs-modal {
  width: min(1040px, 94vw);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  overflow: hidden;
}

.mgs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 28px;
  border-bottom: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper);
  flex-shrink: 0;
}

.mgs-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.mgs-header-icon {
  font-size: 22px;
  line-height: 1;
}

.mgs-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--e-ink-text);
  letter-spacing: 0.3px;
}

.mgs-close {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper-tint);
  color: var(--e-ink-muted);
  font-size: 15px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.mgs-close:hover {
  background: var(--e-ink-panel);
  border-color: var(--e-ink-rule);
  color: var(--e-ink-muted);
}

.mgs-body {
  padding: 24px 28px 30px;
  overflow-y: auto;
  flex: 1;
}

.mgs-body::-webkit-scrollbar {
  width: 8px;
}
.mgs-body::-webkit-scrollbar-track {
  background: transparent;
}
.mgs-body::-webkit-scrollbar-thumb {
  background: var(--e-ink-panel);
  border-radius: 0;
}
.mgs-body::-webkit-scrollbar-thumb:hover {
  background: var(--e-ink-panel);
}

.mgs-fade-enter-active,
.mgs-fade-leave-active {
  transition: opacity 0.18s ease;
}
.mgs-fade-enter-from,
.mgs-fade-leave-to {
  opacity: 0;
}

.mgs-options { display: flex; flex-direction: column; gap: 14px; max-width: 560px; margin: 0 auto; }
.opt-title { font-size: 16px; font-weight: 700; color: var(--e-ink-text); }
.opt-hint { font-size: 13px; color: var(--e-ink-muted); line-height: 1.6; margin: 0; }
.opt-file { color: var(--e-ink-text); font-size: 13px; }
.opt-loading { color: var(--e-ink-text); font-size: 13px; }
.opt-error { color: var(--e-ink-text); font-size: 13px; margin: 0; }
.opt-preview { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.opt-preview img { width: 220px; height: 220px; object-fit: cover; border-radius: 0; border: 1px solid var(--e-ink-rule); }
.opt-reupload { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 6px 14px; border-radius: 0; cursor: pointer; }
.opt-label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--e-ink-muted); }
.opt-block { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.opt-check { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--e-ink-text); cursor: pointer; user-select: none; }
.opt-check input { width: 16px; height: 16px; accent-color: var(--e-ink-text); }
.opt-subtitle { font-size: 13px; color: var(--e-ink-muted); font-weight: 600; }
.opt-media-preview { display: flex; align-items: center; justify-content: space-between; gap: 10px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 8px 12px; font-size: 13px; color: var(--e-ink-text); word-break: break-all; }
.opt-radio-row { display: flex; gap: 18px; flex-wrap: wrap; }
.opt-row { display: flex; flex-wrap: wrap; gap: 16px; }
.opt-number { width: 140px; max-width: 100%; padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); }
.opt-textarea { width: 100%; padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-family: inherit; font-size: 13px; resize: vertical; box-sizing: border-box; }
.opt-questions { display: flex; flex-direction: column; gap: 10px; max-height: 320px; overflow-y: auto; padding-right: 4px; }
.opt-question-row { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; }
.opt-question-head { display: flex; align-items: center; justify-content: space-between; }
.opt-question-no { font-size: 12px; color: var(--e-ink-text); font-weight: 600; }
.opt-question-options { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.opt-input { width: 100%; padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-family: inherit; font-size: 13px; box-sizing: border-box; }
.opt-input:focus { outline: none; border-color: var(--e-ink-text); }
.opt-remove { background: transparent; border: none; color: var(--e-ink-muted); font-size: 12px; cursor: pointer; padding: 2px 6px; }
.opt-remove:hover { text-decoration: underline; }
.opt-add { align-self: flex-start; background: transparent; border: 1px dashed var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 16px; border-radius: 0; cursor: pointer; font-size: 13px; }
.opt-add:hover { background: var(--e-ink-paper-tint); }
.opt-actions { display: flex; gap: 12px; margin-top: 8px; }
.opt-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 20px; border-radius: 0; cursor: pointer; }
.opt-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.opt-primary { border-color: var(--e-ink-rule); background: var(--e-ink-panel); }

@media (max-width: 640px) {
  .mgs-overlay { padding: 0; }
  .mgs-modal {
    width: 100vw;
    max-height: 100vh;
    height: 100vh;
    border-radius: 0;
    border: none;
  }
  .mgs-header { padding: 16px 18px; }
  .mgs-body { padding: 18px; }
}
</style>
