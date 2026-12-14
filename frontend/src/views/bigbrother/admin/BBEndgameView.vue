<template>
  <div class="bb-endgame wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>终局（F3 / 冠军投票）</h1>
      </div>
      <div class="wb-page-tools">
        <div class="header-actions">
          <button class="bb-btn bb-btn-warn" @click="resetEndgame"
            :disabled="!isEndgameActive">↺ 重新开始终局</button>
          <button class="bb-btn" @click="refresh">刷新</button>
        </div>
      </div>
    </header>

    <div class="status-banner">
      <div class="status-item">
        <span class="label">当前轮次</span>
        <span class="value">{{ status?.currentRound ?? '-' }}</span>
      </div>
      <div class="status-item">
        <span class="label">阶段</span>
        <span class="value stage">{{ stageText }}</span>
      </div>
      <div class="status-item">
        <span class="label">赛季状态</span>
        <span class="value">{{ status?.status === 'finished' ? '已结束' : '进行中' }}</span>
      </div>
    </div>

    <!-- 陪审团问答（冠军投票前） -->
    <div class="wb-endgame-board">

      <!-- F3 阶段 -->
      <div v-if="status && isFinal3Stage" class="section-card wb-panel">
        <h3>F3 终局（3 人 → FHOH）</h3>
        <p class="hint">规则：三轮小游戏。R1 三人 → 胜者进 R3；R2 另两人 → 胜者进 R3；R3 两人决出 FHOH。FHOH 再从其余两人中带走 1 人进 FTC。</p>

        <div v-if="!status.fhoh" class="f3-active finale-split">
          <section class="finale-rounds">
            <h4>三场赛程</h4>
            <div class="players-inline">
              <span v-for="p in status.activePlayers" :key="p.playerId" class="player-chip">
                {{ p.name }}
              </span>
            </div>
              <div class="round-step" :class="{ 'f3-round-complete': !!final3Winners['1'] }">
                <div class="step-head">
                  <span class="step-badge">第 1 场</span>
                  <span class="step-desc">3 人挑战 → 胜者进第 3 场</span>
                </div>
                <div v-if="final3Winners['1']" class="step-done">胜者：{{ final3Winners['1'].name }}</div>
                <div v-else class="candidate-btns">
                  <button v-for="p in status.activePlayers" :key="p.playerId"
                    class="cand-btn" @click="runFinal3Round(1, p)">
                    <BBIcon name="trophy" /> {{ p.name }}
                  </button>
                  <button class="cand-btn random" @click="runFinal3Round(1, null)"><BBIcon name="game" /> 随机</button>
                  <button class="cand-btn room" @click="openRoomPicker(1)"><BBIcon name="game" /> 用小游戏</button>
                </div>
              </div>
              <div v-if="final3Winners['1']" class="round-step" :class="{ 'f3-round-complete': !!final3Winners['2'] }">
                <div class="step-head">
                  <span class="step-badge">第 2 场</span>
                  <span class="step-desc">R1 落败的两人挑战 → 胜者进第 3 场</span>
                </div>
                <div v-if="final3Winners['2']" class="step-done">胜者：{{ final3Winners['2'].name }}</div>
                <div v-else class="candidate-btns">
                  <button v-for="p in losersOfRound1" :key="p.playerId"
                    class="cand-btn" @click="runFinal3Round(2, p)">
                    <BBIcon name="trophy" /> {{ p.name }}
                  </button>
                  <button class="cand-btn random" @click="runFinal3Round(2, null)"><BBIcon name="game" /> 随机</button>
                  <button class="cand-btn room" @click="openRoomPicker(2)"><BBIcon name="game" /> 用小游戏</button>
                </div>
              </div>
              <div v-if="final3Winners['2']" class="round-step" :class="{ 'f3-round-complete': !!final3Winners['3'] }">
                <div class="step-head">
                  <span class="step-badge">第 3 场（终极 HOH）</span>
                  <span class="step-desc">R1 胜者 vs R2 胜者 → 胜者 = FHOH</span>
                </div>
                <div v-if="status.fhoh" class="step-done"><BBIcon name="crown" /> FHOH：{{ status.fhoh.name }}</div>
                <div v-else class="candidate-btns">
                  <button v-for="p in final3Finalists" :key="p.playerId"
                    class="cand-btn" @click="runFinal3Round(3, p)">
                    <BBIcon name="trophy" /> {{ p.name }}
                  </button>
                  <button class="cand-btn room" @click="openRoomPicker(3)"><BBIcon name="game" /> 用小游戏</button>
                </div>
              </div>
          </section>
          <aside class="finale-room" aria-label="当前比赛房间">
            <h4>比赛房间</h4>
            <p v-if="!activeRoom" class="finale-note">在当前场次选择「用小游戏」后，此处显示房间、准备情况和比赛结果。</p>
            <div v-if="activeRoom" class="room-status" :class="activeRoom.status">
              <span class="room-badge">第 {{ roomPickerRound }} 场房间</span>
              <span class="room-info">{{ activeRoom.minigameId }} · {{ activeRoom.participants.length }}人 · {{ statusText }}</span>
              <MinigameStartButton v-if="activeRoom.status === 'waiting'" label="开始比赛" @start="startRoom" />
              <button v-if="roomWinner && !roomRoundRegistered" class="bb-btn bb-btn-primary"
                @click="registerRoomWinner">登记胜者 {{ roomWinner.playerName }}</button>
            </div>
            <MinigameReadyPanel v-if="activeRoom && activeRoom.status === 'waiting'" :roomId="activeRoom.roomId"
              :gameTitle="activeRoom.minigameName" :rules="activeRoom.options?.rules || ''" :summoning="summoning" @summon="summonPlayers" />
          </aside>
        </div>

        <!-- FHOH 选择 FTC -->
        <div v-if="status.fhoh && status.finalTwo.length < 2" class="fhoh-pick wb-panel">
          <h4><BBIcon name="crown" /> {{ status.fhoh.name }} 请选择带谁进 FTC</h4>
          <div class="candidate-btns">
            <button v-for="p in pickCandidates" :key="p.playerId"
              class="cand-btn pick" @click="fhohPick(p)">
              <BBIcon name="circle" /> {{ p.name }}（进决赛）
            </button>
          </div>
          <p class="hint-warn">未选择的 1 人将成为最后一位陪审团成员。</p>
        </div>

        <div v-if="status.finalTwo.length === 2" class="final-two">
          <div class="ftc-title"><BBIcon name="trophy" /> 决赛二人（FTC）</div>
          <div class="players-inline">
            <span v-for="p in status.finalTwo" :key="p.playerId" class="player-chip final">
              {{ p.playerName }}
            </span>
          </div>
          <div v-if="status.lastJury" class="last-jury">最后一位陪审团：{{ status.lastJury.name }}</div>
          <button class="bb-btn bb-btn-primary" @click="goNext">进入冠军投票周（第 {{ status.championRound }} 周）</button>
        </div>
      </div>

      <!-- 冠军投票阶段 -->
      <div v-if="status && isChampionVoteStage" class="section-card wb-panel">
        <h3>冠军投票与揭晓</h3>
        <div class="finale-split champion-split">
          <div class="finale-champion-main">
            <div v-if="status.finalTwo.length === 2 && !status.champion" class="action-row voting-gate-row">
              <button
                v-if="!status.championVotingOpen"
                class="bb-btn bb-btn-primary"
                @click="openChampionVoting"
              ><BBIcon name="unlock" /> 开启冠军投票</button>
              <span v-else class="voting-open-tag">冠军投票已开启 · 选手端可投票</span>
            </div>
            <div v-if="status.finalTwo.length === 2 && !status.champion && status.championVotingOpen" class="jury-vote-admin">
              <div class="board-title">逐陪审代投（点击该陪审投给谁）</div>
              <div v-if="!juryVotes.length" class="hint">暂无陪审成员</div>
              <div v-for="jv in juryVotes" :key="jv.juryId" class="jury-vote-row" :class="{ done: jv.voted }">
                <span class="jury-vote-name">{{ jv.juryName }}</span>
                <div class="jury-vote-btns">
                  <button v-for="p in status.finalTwo" :key="p.playerId" class="cand-btn"
                    :class="{ active: jv.targetId === p.playerId }"
                    @click="adminCastJuryVote(jv.juryId, p.playerId, p.playerName)">
                    {{ p.playerName }}
                  </button>
                </div>
                <span v-if="jv.voted" class="jury-voted-tag">已投：{{ jv.targetName }}</span>
              </div>
            </div>
            <div v-if="status.finalTwo.length === 2 && !status.champion && status.championVotingOpen" class="action-row">
              <button class="bb-btn bb-btn-primary" @click="resolveChampion"><BBIcon name="trophy" /> 结算冠军</button>
            </div>
          <section v-if="status.finalTwo.length === 2" class="reveal-admin finale-reveal">
            <h4>冠军揭晓</h4>
            <div v-if="!reveal" class="action-row">
              <button class="bb-btn bb-btn-primary" @click="prepareReveal">准备揭晓</button>
              <span class="hint">根据陪审团投票生成逐句揭示；当某位选手得票超过陪审团半数时，紧随其后出现「恭喜冠军」句。</span>
            </div>
            <template v-else>
              <div class="reveal-progress">已揭晓 {{ reveal.released }} / {{ reveal.segments.length }} 句</div>
              <div class="action-row">
                <button v-if="reveal.released < reveal.segments.length" class="bb-btn bb-btn-primary" @click="nextReveal"><BBIcon name="play" /> 揭晓下一句</button>
                <button class="bb-btn bb-btn-warn" @click="resetReveal">清除揭晓</button>
              </div>
              <TransitionGroup name="reveal" tag="div" class="reveal-lines">
                <div v-for="(seg, i) in revealSegments" :key="seg.juryId || `champ-${i}`"
                  class="reveal-line" :class="{ champion: seg.kind === 'champion' }">
                  {{ seg.text }}
                </div>
              </TransitionGroup>
              <div v-if="revealRemaining.length" class="reveal-remaining">
                <div v-for="(seg, i) in revealRemaining" :key="'pending-' + i" class="reveal-line dim">
                  {{ reveal.released + i + 1 }}. ？？？（待揭晓）
                </div>
              </div>
              <details v-if="revealVoteSegments.length > 1" class="reveal-order">
                <summary>调整投票揭晓顺序</summary>
                <p class="finale-note">应用新顺序后，将从头揭晓。</p>
                <div v-for="(v, idx) in orderedVoteSegments" :key="v.juryId" class="order-row">
                  <span class="order-index">{{ idx + 1 }}</span>
                  <span class="order-name">{{ v.juryName }} → {{ v.targetName }}</span>
                  <button class="mini-btn" :disabled="idx === 0" @click="moveVote(idx, -1)">↑</button>
                  <button class="mini-btn" :disabled="idx === orderedVoteSegments.length - 1" @click="moveVote(idx, 1)">↓</button>
                </div>
                <button class="bb-btn" @click="applyOrder">应用顺序</button>
              </details>
            </template>
          </section>
          </div>
          <aside class="finale-jury" aria-label="决赛名单与票数">
            <div v-if="status.finalTwo.length === 2" class="finalists-vote">
              <div v-for="p in status.finalTwo" :key="p.playerId" class="finalist-vote-card">
                <div class="finalist-name">{{ p.playerName }}</div>
                <div class="finalist-votes">
                  <span class="votes-num">{{ status.championVotes?.[p.playerId] || 0 }}</span>
                  <span class="votes-label">票</span>
                </div>
              </div>
            </div>
            <div class="jury-board">
              <div class="board-title">陪审团（{{ (status.juryPlayers || []).length }} 人）</div>
              <div class="jury-chips">
                <span v-for="j in status.juryPlayers" :key="j.playerId" class="player-chip jury">
                  {{ j.name }}
                </span>
              </div>
            </div>
          </aside>
        </div>
        <div v-if="status.champion" class="champion-card">
          <div class="champ-icon"><BBIcon name="trophy" /></div>
          <div class="champ-info">
            <div class="champ-label">冠军</div>
            <div class="champ-name">{{ status.champion.name }}</div>
          </div>
          <div class="champion-actions">
            <button class="bb-btn" @click="toggleRevealAllChats">
              {{ status.allChatsRevealed ? '取消公开聊天记录' : '公开全部聊天记录' }}
            </button>
            <button class="bb-btn bb-btn-primary" @click="goNext">结束赛季</button>
          </div>
        </div>
      </div>

      <!-- 提前提示 -->
      <div v-if="!isFinal3Stage && !isChampionVoteStage" class="section-card empty wb-panel">
        <p v-if="!status" class="hint">加载中…</p>
        <template v-else>
          <p>当前阶段不是终局（F3/冠军）。当普通淘汰轮结束后存活到达 3 人即自动进入此处。</p>
          <p v-if="status.final3Round" class="hint">F3 将在第 {{ status.final3Round }} 周开始。</p>
        </template>
      </div>

      <JuryQA v-if="status && status.finalTwo && status.finalTwo.length === 2" :isAdmin="true" />
    </div>

    <!-- 选择小游戏弹窗 -->
    <MinigameSelectModal v-model:open="roomPickerOpen" :title="`为第 ${roomPickerRound} 场选小游戏`" @select="onRoomMinigameSelect" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import {
  bbGetEndgameStatus, bbFinal3Round, bbFhohPick, bbChampionResult, bbChampionVote, bbResetEndgame,
  bbCreateMinigameRoom, bbStartMinigame, bbGetMinigameRoom, bbSummonMinigamePlayers,
  bbPrepareChampionReveal, bbNextChampionReveal, bbResetChampionReveal, bbReorderChampionReveal,
  bbOpenChampionVoting, bbRevealAllChats
} from '../../../services/bbApi'
import type { BBEndgameStatus } from '../../../types/bigbrother'
import MinigameSelectModal from '../../../components/bigbrother/minigames/MinigameSelectModal.vue'
import MinigameReadyPanel from '../../../components/bigbrother/MinigameReadyPanel.vue'
import MinigameStartButton from '../../../components/bigbrother/admin/MinigameStartButton.vue'
import JuryQA from '../../../components/bigbrother/JuryQA.vue'

