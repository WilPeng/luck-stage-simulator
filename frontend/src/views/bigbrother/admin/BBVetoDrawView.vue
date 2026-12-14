<template>
  <div class="bb-veto-draw wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>否决权参与者抽选</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ $route.params.round }}周</span>
        </div>
      </div>
      <div class="wb-page-tools">
        <button v-if="veto?.winnerId" class="bb-btn bb-btn-danger header-undo" @click="undoVetoCompetition"><BBIcon name="back" /> 撤销 POV 产生</button>
      </div>
    </header>

    <div v-if="twistInfo?.isNoPendantChallenge" class="twist-info-bar">
      <span class="twist-item no-pendant"><BBIcon name="warning" /> 无护符挑战：本轮跳过否决权，无人持有否决权</span>
    </div>

    <div v-else class="veto-draw-workspace">
      <section class="veto-draw-overview wb-panel">
        <h2>{{ veto?.winnerId ? '胜者已确定' : !veto?.participants?.length ? '抽取参赛者' : !allPicksDone ? '等待房客自选' : '可以开始竞争' }}</h2>
        <p v-if="!veto?.participants?.length">先凑齐参赛名单，再开始比赛。</p>
      </section>
      <div class="wb-lanes wb-draw-state">
        <div v-if="veto?.winnerId" class="veto-winner-banner">
          <span class="banner-icon"><BBIcon name="shield" /></span>
          <div class="banner-text">
            <div class="banner-title">{{ veto.winnerName }} 赢得否决权！</div>
            <div class="banner-sub">{{ veto.used ? '已使用否决权' : '尚未使用（进入否决权会议阶段后可救人或跳过）' }}</div>
          </div>
        </div>

        <!-- 当前状态 -->
        <div v-if="veto" class="veto-card" :class="{ drawn: veto.participants?.length > 0 }">
          <div class="veto-icon"><BBIcon name="game" /></div>
          <div class="veto-info">
            <div class="veto-label">否决权抽选状态</div>
            <div v-if="veto.participants && veto.participants.length > 0" class="veto-participants">
              <div class="veto-subtitle">
                已抽取 {{ veto.participants.length }} 名参与者
                <span v-if="veto.winnerId" class="has-winner">（已有获胜者）</span>
              </div>
              <div class="participant-list">
                <span v-for="p in veto.participants" :key="p.playerId" class="participant-tag"
                  :class="{
                    winner: p.playerId === veto.winnerId,
                    hoh: p.playerId === hohId,
                    nominee: nomineeIds.includes(p.playerId),
                    picked: p.source === 'picked'
                  }">
                  <BBAvatar :name="p.playerName" :avatar="p.avatar" size="sm" />
                  {{ p.playerName }}
                  <span v-if="p.playerId === hohId" class="role-badge hoh-badge">HOH</span>
                  <span v-if="nomineeIds.includes(p.playerId)" class="role-badge nominee-badge">提名</span>
                  <span v-if="p.playerId === veto.winnerId" class="role-badge winner-badge"><BBIcon name="trophy" /></span>
                  <span v-if="p.source === 'drawn'" class="role-badge random-badge">抽中</span>
                  <span v-if="p.source === 'default' && p.playerId !== hohId && !nomineeIds.includes(p.playerId)" class="role-badge default-badge">必定</span>
                  <span v-if="p.source === 'picked'" class="role-badge picked-badge">
                    自选 <small>({{ getPickerName(p.pickedBy) }})</small>
                  </span>
                </span>
              </div>
            </div>
            <div v-else class="no-draw">
              <p>尚未抽取参与者，请点击下方按钮抽取</p>
            </div>
          </div>
        </div>
      </div>
      <div v-if="canPick.length > 0" class="pick-section wb-panel">
        <h3>房客自选</h3>
        <p class="pick-hint">以下被抽中的HOH/提名者可从其他房客中各选1人加入POV：</p>
        <div v-for="picker in canPick" :key="picker.playerId" class="pick-row">
          <div class="pick-row-header">
            <span class="picker-name">{{ picker.playerName }}</span>
            <span class="picker-role" :class="picker.role === 'hoh' ? 'hoh' : 'nominee'">
              {{ picker.role === 'hoh' ? 'HOH' : '提名者' }}
            </span>
            <span v-if="pickedByMap[picker.playerId]" class="pick-done-badge">
              已选择: {{ getPlayerName(pickedByMap[picker.playerId]) }}
            </span>
          </div>
          <div class="pick-row-actions">
            <select v-model="pickSelections[picker.playerId]" class="pick-select">
              <option value="">-- 请选择 --</option>
              <option v-for="opt in getAvailableOptions(picker.playerId)" :key="opt.playerId" :value="opt.playerId">
                {{ opt.playerName }}
              </option>
            </select>
            <button
              class="bb-btn bb-btn-pick"
              :disabled="!pickSelections[picker.playerId] || pickingMap[picker.playerId]"
              @click="confirmPick(picker.playerId)"
            >
              {{ pickingMap[picker.playerId] ? '确认中...' : '确认自选' }}
            </button>
          </div>
        </div>
      </div>
      <div class="action-section wb-panel">
        <h3>操作</h3>
        <div class="action-buttons">
          <button class="bb-btn bb-btn-draw" @click="drawParticipants" :disabled="drawing">
            <span v-if="drawing" class="drawing-spin"><BBIcon name="game" /></span>
            <span v-else><BBIcon name="game" /></span>
            {{ drawing ? '抽取中...' : veto?.participants?.length ? '重新抽取参与者' : '抽取参与者' }}
          </button>
          <button
            v-if="veto?.participants?.length && !veto?.winnerId && allPicksDone"
            class="bb-btn bb-btn-minigame"
            @click="showMinigameModal = true"
          >
            <BBIcon name="game" /> 小游戏竞争
          </button>
          <button
            v-if="veto?.participants?.length && !veto?.winnerId && allPicksDone"
            class="bb-btn bb-btn-compete"
            @click="runCompetition"
            :disabled="competing"
          >
            <BBIcon name="trophy" /> 随机否决权
          </button>
        </div>
        <!-- 小游戏房间状态 -->
        <div v-if="activeRoom" class="room-status" :class="activeRoom.status">
          <span class="status-badge">{{ statusText }}</span>
          <span class="status-info">{{ activeRoom.minigameId }} · {{ activeRoom.participants.length }}人<template v-if="activeRoom.targetScore"> · 目标 {{ activeRoom.targetScore }}</template></span>
          <div class="room-actions">
            <MinigameStartButton v-if="activeRoom.status === 'waiting'" label="开始比赛" @start="startMinigame" />
            <button v-if="activeRoom.status === 'waiting'" class="bb-btn bb-btn-danger" @click="stopMinigame">✕ 取消房间</button>
            <button v-if="activeRoom.status === 'playing'" class="bb-btn bb-btn-warn" @click="pauseMinigame"><BBIcon name="pause" /> 暂停</button>
            <button v-if="activeRoom.status === 'paused'" class="bb-btn bb-btn-primary" @click="resumeMinigame"><BBIcon name="play" /> 恢复</button>
            <button v-if="activeRoom.status === 'playing' || activeRoom.status === 'paused'" class="bb-btn bb-btn-danger" @click="stopMinigame"><BBIcon name="stop" /> 停止</button>
          </div>
        </div>

        <!-- 准备环节 -->
        <MinigameReadyPanel v-if="activeRoom && activeRoom.status === 'waiting'" :roomId="activeRoom.roomId"
          :gameTitle="activeRoom.minigameName" :rules="activeRoom.options?.rules || ''" :summoning="summoning" @summon="summonPlayers" />

        <!-- 目标设置确认创建 -->
        <div v-if="selectedMinigameId" class="target-setup">
          <div class="target-setup-title"><BBIcon name="game" /> 已选择「{{ selectedMinigameId }}」，设置胜出目标（可选）</div>
          <div class="target-setup-row">
            <input v-model.number="targetScore" type="number" min="1" class="target-input" :placeholder="targetInputHint" />
            <button class="bb-btn bb-btn-primary" :disabled="creating" @click="createRoomWithTarget">✓ 创建房间</button>
            <button class="bb-btn" :disabled="creating" @click="cancelCreateRoom">取消</button>
          </div>
        </div>

        <!-- 实时进度（管理员观察） -->
        <div v-if="activeRoom && progress" class="progress-panel">
          <div class="progress-title"><BBIcon name="list" /> 实时进度</div>
          <table class="progress-table">
            <thead>
              <tr><th>选手</th><th>当前进度</th><th>状态</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in sortedProgress" :key="row.playerId"
                :class="{ winner: activeRoom?.winner?.playerId === row.playerId }">
                <td class="p-name">
                  <span class="p-avatar">{{ (row.playerName || '?').charAt(0) }}</span>
                  {{ row.playerName }}
                </td>
                <td class="p-score">
                  {{ (row as any).label || row.score }}
                  <template v-if="row.max">
                    <div class="p-bar"><div class="p-bar-fill" :style="{ width: Math.min(100, ((row as any).progress || 0) / row.max * 100) + '%' }"></div></div>
                  </template>
                  <div v-if="(row as any).submissions && (row as any).submissions.length" class="sub-list">
                    <div v-for="(s, si) in (row as any).submissions" :key="si" class="sub-item">
                      #{{ si + 1 }} {{ formatSubmission(s) }}
                    </div>
                  </div>
                </td>
                <td class="p-status">
                  <span v-if="activeRoom?.winner?.playerId === row.playerId" class="win-badge"><BBIcon name="trophy" /> 胜者</span>
                  <span v-else-if="(row as any).done" class="done-badge">✓ 完成</span>
                  <span v-else class="playing-badge">进行中</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 手动指定胜者 -->
        <div v-if="activeRoom && activeRoom.status !== 'finished'" class="manual-winner">
          <div class="manual-winner-title"><BBIcon name="trophy" /> 手动指定胜者并结束比赛</div>
          <div class="manual-winner-row">
            <select v-model="selectingManualWinnerId" class="pick-select">
              <option value="">-- 选择胜者 --</option>
              <option v-for="p in activeRoom.participants" :key="p.playerId" :value="p.playerId">
                {{ p.playerName }}
              </option>
            </select>
            <button class="bb-btn bb-btn-primary" :disabled="!selectingManualWinnerId || settingWinner" @click="confirmManualWinner">
              {{ settingWinner ? '确认中...' : '指定胜者' }}
            </button>
          </div>
        </div>
        <p v-if="veto?.participants?.length && !veto?.winnerId && !allPicksDone && canPick.length > 0" class="action-hint">
          请先完成所有自选，再进行否决权竞争
        </p>
      </div>
      <details class="step-card wb-panel veto-draw-rules">
        <summary>抽选规则</summary>
        <ul class="step-list">
          <li><strong>HOH</strong> 和 <strong>被提名者</strong> 必定参加 POV</li>
          <li>从<strong>所有活跃房客</strong>中随机抽取，补足至 <strong>共 6 人</strong>参与</li>
          <li>若抽中 <strong>HOH</strong> 或 <strong>被提名者</strong>，他们可从其他未被选择的房客中<strong>自选 1 人</strong>加入 POV</li>
          <li>自选完成后即可进行否决权竞争</li>
        </ul>
      </details>
    </div>

    <!-- 小游戏选择弹窗 -->
    <MinigameSelectModal v-model:open="showMinigameModal" title="选择否决权小游戏" @select="onSelectMinigame" />

    <!-- POV 抽卡（存活 > 6） -->
    <div class="card-draw-section wb-panel">
      <h3>POV 抽卡（存活 &gt; 6 时使用）</h3>
      <VetoCardDraw :state="cardState" :isAdmin="true" :canDeal="true" @deal="dealCards" @draw="drawCard" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, reactive } from 'vue'
