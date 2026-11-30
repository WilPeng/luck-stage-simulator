<template>
  <div class="mg-observer">
    <div class="obs-header">
      <span class="obs-title">👁 实时观战</span>
      <span v-if="room" class="obs-name">{{ room.minigameName || room.minigameId }}</span>
      <span class="obs-status" :class="status">{{ statusText }}</span>
      <span class="obs-conn" :class="{ on: connected }">{{ connected ? '● 已连接' : '○ 连接中…' }}</span>
    </div>

    <div v-if="!roomId" class="obs-empty">暂无进行中的比赛</div>
    <template v-else>
      <ContestStandings :key="roomId" :players="playerRows" :states="rankingStates"
        :game-id="progress?.minigameId || room?.minigameId || ''" :mode="adminView?.mode"
        :target="progress?.targetScore ?? room?.targetScore ?? 0" :winners="winningIds"
        :selected="focusedPlayer" :final="status === 'finished'" :live-active="status === 'playing'" inspectable @inspect="focusPlayer" />
      <nav class="obs-tabs" aria-label="观战内容">
        <button type="button" :aria-pressed="tab === 'board'" @click="tab = 'board'">完整局面</button>
        <button type="button" :aria-pressed="tab === 'events'" @click="tab = 'events'">事件记录</button>
      </nav>
      <p v-if="tab === 'board' && !adminView" class="obs-empty">等待比赛局面…</p>

      <div v-if="tab === 'board' && adminView" class="obs-admin">
        <div class="obs-admin-title">🔎 完整局面（管理员视角 · 含隐藏信息）</div>

        <!-- 弹珠得分：地图与所有落点 -->
        <div v-if="adminView.type === 'marble-score' && adminView.map" class="oa-marble">
          <MarbleMap :map="adminView.map" :throws="adminView.throws || []" />
          <div class="oa-marble-note">出界区 0 分 · 数字 = 选手编号 · 颜色 = 选手专属颜色</div>
        </div>

        <!-- 毒酒：图形化转盘盘面（含毒酒位置） -->
        <PoisonDrinkSpectator v-if="adminView.type === 'poison-drink' && adminView.board" :board="adminView.board" />

        <!-- 拼图：所有选手盘面 -->
        <JigsawSpectator v-else-if="adminView.type === 'jigsaw' && adminView.board" :board="adminView.board" />

        <!-- 记忆翻牌：所有选手牌面 -->
        <MemoryMatchSpectator v-else-if="adminView.type === 'memory-match' && adminView.board" :board="adminView.board" />

        <!-- 藏否决权牌寻宝赛：管理员全图透视 -->
        <HideAndGoVetoSpectator v-else-if="adminView.type === 'hide-and-go-veto' && adminView.board" :board="adminView.board" />

        <!-- 出包魔法师 -->
        <template v-else-if="Array.isArray(adminView.players) && adminView.tower">
          <div class="oa-players">
            <div v-for="p in adminView.players" :key="p.playerId" class="oa-p"
              :class="{ turn: p.isTurn, dead: !p.alive }">
              <BBAvatar :name="p.name" size="sm" />
              <div class="oa-body">
                <div class="oa-line1">
                  <span class="oa-name">{{ p.name }}</span>
                  <span v-if="p.isTurn" class="oa-turn">🎯 行动</span>
                  <span v-if="!p.alive" class="oa-dead">出局</span>
                </div>
                <div class="oa-stats">❤ {{ p.hp }}/{{ p.maxHp }} · 🦉 {{ p.owls?.length || 0 }} · ⭐ {{ p.scoreTotal }}</div>
                <div class="oa-hand">
                  <span v-for="(c, i) in p.hand" :key="i" class="oa-card">{{ c }}</span>
                  <span v-if="!p.hand || !p.hand.length" class="oa-none">无牌</span>
                </div>
              </div>
            </div>
          </div>
          <div class="oa-tower">
            <span v-for="(t, id) in adminView.tower" :key="id" class="oa-tower-item">
              法术{{ id }} 余 {{ t.remaining }}/{{ t.total }}
            </span>
          </div>
        </template>

        <!-- Stay or Fold -->
        <template v-else-if="adminView.scores && adminView.estimates !== undefined">
          <div class="oa-sub">第 {{ adminView.round }} 轮 · {{ phaseLabel(adminView.phase) }} · 目标 {{ adminView.target }} · 真实数量 {{ adminView.trueCount }}</div>
          <div class="oa-list">
            <div v-for="p in playerRows" :key="p.playerId" class="oa-row">
              <span class="oa-name">{{ p.playerName }}</span>
              <span>估算 {{ adminView.estimates?.[p.playerId] ?? '-' }}</span>
              <span>选择 {{ adminView.decisions?.[p.playerId] || '-' }}</span>
              <span>差值 {{ adminView.diffs?.[p.playerId] ?? '-' }}</span>
              <span>分 {{ adminView.scores?.[p.playerId] ?? 0 }}</span>
              <span :class="{ 'oa-dead': adminView.eliminated?.includes(p.playerId) }">
                {{ adminView.eliminated?.includes(p.playerId) ? '淘汰' : (adminView.alive?.includes(p.playerId) ? '存活' : '-') }}
              </span>
            </div>
          </div>
        </template>

        <div v-else-if="adminView.type === 'poker17'" class="poker-table">
          {{ adminView.phaseLabel }} · 底池 {{ adminView.pot }} · 牌库余 {{ adminView.deckRemaining }} 张
        </div>
        <pre v-else-if="!isGenericView" class="oa-json">{{ pretty(adminView) }}</pre>

        <!-- 通用：摘要 + 每位选手字段 -->
        <template v-else>
          <div v-if="summaryEntries.length" class="oa-summary">
            <div v-for="e in summaryEntries" :key="e.k" class="oa-srow">
              <span class="oa-sk">{{ e.k }}</span>
              <span class="oa-sv">{{ e.text }}</span>
            </div>
          </div>
          <div class="oa-list">
            <div v-for="p in playerRows" :key="p.playerId" class="oa-p2">
              <div class="oa-p2-head">
                <BBAvatar :name="p.playerName" size="sm" />
                <span class="oa-name">{{ p.playerName }}</span>
                <span class="oa-label2">{{ p.label || '' }}</span>
              </div>
              <div class="oa-fields">
                <span v-for="(val, k) in (adminView.players[p.playerId] || {})" :key="k" class="oa-f">
                  <b>{{ k }}：</b>{{ fmtVal(val) }}
                </span>
                <span v-if="!Object.keys(adminView.players[p.playerId] || {}).length" class="oa-none">—</span>
              </div>
            </div>
          </div>
        </template>
      </div>

      <div v-if="tab === 'events'" class="obs-events">
        <div class="events-title">📜 事件记录（{{ visibleEvents.length }} / {{ events.length }}）</div>
        <label class="event-player">选手
          <select v-model="focusedPlayer"><option value="">全部选手</option>
            <option v-for="p in playerRows" :key="p.playerId" :value="p.playerId">{{ p.playerName }}</option>
          </select>
        </label>
        <p v-if="earlierEventCount">加入前还有 {{ earlierEventCount }} 条更早记录，可在赛后复盘查看。</p>
        <label class="event-player">事件类型
          <select v-model="eventType"><option value="">全部类型</option>
            <option v-for="type in eventTypes" :key="type" :value="type">{{ eventLabel(type) }}</option>
          </select>
        </label>
        <div class="events-scroll">
          <div v-for="(e, i) in visibleEvents" :key="i" class="ev-row" :class="e.type">
            <span class="ev-time">{{ fmtTime(e.t) }}</span>
            <div class="ev-text">{{ e.text }}
              <details v-if="e.data != null"><summary>操作详情</summary><pre class="oa-json">{{ pretty(e.data) }}</pre></details>
            </div>
          </div>
          <div v-if="!visibleEvents.length" class="ev-empty">暂无符合条件的事件</div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch, ref } from 'vue'
