<template>
  <div class="mg-observer">
    <div class="obs-header">
      <span class="obs-title"><BBIcon name="eye" /> 实时观战</span>
      <span v-if="room" class="obs-name">{{ room.minigameName || room.minigameId }}</span>
      <span class="obs-status" :class="status">{{ statusText }}</span>
      <span v-if="roomId && !connected" class="obs-conn">正在连接…</span>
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
        <div class="obs-admin-title"><BBIcon name="search" /> 完整局面（管理员视角 · 含隐藏信息）</div>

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
                  <span v-if="p.isTurn" class="oa-turn"><BBIcon name="target" /> 行动</span>
                  <span v-if="!p.alive" class="oa-dead">出局</span>
                </div>
                <div class="oa-stats"><BBIcon name="heart" /> {{ p.hp }}/{{ p.maxHp }} · <BBIcon name="circle" /> {{ p.owls?.length || 0 }} · <BBIcon name="star" /> {{ p.scoreTotal }}</div>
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
        <p v-else-if="!isGenericView" class="obs-empty">此比赛的操作记录可在「事件记录」查看。</p>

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
        <div class="events-title"><BBIcon name="list" /> 事件记录（{{ visibleEvents.length }} / {{ events.length }}）</div>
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
              <details v-if="e.details.length" class="minigame-event-details">
                <summary>操作详情</summary>
                <dl>
                  <div v-for="field in e.details" :key="field.key">
                    <dt>{{ field.label }}</dt>
                    <dd>{{ field.value }}</dd>
                  </div>
                </dl>
              </details>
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
import { minigameEventDetails } from '../../utils/minigameEventDetails'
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
  .reverse()
  .map(e => ({ ...e, details: minigameEventDetails(e.data) })))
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
.obs-tabs button,.event-player select {border:1px solid var(--e-ink-rule);border-radius:0;padding:7px 10px;background:var(--e-ink-panel);color:var(--e-ink-text)}
.obs-tabs button[aria-pressed=true] {background:var(--e-ink-panel)}
.event-player {display:flex;align-items:center;gap:8px;margin:8px 0;color:var(--e-ink-text)}
.poker-table {padding:16px;border-radius:0;background:var(--e-ink-panel);color:var(--e-ink-text)}

.mg-observer { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 16px; }
.obs-header { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
.obs-title { font-size: 15px; font-weight: 700; color: var(--e-ink-muted); }
.obs-name { font-size: 13px; color: var(--e-ink-text); }
.obs-status { font-size: 12px; color: var(--bb-text-secondary); }
.obs-conn { margin-left: auto; font-size: 11px; color: var(--e-ink-muted); }
.obs-empty, .ev-empty { color: var(--e-ink-muted); font-size: 13px; padding: 16px 0; text-align: center; }
.obs-events { border-top: 1px solid var(--e-ink-rule-soft); padding-top: 12px; }
.events-title { font-size: 13px; color: var(--e-ink-muted); margin-bottom: 8px; }
.events-scroll { max-height: 320px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.ev-row { display: flex; gap: 10px; font-size: 13px; padding: 5px 8px; background: var(--e-ink-paper-tint); border-radius: 0; }
.ev-row.eliminate { background: var(--e-ink-paper-tint); }
.ev-row.finish, .ev-row.game_end { background: var(--e-ink-paper-tint); }
.ev-row.round { background: var(--e-ink-paper-tint); }
.ev-time { color: var(--e-ink-muted); font-size: 11px; font-variant-numeric: tabular-nums; font-family:var(--e-ink-mono); }
.ev-text { color: var(--e-ink-text); }
.obs-admin { border-top: 1px solid var(--e-ink-rule-soft); padding-top: 12px; margin-bottom: 12px; }
.obs-admin-title { font-size: 13px; color: var(--e-ink-muted); margin-bottom: 10px; font-weight: 600; }
.oa-marble { width: 100%; max-width: 420px; margin-bottom: 12px; }
.oa-marble-note { font-size: 10.5px; color: var(--e-ink-muted); margin-top: 5px; text-align: center; }
.oa-players { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
.oa-p { display: flex; gap: 8px; padding: 8px 10px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; }
.oa-p.turn { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.oa-p.dead { opacity: 0.5; }
.oa-body { flex: 1; min-width: 0; }
.oa-line1 { display: flex; align-items: center; gap: 8px; }
.oa-name { font-size: 13px; color: var(--e-ink-text); font-weight: 600; }
.oa-turn { font-size: 11px; color: var(--e-ink-text); }
.oa-dead { color: var(--e-ink-muted); font-size: 11px; }
.oa-stats { font-size: 12px; color: var(--e-ink-text); margin: 3px 0; }
.oa-hand { display: flex; flex-wrap: wrap; gap: 4px; }
.oa-card { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 30px; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-weight: 700; font-size: 12px; }
.oa-none { color: var(--e-ink-muted); font-size: 12px; }
.oa-tower { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.oa-tower-item { font-size: 11px; color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-radius: 0; padding: 2px 8px; }
.oa-sub { font-size: 12px; color: var(--e-ink-text); margin-bottom: 8px; }
.oa-list { display: flex; flex-direction: column; gap: 4px; }
.oa-row { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12.5px; color: var(--e-ink-text); padding: 5px 8px; background: var(--e-ink-paper-tint); border-radius: 0; }
@media (max-width: 480px) {
  .oa-players { grid-template-columns: 1fr; }
}
.oa-summary { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
.oa-srow { display: flex; gap: 8px; font-size: 12.5px; color: var(--e-ink-text); }
.oa-sk { color: var(--e-ink-muted); min-width: 72px; }
.oa-sv { color: var(--e-ink-text); flex: 1; word-break: break-word; }
.oa-p2 { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 8px 10px; margin-bottom: 6px; }
.oa-p2-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.oa-label2 { margin-left: auto; font-size: 12px; color: var(--e-ink-muted); }
.oa-fields { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12.5px; color: var(--e-ink-text); }
.oa-f b { color: var(--e-ink-muted); font-weight: 500; }
</style>