import { useRoute } from 'vue-router'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import {
  bbGetCurrentVeto, bbRunVetoCompetition, bbDrawVetoParticipants, bbGetCurrentHoh,
  bbGetCurrentNomination, bbPickVetoParticipant, bbCreateMinigameRoom, bbStartMinigame, bbGetActiveMinigameRoom,
  bbGetMinigameRoomProgress, bbSetMinigameWinner, bbGetHouseguests,
  bbPauseMinigame, bbResumeMinigame, bbStopMinigame, bbSummonMinigamePlayers, bbUndoVetoCompetition
} from '../../../services/bbApi'
import { useBbRealtimeStore } from '../../../stores/bbRealtimeStore'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import VetoCardDraw from '../../../components/bigbrother/VetoCardDraw.vue'
import MinigameReadyPanel from '../../../components/bigbrother/MinigameReadyPanel.vue'
import MinigameStartButton from '../../../components/bigbrother/admin/MinigameStartButton.vue'
import MinigameSelectModal from '../../../components/bigbrother/minigames/MinigameSelectModal.vue'
import type { BBVetoRecord, MinigameRoom, MinigameProgress } from '../../../types/bigbrother'

const realtime = useBbRealtimeStore()
const route = useRoute()

const veto = ref<BBVetoRecord | null>(null)
const twistInfo = ref<any>(null)
const hohId = ref('')
const nomineeIds = ref<string[]>([])
const drawing = ref(false)
const competing = ref(false)
const creating = ref(false)
const summoning = ref(false)
const showMinigameModal = ref(false)
const activeRoom = ref<MinigameRoom | null>(null)