const seasonStore = useBbSeasonStore()
const status = ref<BBEndgameStatus | null>(null)

// F3 小游戏房间
const roomPickerOpen = ref(false)
const roomPickerRound = ref(1)
const activeRoom = ref<any>(null)
const roomWinner = ref<any>(null)
const roomRoundRegistered = ref(false)
const summoning = ref(false)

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
let pollTimer: ReturnType<typeof setInterval> | null = null

const statusText = computed(() => {
  const s = activeRoom.value?.status
  if (s === 'waiting') return '等待中'
  if (s === 'countdown') return '倒计时'
  if (s === 'playing') return '游戏中'
  if (s === 'finished') return '已结束'
  return s || ''
})

const stageText = computed(() => {
  const s = seasonStore.stageName
  if (status.value?.status === 'finished') return '赛季已结束'
  return `${s} · 第${seasonStore.currentRoundNumber}周`
})

const isFinal3Stage = computed(() => seasonStore.currentStage === 'final3')

const isChampionVoteStage = computed(() => seasonStore.currentStage === 'champion_vote')

// 处于终局流程（F3/冠军/已结束）时允许重来
const isEndgameActive = computed(() => {
  const st = seasonStore.currentStage
  return st === 'final3' || st === 'champion_vote' || status.value?.status === 'finished'
})