import { useMinigameSocket } from '../../composables/useMinigameSocket'
import ContestStandings from './minigames/ContestStandings.vue'
import BBAvatar from './BBAvatar.vue'
import PoisonDrinkSpectator from './minigames/PoisonDrinkSpectator.vue'
import JigsawSpectator from './minigames/JigsawSpectator.vue'
import MemoryMatchSpectator from './minigames/MemoryMatchSpectator.vue'
import HideAndGoVetoSpectator from './minigames/HideAndGoVetoSpectator.vue'
import MarbleMap from './minigames/MarbleMap.vue'

const props = defineProps<{
  roomId: string | null
  room?: any
}>()

const tab = ref('board')
const focusedPlayer = ref('')
const eventType = ref('')
const roomRef = ref<string | null>(props.roomId)
const { connected, progress, events, earlierEventCount, winner, finished, adminView, connect, disconnect } = useMinigameSocket(roomRef)

function phaseLabel(p: string) {
  return ({ show: '展示', estimate: '估算', reveal: '公布估算', decide: 'Stay/Fold', resolve: '结算' } as Record<string, string>)[p] || p || ''
}
function pretty(d: any) { try { return JSON.stringify(d, null, 2) } catch { return String(d) } }

const isGenericView = computed(() => {
  const av: any = adminView.value
  return !!(av && av.players && !Array.isArray(av.players) && typeof av.players === 'object'
    && !(av.scores && av.estimates !== undefined))
})
const summaryEntries = computed(() => {
  const s = adminView.value?.summary
  if (!s || typeof s !== 'object') return []
  return Object.entries(s).map(([k, v]) => ({ k, text: fmtVal(v) }))
})
function fmtVal(v: any): string {
  if (v == null || v === '') return '—'
  if (Array.isArray(v)) return v.length ? v.join('、') : '—'
  if (typeof v === 'object') { try { return JSON.stringify(v) } catch { return '—' } }
  return String(v)
}