// POV 抽卡
const roundNum = computed(() => Number(route.params.round) || 1)
const cardState = computed(() => {
  const rt = realtime.lastVetoCard
  const myRound = `round-${roundNum.value}`
  if (rt && rt.roundId === myRound && rt.cardDraw) return rt.cardDraw
  return (veto.value as any)?.cardDraw || null
})
async function dealCards() {
  const res = await realtime.vetoDeal()
  if (!res.success) alert(res.error || '发牌失败')
  await fetchData()
}
async function drawCard() {
  const res = await realtime.vetoDraw()
  if (!res.success) alert(res.error || '抽卡失败')
  await fetchData()
}

// ===== 目标与小游戏创建 =====
const selectedMinigameId = ref<string | null>(null)
const selectedMinigameOptions = ref<Record<string, any>>({})
const targetScore = ref<number | null>(null)
const targetHint = ref('')
// 目标输入框的提示：随游戏而变
const targetInputHint = computed(() => {
  if (!selectedMinigameId.value) return ''
  const hints: Record<string, string> = {
    'click-speed': '点击次数（如 50，达到即胜）',
    'quick-math': '答对题数（如 10，达到即胜）',
    'memory-match': '填写任意正整数（完成全部配对即胜）',
    'balance-bar': '保持时长（毫秒，如 8000 达到即胜）',
    'dice-duel': '目标分数（总分最接近且不超过者胜）',
    'klotski': '填写任意正整数（首位复原即胜）',
    'swing-pointer': '填写任意正整数（完成5次点击即胜）',
    'minority': '填写任意正整数（存活到最后即胜）',
    'spot-difference': '填写任意正整数（找齐即胜）',
    'reaction': '填写任意正整数（完成9块即胜）',
    'sequence-memory': '填写任意正整数（存活到最后即胜）',
    'german-heart': '留空即可（默认先到 5 分；此处可设定达成即胜分数）',
    'number-divination': '留空即可（按最终得分判定，无需目标值）',
    'hide-and-go-veto': '留空即可（最后一张未被找到的卡获胜）',
    'otev': '留空即可（按提交揭晓结果自动判定）',
    'marble-score': '留空即可（按所选模式自动判定胜负）'
  }
  return hints[selectedMinigameId.value] || '目标值（可选）'
})