const juryVotes = computed(() => status.value?.juryVotes || [])

// ===== 冠军揭晓（逐句） =====
const reveal = computed(() => (status.value as any)?.championReveal || null)
const revealSegments = computed(() => reveal.value ? reveal.value.segments.slice(0, reveal.value.released) : [])
const revealRemaining = computed(() => reveal.value ? reveal.value.segments.slice(reveal.value.released) : [])
const revealVoteSegments = computed(() => reveal.value ? reveal.value.segments.filter((s: any) => s.kind === 'vote') : [])
const revealOrder = ref<string[]>([])
const orderedVoteSegments = computed(() => {
  const map = new Map(revealVoteSegments.value.map((s: any) => [s.juryId, s]))
  const list: any[] = []
  for (const id of revealOrder.value) { const s = map.get(id); if (s) list.push(s) }
  for (const s of revealVoteSegments.value) if (!revealOrder.value.includes(s.juryId)) list.push(s)
  return list
})

watch(reveal, (r) => {
  if (r) revealOrder.value = (r.segments || []).filter((s: any) => s.kind === 'vote').map((s: any) => s.juryId)
}, { immediate: true })

async function prepareReveal() {
  try { await bbPrepareChampionReveal(); await refresh() } catch (e: any) { alert(e.message) }
}
async function nextReveal() {
  try { await bbNextChampionReveal(); await refresh() } catch (e: any) { alert(e.message) }
}
async function resetReveal() {
  if (!confirm('确定清除当前揭晓内容吗？')) return
  try { await bbResetChampionReveal(); await refresh() } catch (e: any) { alert(e.message) }
}
function moveVote(idx: number, dir: number) {
  const arr = revealOrder.value.slice()
  const j = idx + dir
  if (j < 0 || j >= arr.length) return
  const tmp = arr[idx]; arr[idx] = arr[j]; arr[j] = tmp
  revealOrder.value = arr
}
async function applyOrder() {
  try { await bbReorderChampionReveal(revealOrder.value); await refresh() } catch (e: any) { alert(e.message) }
}