const status = computed(() => finished.value ? 'finished' : progress.value?.status || props.room?.status || '')
const statusText = computed(() => ({
  waiting: '等待开始',
  countdown: '倒计时',
  playing: '进行中',
  paused: '已暂停',
  finished: '已结束'
} as Record<string, string>)[status.value] || status.value || '')

const playerRows = computed(() => {
  const pr = progress.value
  const states = pr?.states || {}
  return (pr?.participants || props.room?.participants || []).map((p: any) => ({
    playerId: p.playerId,
    playerName: p.playerName,
    avatar: p.avatar || null,
    ...(states[p.playerId] || {})
  }))
})

const winningIds = computed(() => [
  winner.value?.playerId || progress.value?.winner?.playerId,
  ...(progress.value?.winners || []).map((p: any) => typeof p === 'string' ? p : p.playerId)
].filter(Boolean) as string[])
const rankingStates = computed(() => Object.fromEntries(playerRows.value.map((player: any) => {
  const view = adminView.value
  const state = progress.value?.states?.[player.playerId] || {}
  const boardPlayer = view?.board?.players?.find((p: any) => p.playerId === player.playerId)
  return [player.playerId, {
    ...state,
    alive: state.alive ?? (Array.isArray(view?.alive) ? view.alive.includes(player.playerId) : undefined),
    eliminated: state.eliminated ?? boardPlayer?.eliminated
  }]
})))
const eventTypes = computed<string[]>(() => [...new Set(events.value.map(e => String(e.type)).filter(Boolean))])
const visibleEvents = computed(() => events.value
  .filter(e => (!focusedPlayer.value || e.playerId === focusedPlayer.value) && (!eventType.value || e.type === eventType.value))
  .reverse())