// ===== 实时进度 =====
const progress = ref<MinigameProgress | null>(null)
const progressTimer = ref<ReturnType<typeof setInterval> | null>(null)
const selectingManualWinnerId = ref('')
const settingWinner = ref(false)
const persistedWinner = ref('')

const statusText = computed(() => {
  const s = activeRoom.value?.status
  if (s === 'waiting') return '等待中'
  if (s === 'countdown') return '倒计时'
  if (s === 'playing') return '游戏中'
  if (s === 'paused') return '已暂停'
  if (s === 'finished') return '已结束'
  return s || ''
})

// 按分数排序的进度列表
const sortedProgress = computed(() => {
  if (!progress.value?.states) return []
  return Object.entries(progress.value.states)
    .map(([playerId, st]) => ({
      playerId,
      playerName: progress.value!.participants.find(p => p.playerId === playerId)?.playerName || playerId,
      ...st
    }))
    .sort((a: any, b: any) => (b.score || 0) - (a.score || 0))
})

function formatSubmission(s: any) {
  const vals = Object.values(s?.answers || {})
  return vals.length ? vals.map(v => String(v == null || v === '' ? '（空）' : v)).join(' / ') : '（空提交）'
}

// 自选相关
const canPick = ref<{ playerId: string; playerName: string; role: 'hoh' | 'nominee' }[]>([])
const pickablePlayers = ref<{ playerId: string; playerName: string }[]>([])
const pickSelections = reactive<Record<string, string>>({})
const pickingMap = reactive<Record<string, boolean>>({})

// 从已有数据重新计算 canPick 和 pickablePlayers（刷新后恢复）
async function computePickData() {
  if (!veto.value?.participants?.length || veto.value.winnerId) {
    canPick.value = []
    pickablePlayers.value = []
    return
  }

  // 获取所有活跃房客
  let allActive: { id: string; name: string }[] = []
  try {
    const res = await bbGetHouseguests({ status: 'active', pageSize: 200 })
    allActive = (res?.list || [])
      .filter((h: any) => h.role !== 'admin')
      .map((h: any) => ({ id: h.id, name: h.name }))
  } catch {}

  // 判断哪些被抽中的 HOH/提名者可以自选
  const pickerList: { playerId: string; playerName: string; role: 'hoh' | 'nominee' }[] = []
  for (const p of veto.value.participants) {
    if (p.source !== 'drawn' && !(p as any).selfPickEligible) continue
    if (p.playerId === hohId.value) {
      pickerList.push({ playerId: p.playerId, playerName: p.playerName, role: 'hoh' })
    } else if (nomineeIds.value.includes(p.playerId)) {
      pickerList.push({ playerId: p.playerId, playerName: p.playerName, role: 'nominee' })
    }
  }

  // 已参与者 ID 集合
  const participantIds = new Set(veto.value.participants.map(p => p.playerId))

  // 可选池：活跃房客中未在参与者列表里的
  const pickable = allActive
    .filter(h => !participantIds.has(h.id))
    .map(h => ({ playerId: h.id, playerName: h.name }))

  // 排除已经自选过的 picker
  const alreadyPickedIds = new Set(
    veto.value.participants.filter(p => p.source === 'picked').map(p => p.pickedBy)
  )
  canPick.value = pickerList.filter(p => !alreadyPickedIds.has(p.playerId))
  pickablePlayers.value = pickable
}