const final3Winners = computed<Record<string, { playerId: string; name: string }>>(() => (status.value as any)?.final3Winners || {})

const losersOfRound1 = computed(() => {
  if (!status.value) return []
  const w1 = final3Winners.value['1']
  return (status.value.activePlayers || []).filter(p => !w1 || p.playerId !== w1.playerId)
})

const final3Finalists = computed(() => {
  const w1 = final3Winners.value['1']
  const w2 = final3Winners.value['2']
  if (!w1 || !w2) return []
  return (status.value?.activePlayers || []).filter(p => p.playerId === w1.playerId || p.playerId === w2.playerId)
})

const pickCandidates = computed(() => {
  if (!status.value?.fhoh) return []
  return (status.value.activePlayers || []).filter(p => p.playerId !== status.value!.fhoh!.playerId)
})

async function refresh() {
  await seasonStore.fetchProgress()
  await loadStatus()
}

async function loadStatus() {
  try { status.value = await bbGetEndgameStatus() } catch {}
}

async function runFinal3Round(roundIndex: number, winner: { playerId: string; name: string } | null) {
  let target = winner
  if (!target) {
    let pool = status.value?.activePlayers || []
    if (roundIndex === 2) pool = losersOfRound1.value
    if (roundIndex === 3) pool = final3Finalists.value
    if (!pool.length) { alert('无法随机：候选人列表为空'); return }
    target = pool[Math.floor(Math.random() * pool.length)]
  }
  try {
    await bbFinal3Round({ roundIndex, winnerId: target.playerId, winnerName: target.name })
    await refresh()
  } catch (e: any) { alert(e.message) }
}