function eventLabel(type: string) {
  return ({ game_start: '开始', game_end: '结算', game_stop: '停止', answer: '回答', round: '回合', eliminate: '淘汰', action: '操作' } as Record<string,string>)[type] || type
}
function focusPlayer(id: string) {
  focusedPlayer.value = focusedPlayer.value === id ? '' : id
  eventType.value = ''
  tab.value = 'events'
}
function fmtTime(t: number) {
  if (!t) return ''
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

onMounted(connect)

watch(() => props.roomId, (v) => {
  disconnect()
  tab.value = 'board'
  focusedPlayer.value = ''
  eventType.value = ''
  roomRef.value = v
  if (v) connect()
})
</script>

<style scoped>
.obs-tabs {display:flex;gap:7px;margin:12px 0}
.obs-tabs button,.event-player select {border:1px solid #7e6b9a;border-radius:6px;padding:7px 10px;background:#251b37;color:#e6d8fa}
.obs-tabs button[aria-pressed=true] {background:#4a3b62}
.event-player {display:flex;align-items:center;gap:8px;margin:8px 0;color:#e6d8fa}
.poker-table {padding:16px;border-radius:14px;background:#204c40;color:#f6f8f2}

.mg-observer { background: #1b1130; border: 1px solid #4488ff44; border-radius: 12px; padding: 16px; }
.obs-header { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
.obs-title { font-size: 15px; font-weight: 700; color: #4488ff; }
.obs-name { font-size: 13px; color: #cfc4ea; }
.obs-status { font-size: 12px; padding: 2px 10px; border-radius: 6px; background: #ffffff10; color: #a99bd0; }
.obs-status.playing { background: #b39bff22; color: #b39bff; }
.obs-status.paused { background: #e6c98822; color: #e6c988; }
.obs-status.finished { background: #ff444422; color: #ff4444; }
.obs-conn { margin-left: auto; font-size: 11px; color: #6b5f92; }
.obs-conn.on { color: #b39bff; }
.obs-empty, .ev-empty { color: #6b5f92; font-size: 13px; padding: 16px 0; text-align: center; }
.obs-events { border-top: 1px solid #ffffff10; padding-top: 12px; }
.events-title { font-size: 13px; color: #b3a6d6; margin-bottom: 8px; }
.events-scroll { max-height: 320px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.ev-row { display: flex; gap: 10px; font-size: 13px; padding: 5px 8px; background: #ffffff05; border-radius: 6px; }
.ev-row.eliminate { background: #ff444414; }
.ev-row.finish, .ev-row.game_end { background: #e6c98814; }
.ev-row.round { background: #4488ff12; }
.ev-time { color: #6b5f92; font-size: 11px; font-variant-numeric: tabular-nums; }
.ev-text { color: #ddd; }
.obs-admin { border-top: 1px solid #ffffff10; padding-top: 12px; margin-bottom: 12px; }
.obs-admin-title { font-size: 13px; color: #4488ff; margin-bottom: 10px; font-weight: 600; }
.oa-marble { width: 100%; max-width: 420px; margin-bottom: 12px; }
.oa-marble-note { font-size: 10.5px; color: #8f83b8; margin-top: 5px; text-align: center; }
.oa-players { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
.oa-p { display: flex; gap: 8px; padding: 8px 10px; background: #ffffff06; border: 1px solid #ffffff12; border-radius: 8px; }
.oa-p.turn { border-color: #b39bff; background: #b39bff10; }
.oa-p.dead { opacity: 0.5; }
.oa-body { flex: 1; min-width: 0; }
.oa-line1 { display: flex; align-items: center; gap: 8px; }
.oa-name { font-size: 13px; color: #ece7fb; font-weight: 600; }
.oa-turn { font-size: 11px; color: #b39bff; }
.oa-dead { color: #ff6b6b; font-size: 11px; }
.oa-stats { font-size: 12px; color: #b9c6e6; margin: 3px 0; }
.oa-hand { display: flex; flex-wrap: wrap; gap: 4px; }
.oa-card { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 30px; background: #2a1a4a; border: 1px solid #b39bff55; border-radius: 4px; color: #ece7fb; font-weight: 700; font-size: 12px; }
.oa-none { color: #6b5f92; font-size: 12px; }
.oa-tower { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.oa-tower-item { font-size: 11px; color: #e0d7ff; background: #ffffff08; border-radius: 6px; padding: 2px 8px; }
.oa-sub { font-size: 12px; color: #b9c6e6; margin-bottom: 8px; }
.oa-list { display: flex; flex-direction: column; gap: 4px; }
.oa-row { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12.5px; color: #cfc4ea; padding: 5px 8px; background: #ffffff05; border-radius: 6px; }
.oa-json { max-height: 260px; overflow: auto; font-size: 11px; color: #b9c6e6; background: #120a22; border-radius: 6px; padding: 8px; white-space: pre-wrap; word-break: break-all; }
@media (max-width: 480px) {
  .oa-players { grid-template-columns: 1fr; }
}
.oa-summary { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
.oa-srow { display: flex; gap: 8px; font-size: 12.5px; color: #cfc4ea; }
.oa-sk { color: #b3a6d6; min-width: 72px; }
.oa-sv { color: #e6e6ff; flex: 1; word-break: break-word; }
.oa-p2 { background: #ffffff06; border: 1px solid #ffffff12; border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; }
.oa-p2-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.oa-label2 { margin-left: auto; font-size: 12px; color: #b3a6d6; }
.oa-fields { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12.5px; color: #e0d7ff; }
.oa-f b { color: #b3a6d6; font-weight: 500; }
</style>