// 已自选的映射：pickedBy -> pickedPlayerId
const pickedByMap = computed(() => {
  const map: Record<string, string> = {}
  if (!veto.value?.participants) return map
  for (const p of veto.value.participants) {
    if (p.source === 'picked' && p.pickedBy) {
      map[p.pickedBy] = p.playerId
    }
  }
  return map
})

// 所有可自选者是否都已完成
const allPicksDone = computed(() => {
  if (canPick.value.length === 0) return true
  return canPick.value.every(p => !!pickedByMap.value[p.playerId])
})

function getPlayerName(id: string): string {
  return pickablePlayers.value.find(p => p.playerId === id)?.playerName || ''
}

function getPickerName(pickedBy?: string): string {
  if (!pickedBy) return ''
  const p = canPick.value.find(c => c.playerId === pickedBy)
  return p?.playerName || ''
}

function getAvailableOptions(pickerId: string): { playerId: string; playerName: string }[] {
  const usedIds = new Set((veto.value?.participants || []).map(p => p.playerId))
  return pickablePlayers.value.filter(p => !usedIds.has(p.playerId))
}

async function undoVetoCompetition() {
  if (!confirm('确定撤销本轮 POV 产生吗？\n将清空否决权获胜者（并还原被救提名），回到否决权竞争阶段。')) return
  try { await bbUndoVetoCompetition(); await fetchData() } catch (e: any) { alert(e?.message || '撤销失败') }
}

async function fetchData() {
  try {
    const result = await bbGetCurrentVeto()
    veto.value = (result as any)?.data || result || null
    twistInfo.value = (result as any)?.twists || null

    try {
      const hoh = await bbGetCurrentHoh()
      hohId.value = (hoh as any)?.winnerId || ''
    } catch {}

    try {
      const nom = await bbGetCurrentNomination()
      nomineeIds.value = (nom as any)?.nomineeIds || []
    } catch {}
  } catch {}
  // 检查活跃的小游戏房间
  try {
    const room = await bbGetActiveMinigameRoom('veto')
    activeRoom.value = room
    if (room) startProgressPolling(room.roomId)
    else stopProgressPolling()
  } catch {}

  // 重新计算自选数据（刷新后恢复）
  await computePickData()
}

async function drawParticipants() {
  if (drawing.value) return
  drawing.value = true
  try {
    const result = await bbDrawVetoParticipants() as any
    veto.value = result as BBVetoRecord

    canPick.value = result.canPick || []
    pickablePlayers.value = result.pickablePlayers || []
    Object.keys(pickSelections).forEach(k => delete pickSelections[k])

    try {
      const hoh = await bbGetCurrentHoh()
      hohId.value = (hoh as any)?.winnerId || ''
    } catch {}
    try {
      const nom = await bbGetCurrentNomination()
      nomineeIds.value = (nom as any)?.nomineeIds || []
    } catch {}

    const defaultCount = result.defaultCount || 0
    const drawCount = result.drawCount || 0
    const pickMsg = canPick.value.length > 0
      ? `，其中 ${canPick.value.map(p => p.playerName).join('、')} 可以各选1人加入POV`
      : ''
    alert(`抽取完成！${defaultCount} 人必定参加 + ${drawCount} 人随机抽中 = 共 ${result.participants?.length || 0} 名参与者${pickMsg}`)
  } catch (e: any) {
    alert(e.message || '抽取失败')
  } finally {
    drawing.value = false
  }
}

async function confirmPick(pickerId: string) {
  const pickedId = pickSelections[pickerId]
  if (!pickedId || pickingMap[pickerId]) return
  pickingMap[pickerId] = true
  try {
    const result = await bbPickVetoParticipant(pickerId, pickedId) as any
    veto.value = result as BBVetoRecord
    delete pickSelections[pickerId]
  } catch (e: any) {
    alert(e.message || '自选失败')
  } finally {
    pickingMap[pickerId] = false
  }
}

async function runCompetition() {
  if (competing.value) return
  competing.value = true
  try {
    const result = await bbRunVetoCompetition()
    veto.value = result as any
    alert(`否决权竞争完成！${result.winnerName} 获胜！`)
  } catch (e: any) {
    alert(e.message || '竞争失败')
  } finally {
    competing.value = false
  }
}