async function fhohPick(p: { playerId: string; name: string }) {
  try {
    await bbFhohPick(p.playerId, p.name)
    await refresh()
  } catch (e: any) { alert(e.message) }
}

async function resolveChampion() {
  try {
    const r = await bbChampionResult()
    alert(`🏆 冠军产生：${r.data?.champion?.name || r.champion?.name}`)
    await refresh()
  } catch (e: any) { alert(e.message) }
}

// 管理员逐 jury 代投冠军票
async function adminCastJuryVote(juryId: string, targetId: string, targetName: string) {
  try {
    await bbChampionVote(targetId, targetName, juryId, juryVotes.value.find(j => j.juryId === juryId)?.juryName || '')
    await refresh()
  } catch (e: any) { alert(e.message) }
}

async function toggleRevealAllChats() {
  if (!status.value?.champion) return
  const next = !status.value.allChatsRevealed
  if (!confirm(next
    ? '公开后所有选手都能查看全部聊天记录（含所有房间与私聊）。确定公开吗？'
    : '确定取消公开全部聊天记录吗？')) return
  try {
    await bbRevealAllChats(next)
    await refresh()
    alert(next ? '已公开全部聊天记录，选手端现在可以查看' : '已取消公开全部聊天记录')
  } catch (e: any) {
    alert(e?.message || '操作失败')
  }
}