async function onSelectMinigame(minigameId: string, options?: Record<string, any>) {
  showMinigameModal.value = false
  if (!veto.value?.participants?.length) {
    alert('请先抽取参与者')
    return
  }
  // 记录所选游戏，展示目标设置后再创建
  selectedMinigameId.value = minigameId
  selectedMinigameOptions.value = options || {}
  targetScore.value = null
}

async function cancelCreateRoom() {
  selectedMinigameId.value = null
  targetScore.value = null
}

// 按当前所选游戏+目标创建房间
async function createRoomWithTarget() {
  if (!selectedMinigameId.value || !veto.value?.participants?.length) return
  creating.value = true
  try {
    const participants = veto.value.participants.map(p => ({
      playerId: p.playerId,
      playerName: p.playerName
    }))
    const room = await bbCreateMinigameRoom('veto', selectedMinigameId.value, participants, targetScore.value, selectedMinigameOptions.value)
    activeRoom.value = room
    selectedMinigameId.value = null
    selectedMinigameOptions.value = {}
    targetScore.value = null
    // 开始轮询实时进度
    startProgressPolling(room.roomId)
    alert(`比赛房间已创建！玩家可以加入了${room.targetScore ? `（目标：达到 ${room.targetScore} 即胜）` : ''}`)
  } catch (e: any) {
    alert(e.message)
  } finally {
    creating.value = false
  }
}

// 开始轮询房间实时进度
function startProgressPolling(roomId: string) {
  stopProgressPolling()
  progress.value = null
  const poll = async () => {
    try {
      const p = await bbGetMinigameRoomProgress(roomId)
      progress.value = p
      // 房间结束（有胜者）则刷新 activeRoom 状态
      if (p && p.status === 'finished' && p.winner && activeRoom.value) {
        activeRoom.value = { ...activeRoom.value, status: 'finished', winner: p.winner }
        stopProgressPolling()
        // 将胜者持久化写回 BBVetoRecord，供页面 veto 卡片显示
        await persistRoomWinner(p.winner)
      }
    } catch {}
  }
  poll()
  progressTimer.value = setInterval(poll, 1000)
}

// 把小游戏房间的胜者写回 BBVetoRecord
async function persistRoomWinner(winner: { playerId: string; playerName: string }) {
  if (!winner || !activeRoom.value || persistedWinner.value === winner.playerId) return
  persistedWinner.value = winner.playerId
  try {
    const rec = await bbRunVetoCompetition({
      winnerId: winner.playerId,
      winnerName: winner.playerName,
      minigameId: activeRoom.value.minigameId,
      roomId: activeRoom.value.roomId,
      scores: {}
    })
    veto.value = rec as any
    // 无弹窗提示，改为页面直接显示胜者；如需提示可打开下行
    // alert(`否决权竞争完成！${winner.playerName} 获胜！`)
  } catch (e: any) {
    // 后端可能已记录（重复），忽略
    try { await fetchData() } catch {}
  }
}

function stopProgressPolling() {
  if (progressTimer.value) {
    clearInterval(progressTimer.value)
    progressTimer.value = null
  }
}

// 管理员手动指定胜者
async function confirmManualWinner() {
  if (!activeRoom.value || !selectingManualWinnerId.value || settingWinner.value) return
  settingWinner.value = true
  try {
    const res = await bbSetMinigameWinner(activeRoom.value.roomId, selectingManualWinnerId.value)
    const winnerName = res.winner?.playerName || ''
    // 写回 BBVetoRecord，让页面 veto 卡片显示胜者
    persistedWinner.value = res.winner?.playerId || ''
    try {
      const rec = await bbRunVetoCompetition({
        winnerId: res.winner!.playerId,
        winnerName,
        minigameId: activeRoom.value.minigameId,
      roomId: activeRoom.value.roomId,
        scores: {}
      })
      veto.value = rec as any
      alert(`已指定胜者：${winnerName}，比赛结束！`)
    } catch (e: any) {
      alert(`已指定胜者：${winnerName}，比赛结束！`)
      try { await fetchData() } catch {}
    }
  } catch (e: any) {
    alert(e.message)
  } finally {
    settingWinner.value = false
    selectingManualWinnerId.value = ''
  }
}

async function summonPlayers() {
  if (!activeRoom.value || summoning.value) return
  summoning.value = true
  try {
    await bbSummonMinigamePlayers(activeRoom.value.roomId)
    alert('已召集所有参赛选手，请等待他们点击准备。')
  } catch (e: any) {
    alert(e?.message || '召集失败')
  } finally {
    summoning.value = false
  }
}

async function startMinigame(countdownSeconds: number) {
  if (!activeRoom.value) return
  try {
    await bbStartMinigame(activeRoom.value.roomId, countdownSeconds)
    activeRoom.value = { ...activeRoom.value, status: 'playing' }
  } catch (e: any) {
    alert(e.message)
  }
}