async function openChampionVoting() {
  if (!confirm('开启冠军投票后，陪审团即可在选手端正式投票。确定开启吗？')) return
  try {
    await bbOpenChampionVoting()
    await refresh()
    alert('冠军投票已开启，选手端现在可以投票')
  } catch (e: any) { alert(e.message) }
}

async function goNext() {
  try {
    await seasonStore.nextStage()
    await refresh()
  } catch (e: any) { alert(e.message) }
}

// 重新开始整个终局（F3 三轮 → 冠军投票）
async function resetEndgame() {
  if (!confirm('确定要重新开始终局吗？\n将清空 F3 三轮结果、FHOH、决赛二人与所有冠军投票，并把赛季进度回退到 F3 阶段。')) return
  try {
    await bbResetEndgame()
    await refresh()
    alert('终局已重置，可重新进行 F3')
  } catch (e: any) { alert(e.message) }
}

// ===== F3 小游戏房间 =====
function participantsForRound(roundIndex: number): { playerId: string; playerName: string; name?: string }[] {
  let pool: { playerId: string; name: string }[] = []
  if (roundIndex === 1) pool = status.value?.activePlayers || []
  else if (roundIndex === 2) pool = losersOfRound1.value
  else if (roundIndex === 3) pool = final3Finalists.value
  return pool.map(p => ({ playerId: p.playerId, playerName: p.name }))
}

function openRoomPicker(roundIndex: number) {
  const parts = participantsForRound(roundIndex)
  if (parts.length < 2) { alert('参与人数不足，无法开局'); return }
  roomPickerRound.value = roundIndex
  roomPickerOpen.value = true
}

function closeRoomPicker() { roomPickerOpen.value = false }

async function onRoomMinigameSelect(minigameId: string, options?: Record<string, any>) {
  roomPickerOpen.value = false
  const parts = participantsForRound(roomPickerRound.value)
  try {
    const room = await bbCreateMinigameRoom('finale', minigameId, parts, null, options)
    activeRoom.value = room
    roomWinner.value = null
    roomRoundRegistered.value = false
    startPollRoom()
    alert('小游戏房间已创建！请告知存活玩家进入「终局」页加入，房间状态将自动刷新。')
  } catch (e: any) { alert(e.message) }
}

async function startRoom(countdownSeconds: number) {
  if (!activeRoom.value) return
  try {
    await bbStartMinigame(activeRoom.value.roomId, countdownSeconds)
    activeRoom.value = { ...activeRoom.value, status: 'playing' }
  } catch (e: any) { alert(e.message) }
}

function startPollRoom() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = setInterval(pollRoom, 2500)
}