async function pauseMinigame() {
  if (!activeRoom.value) return
  try {
    await bbPauseMinigame(activeRoom.value.roomId)
    activeRoom.value = { ...activeRoom.value, status: 'paused' }
  } catch (e: any) {
    alert(e.message)
  }
}

async function resumeMinigame() {
  if (!activeRoom.value) return
  try {
    await bbResumeMinigame(activeRoom.value.roomId)
    activeRoom.value = { ...activeRoom.value, status: 'playing' }
  } catch (e: any) {
    alert(e.message)
  }
}

async function stopMinigame() {
  if (!activeRoom.value) return
  if (!confirm('确定停止游戏？将不产生胜者。')) return
  try {
    await bbStopMinigame(activeRoom.value.roomId)
    activeRoom.value = null
  } catch (e: any) {
    alert(e.message)
  }
}

useBbRefresh(fetchData,
  '/veto', '/hoh', '/nomination', '/minigame/create-room', '/minigame/stop', '/minigame/set-winner', '/round-twist', '/season/set', '/season/next', '/season/reset'
)
onMounted(fetchData)
onUnmounted(stopProgressPolling)
</script>

<style scoped>
.bb-veto-draw { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.header-undo { margin-left: auto; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }

.twist-info-bar { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 18px; margin-bottom: 20px; }
.twist-item { font-size: 13px; color: var(--e-ink-muted); }
.twist-item.no-pendant { color: var(--e-ink-text); }

/* 获胜者横幅 */
.veto-winner-banner {
  display: flex; align-items: center; gap: 16px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  padding: 18px 22px;
  margin-bottom: 16px;
}
.veto-winner-banner .banner-icon { font-size: 40px; }
.veto-winner-banner .banner-text { flex: 1; }
.veto-winner-banner .banner-title { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.veto-winner-banner .banner-sub { font-size: 13px; color: var(--e-ink-muted); margin-top: 4px; }

/* 步骤说明 */
.step-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.step-title { font-size: 16px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 12px; }
.step-list { list-style: none; padding: 0; margin: 0; }
.step-list li { font-size: 13px; color: var(--e-ink-muted); padding: 6px 0; padding-left: 20px; position: relative; }
.step-list li::before { content: '•'; position: absolute; left: 6px; color: var(--e-ink-text); }
.step-list strong { color: var(--e-ink-text); }

/* 否决权卡片 */
.veto-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; display: flex; align-items: flex-start; gap: 20px; margin-bottom: 20px; }
.veto-card.drawn { border-color: var(--e-ink-rule); }
.veto-icon { font-size: 48px; flex-shrink: 0; }
.veto-info { flex: 1; }
.veto-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; margin-bottom: 8px; }
.no-draw p { color: var(--e-ink-muted); font-size: 14px; }

.veto-participants { margin-top: 0; }
.veto-subtitle { font-size: 13px; color: var(--e-ink-muted); margin-bottom: 12px; }
.has-winner { color: var(--e-ink-text); font-weight: 600; }

.participant-list { display: flex; flex-wrap: wrap; gap: 8px; }
.participant-tag {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 14px;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  font-size: 13px; color: var(--e-ink-text);
  transition: all 0.2s;
}
.participant-tag.winner {
  border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); color: var(--e-ink-text); font-weight: 600;
}
.participant-tag.picked {
  border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint);
}