async function pollRoom() {
  if (!activeRoom.value) return
  try {
    const room = await bbGetMinigameRoom(activeRoom.value.roomId)
    if (!room) { if (pollTimer) { clearInterval(pollTimer); pollTimer = null } activeRoom.value = null; return }
    activeRoom.value = room
    if (room.status === 'finished' && room.winner) {
      roomWinner.value = room.winner
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
    }
  } catch {}
}

async function registerRoomWinner() {
  if (!roomWinner.value) return
  await runFinal3Round(roomPickerRound.value, roomWinner.value)
  roomRoundRegistered.value = true
  activeRoom.value = null
  roomWinner.value = null
}

onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })

useBbRefresh(loadStatus,
  '/season/endgame', '/season/set', '/season/next', '/season/reset', '/season/reveal-chats', '/houseguests'
)
onMounted(refresh)
</script>

<style scoped>
.bb-endgame { max-width: 900px; margin: 0 auto; }
.page-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.header-actions { display: flex; gap: 10px; }
.bb-btn-warn { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-warn:hover { background: var(--e-ink-panel); }
.bb-btn-warn:disabled { opacity: .4; cursor: not-allowed; }
.status-banner {
  display: flex; gap: 32px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0; padding: 16px 20px; margin-bottom: 20px;
}
.status-item { display: flex; flex-direction: column; gap: 4px; }
.status-item .label { font-size: 11px; color: var(--e-ink-muted); text-transform: uppercase; }
.status-item .value { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.status-item .value.stage { color: var(--e-ink-text); font-size: 15px; }
.section-card {
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  padding: 20px; margin-bottom: 20px;
}
.section-card h3 { margin: 0 0 8px; font-size: 18px; color: var(--e-ink-text); }
.section-card.empty { border-style: dashed; color: var(--e-ink-muted); }
.hint { font-size: 13px; color: var(--e-ink-muted); margin: 0 0 16px; line-height: 1.6; }
.hint-warn { font-size: 12px; color: var(--e-ink-text); }
.players-inline { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.player-chip {
  padding: 6px 14px; border-radius: 0; background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); font-size: 13px;
}
.player-chip.final { border-color: var(--e-ink-rule); color: var(--e-ink-text); font-weight: 600; }
.player-chip.jury { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.round-step { border-top: 1px solid var(--e-ink-rule-soft); padding: 14px 0; }
.step-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.step-badge {
  background: var(--e-ink-panel); color: var(--e-ink-text); padding: 3px 10px; border-radius: 0; font-size: 12px; font-weight: 600;
}
.step-desc { font-size: 13px; color: var(--e-ink-muted); }
.step-done { font-size: 14px; color: var(--e-ink-text); font-weight: 600; }
.candidate-btns { display: flex; flex-wrap: wrap; gap: 8px; }
.cand-btn {
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 8px 16px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s;
}
.cand-btn:hover { background: var(--e-ink-panel); }
.cand-btn.random { border-style: dashed; color: var(--e-ink-muted); }
.cand-btn.pick { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.fhoh-pick { border-top: 1px solid var(--e-ink-rule-soft); padding: 16px 0; }
.fhoh-pick h4 { color: var(--e-ink-text); margin: 0 0 12px; font-size: 16px; }
.final-two { border-top: 1px solid var(--e-ink-rule); padding: 16px 0; }
.ftc-title { font-size: 15px; color: var(--e-ink-text); font-weight: 700; margin-bottom: 8px; }
.last-jury { font-size: 13px; color: var(--e-ink-muted); margin: 10px 0; }
.bb-btn {
  background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.finalists-vote { display: flex; gap: 16px; margin-bottom: 16px; }
.finalist-vote-card {
  flex: 1; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0;
  padding: 16px; text-align: center;
}
.finalist-name { font-size: 16px; color: var(--e-ink-text); font-weight: 600; margin-bottom: 8px; }
.finalist-votes .votes-num { font-size: 32px; font-weight: 700; color: var(--e-ink-text); }
.finalist-votes .votes-label { color: var(--e-ink-muted); font-size: 13px; margin-left: 4px; }
.jury-board { margin-bottom: 16px; }
.jury-vote-admin {
  margin: 12px 0 16px; padding: 12px; background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule); border-radius: 0;
}
.jury-vote-row {
  display: flex; align-items: center; gap: 10px; padding: 6px 4px;
  border-bottom: 1px solid var(--e-ink-rule-soft); flex-wrap: wrap;
}
.jury-vote-row.done { background: var(--e-ink-paper-tint); }
.jury-vote-name { min-width: 90px; font-size: 14px; color: var(--e-ink-text); }
.jury-vote-btns { display: flex; gap: 8px; }
.jury-vote-btns .cand-btn { padding: 4px 14px; font-size: 13px; }
.jury-vote-btns .cand-btn.active { background: var(--e-ink-panel); border-color: var(--e-ink-text); color: var(--e-ink-text); }
.jury-voted-tag { font-size: 12px; color: var(--e-ink-text); }
.board-title { font-size: 13px; color: var(--e-ink-muted); margin-bottom: 8px; }
.jury-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.action-row { margin: 12px 0; }
.voting-gate-row { display: flex; align-items: center; gap: 12px; }
.voting-open-tag { font-size: 13px; color: var(--e-ink-muted); background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); padding: 4px 12px; border-radius: 0; }
.champion-card {
  display: flex; align-items: center; gap: 16px; background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 20px;
}
.champ-icon { font-size: 40px; }
.champ-label { font-size: 12px; color: var(--e-ink-text); text-transform: uppercase; }
.champ-name { font-size: 22px; font-weight: 700; color: var(--e-ink-text); }
.champion-card .bb-btn { margin-left: auto; }
.champion-actions { margin-left: auto; display: flex; gap: 10px; flex-wrap: wrap; }
.champion-actions .bb-btn { margin-left: 0; }
.cand-btn.room { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.room-status {
  margin-top: 14px; padding: 12px 16px; background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule); border-radius: 0; display: flex; align-items: center; gap: 12px;
}
.room-status.finished { border-color: var(--e-ink-rule); }
.room-badge { font-size: 12px; font-weight: 700; color: var(--e-ink-muted); }
.room-info { flex: 1; font-size: 13px; color: var(--e-ink-muted); }
.reveal-admin { margin-top: 16px; padding: 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.reveal-progress { font-size: 13px; color: var(--e-ink-text); margin-bottom: 10px; }
.reveal-lines { display: flex; flex-direction: column; gap: 8px; }
.reveal-line { font-size: 14px; color: var(--e-ink-text); padding: 8px 12px; background: var(--e-ink-paper); border-radius: 0; border-left: 3px solid var(--e-ink-rule); }
.reveal-line.champion { font-size: 17px; font-weight: 700; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-left-color: var(--e-ink-rule); }
.reveal-line.dim { color: var(--e-ink-muted); border-left-color: var(--e-ink-rule); font-style: italic; }
.reveal-remaining { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.reveal-order { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--e-ink-rule-soft); }
.order-row { display: flex; align-items: center; gap: 8px; padding: 4px 0; font-size: 13px; color: var(--e-ink-text); }
.order-index { width: 20px; color: var(--e-ink-muted); }
.order-name { flex: 1; }
.mini-btn { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; cursor: pointer; padding: 2px 8px; }
.mini-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.reveal-enter-active { transition: all 0.5s ease; }
.reveal-enter-from { opacity: 0; transform: translateY(-8px); }
.bb-modal-overlay { position: fixed; inset: 0; background: var(--e-ink-scrim); display: flex; align-items: center; justify-content: center; z-index: 1000; }.bb-modal { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; max-width: 90vw; width: 680px; }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
</style>