.role-badge {
  font-size: 10px; padding: 1px 6px; border-radius: 0; font-weight: 500;
}
.hoh-badge { background: var(--e-ink-panel); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.nominee-badge { background: var(--e-ink-panel); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.winner-badge { background: var(--e-ink-panel); color: var(--e-ink-text); border: 1px solid var(--e-ink-rule); font-size: 12px; padding: 0 4px; }
.random-badge { background: var(--e-ink-paper-tint); color: var(--e-ink-text); border: 1px solid var(--e-ink-rule); }
.default-badge { background: var(--e-ink-paper-tint); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.picked-badge { background: var(--e-ink-panel); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.picked-badge small { color: var(--e-ink-muted); font-size: 10px; }

/* 自选区域 */
.pick-section {
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  padding: 20px;
  margin-bottom: 20px;
}
.pick-section h3 { margin: 0 0 4px; font-size: 16px; color: var(--e-ink-text); }
.pick-hint { font-size: 13px; color: var(--e-ink-muted); margin: 0 0 16px; }
.pick-row {
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  padding: 12px 16px;
  margin-bottom: 10px;
}
.pick-row:last-child { margin-bottom: 0; }
.pick-row-header {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 10px;
}
.picker-name { font-size: 14px; font-weight: 600; color: var(--e-ink-text); }
.picker-role {
  font-size: 10px; padding: 1px 8px; border-radius: 0; font-weight: 500;
}
.picker-role.hoh { background: var(--e-ink-panel); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.picker-role.nominee { background: var(--e-ink-panel); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule); }
.pick-done-badge { font-size: 12px; color: var(--e-ink-text); margin-left: auto; }
.pick-row-actions { display: flex; gap: 10px; align-items: center; }
.pick-select {
  flex: 1;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text);
  padding: 8px 12px; border-radius: 0; font-size: 13px; outline: none;
}
.pick-select:focus { border-color: var(--e-ink-text); }
.pick-select option { background: var(--e-ink-paper); color: var(--e-ink-text); }

.bb-btn-pick {
  border-color: var(--e-ink-rule) !important; color: var(--e-ink-muted) !important; white-space: nowrap;
}
.bb-btn-pick:hover:not(:disabled) { background: var(--e-ink-paper-tint) !important; }

/* 操作区 */
.action-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; }
.action-section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.action-buttons { display: flex; gap: 12px; flex-wrap: wrap; }
.action-hint { font-size: 12px; color: var(--e-ink-text); margin: 12px 0 0; }

.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 10px 24px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px; }
.bb-btn:hover:not(:disabled) { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-draw { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.bb-btn-draw:hover:not(:disabled) { background: var(--e-ink-paper-tint); }
.bb-btn-compete { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.bb-btn-compete:hover:not(:disabled) { background: var(--e-ink-paper-tint); }

/* 抽取动画 */
.drawing-spin {
  display: inline-block;
  animation: spin 0.6s linear infinite;
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.bb-btn-minigame { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.bb-btn-minigame:hover:not(:disabled) { background: var(--e-ink-paper-tint); }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-warn { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-warn:hover { background: var(--e-ink-panel); }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger:hover { background: var(--e-ink-panel); }
.room-status { margin-top: 14px; padding: 10px 16px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.room-status.playing { border-color: var(--e-ink-rule); }
.room-status.paused { border-color: var(--e-ink-rule); }
.room-status.finished { border-color: var(--e-ink-rule); }
.room-actions { display: flex; gap: 8px; margin-left: auto; }
.status-badge { font-size: 12px; font-weight: 600; color: var(--e-ink-text); padding: 2px 10px; background: var(--e-ink-paper-tint); border-radius: 0; }
.status-info { flex: 1; font-size: 13px; color: var(--e-ink-muted); }
.bb-modal-overlay { position: fixed; inset: 0; background: var(--e-ink-scrim); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.bb-modal { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; width: 400px; max-width: 90vw; }
.bb-modal-lg { width: 700px; max-width: 92vw; }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }

/* 目标设置 */
.target-setup { margin-top: 12px; padding: 12px 16px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.target-setup-title { font-size: 13px; color: var(--e-ink-muted); margin-bottom: 8px; }
.target-setup-row { display: flex; gap: 10px; align-items: center; }
.target-input { flex: 1; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 12px; border-radius: 0; font-size: 13px; outline: none; }
.target-input::placeholder { color: var(--e-ink-muted); }

/* 实时进度 */
.progress-panel { margin-top: 12px; padding: 12px 16px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.progress-title { font-size: 13px; font-weight: 600; color: var(--e-ink-muted); margin-bottom: 10px; }
.progress-table { width: 100%; border-collapse: collapse; }
.progress-table th, .progress-table td { padding: 8px 10px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 13px; color: var(--e-ink-text); }
.progress-table th { color: var(--e-ink-muted); font-weight: 500; font-size: 11px; text-transform: uppercase; }
.progress-table tr.winner { background: var(--e-ink-paper-tint); }
.progress-table tr.winner td { color: var(--e-ink-text); }
.sub-list { margin-top: 6px; display: flex; flex-direction: column; gap: 3px; }
.sub-item { font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-radius: 0; padding: 2px 8px; }
.p-avatar { display: inline-flex; width: 22px; height: 22px; border-radius: 50%; background: var(--e-ink-panel); color: var(--e-ink-text); align-items: center; justify-content: center; margin-right: 8px; font-size: 12px; }
.p-score { min-width: 120px; }
.p-bar { width: 120px; height: 5px; background: var(--e-ink-paper-tint); border-radius: 0; margin-top: 4px; overflow: hidden; }
.p-bar-fill { height: 100%; background: var(--e-ink-text); border-radius: 0; transition: width 0.4s; }
.win-badge { color: var(--e-ink-text); font-weight: 600; }
.done-badge { color: var(--e-ink-text); }
.playing-badge { color: var(--e-ink-muted); }

/* 手动指定胜者 */
.manual-winner { margin-top: 12px; padding: 12px 16px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.manual-winner-title { font-size: 13px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 8px; }
.manual-winner-row { display: flex; gap: 10px; align-items: center; }
</style>
