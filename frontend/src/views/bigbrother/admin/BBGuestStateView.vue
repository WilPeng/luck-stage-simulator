<template>
  <div class="bb-guest-state wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>房客睡眠 / 洗澡记录</h1>
        <div class="wb-meta">
          <span class="today">
            今天：{{ today }}
            <template v-if="sleepWindowStart && sleepWindowEnd"> · 睡觉窗口 {{ sleepWindowStart }} - {{ sleepWindowEnd }}</template>
          </span>
        </div>
      </div>
    </header>

    <section class="guest-observation" aria-label="房客状态">
      <header class="wb-panel observation-summary">
        <div><span>房客</span><strong>{{ houseguests.length }}</strong></div>
        <div><span>睡眠中</span><strong>{{ houseguests.filter(g => g.isSleeping).length }}</strong></div>
        <div><span>洗澡中</span><strong>{{ houseguests.filter(g => g.isShowering).length }}</strong></div>
      </header>
      <div v-if="!houseguests.length" class="wb-panel observation-empty">暂无房客</div>
      <div class="observation-grid">
        <article v-for="g in houseguests" :key="g.id" class="wb-panel observation-person">
          <header class="observation-person-head">
            <div class="name-cell-inner">
              <BBAvatar :name="g.name" :avatar="g.avatar" size="sm" />
              <span>{{ g.name }}</span>
            </div>
            <span class="status-tag" :class="g.status">{{ statusLabel(g.status) }}</span>
            <span class="observation-room">{{ roomName(g.currentRoomId) }}</span>
          </header>
          <section class="observation-kind">
            <h2>睡眠</h2>
            <div class="observation-labels">
              <span class="badge" :class="g.sleepCompleted ? 'ok' : 'none'" :title="g.sleepCycleDate ? '睡眠周期：' + g.sleepCycleDate : ''">
                {{ g.sleepCompleted ? '已完成' : '未完成' }}
              </span>
              <span v-if="g.isSleeping" class="badge sleeping" :title="g.wakeAt ? '醒来：' + formatTime(g.wakeAt) : ''">睡眠中</span>
              <span v-else class="badge none">清醒</span>
              <span v-if="g.sleepStartedAt">入睡 {{ formatTime(g.sleepStartedAt) }}</span>
            </div>
            <div class="observation-actions">
              <button v-if="g.isSleeping" class="bb-btn-xs danger" @click="sleep(g, 'end')">立即结束睡觉</button>
              <button v-else class="bb-btn-xs" @click="sleep(g, 'start')">立即开始睡觉</button>
              <button v-if="g.sleepCompleted" class="bb-btn-xs" @click="sleep(g, 'clear')">清除本轮已睡</button>
              <button v-else class="bb-btn-xs" @click="sleep(g, 'mark')">标记本轮已睡</button>
            </div>
          </section>
          <section class="observation-kind">
            <h2>洗澡</h2>
            <div class="observation-labels">
              <span v-if="cooldownActive(g)" class="badge cooling" :title="'可再次洗澡：' + formatTime(g.showerCooldownUntil)">
                冷却 {{ cooldownText(g) }}
              </span>
              <span v-else class="badge none">可洗</span>
              <span v-if="g.isShowering" class="badge showering" :title="g.showerStartedAt ? '开始：' + formatTime(g.showerStartedAt) : ''">洗澡中</span>
              <span v-else class="badge none">空闲</span>
            </div>
            <div class="observation-actions">
              <button v-if="g.isShowering" class="bb-btn-xs danger" @click="shower(g, 'end')">立即结束洗澡</button>
              <button v-else class="bb-btn-xs" @click="shower(g, 'start')">立即开始洗澡</button>
              <button v-if="cooldownActive(g)" class="bb-btn-xs" @click="shower(g, 'clear')">清除洗澡冷却</button>
            </div>
          </section>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { bbAdminGuestStates, bbAdminSleepAction, bbAdminShowerAction, bbGetHouseRooms } from '../../../services/bbHouseApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'

const guests = ref<any[]>([])
const rooms = ref<any[]>([])
const today = ref('')
const sleepWindowStart = ref('')
const sleepWindowEnd = ref('')
let timer: ReturnType<typeof setInterval> | null = null

const houseguests = computed(() => guests.value.filter(g => g.role !== 'admin'))

function roomName(id: string) {
  return rooms.value.find(r => r.id === id)?.name || id
}
function statusLabel(s: string) {
  return ({ active: '在住', evicted: '淘汰', jury: '陪审', f2: '决赛二人', walked: '退赛' } as Record<string, string>)[s] || s || ''
}
function formatTime(t: string) {
  if (!t) return ''
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function load() {
  try {
    const res: any = await bbAdminGuestStates()
    if (Array.isArray(res)) {
      guests.value = res
      today.value = localToday()
    } else {
      guests.value = res?.guests || []
      today.value = res?.today || localToday()
      sleepWindowStart.value = res?.sleepWindowStart || ''
      sleepWindowEnd.value = res?.sleepWindowEnd || ''
    }
  } catch {}
}

function cooldownActive(g: any) {
  return !!(g.showerCooldownUntil && new Date(g.showerCooldownUntil).getTime() > Date.now())
}

function cooldownText(g: any) {
  if (!g.showerCooldownUntil) return ''
  const ms = new Date(g.showerCooldownUntil).getTime() - Date.now()
  if (ms <= 0) return ''
  const mins = Math.ceil(ms / 60000)
  if (mins < 60) return `${mins}分钟`
  return `${Math.floor(mins / 60)}小时${mins % 60}分`
}
function localToday() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

async function sleep(g: any, action: 'start' | 'end' | 'mark' | 'clear') {
  try { await bbAdminSleepAction(g.id, action); await load() } catch (e: any) { alert(e?.message || '失败') }
}
async function shower(g: any, action: 'start' | 'end' | 'mark' | 'clear') {
  try { await bbAdminShowerAction(g.id, action); await load() } catch (e: any) { alert(e?.message || '失败') }
}

onMounted(async () => {
  try { rooms.value = await bbGetHouseRooms() || [] } catch {}
  await load()
  timer = setInterval(load, 8000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.bb-guest-state { max-width: 1200px; margin: 0 auto; padding: 24px; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.page-header h1 { font-size: 22px; color: var(--e-ink-text); margin: 0; }
.today { color: var(--e-ink-muted); font-size: 13px; }
.table-wrapper { overflow-x: auto; }
.state-table { width: 100%; min-width: 960px; border-collapse: collapse; table-layout: auto; }
.state-table th, .state-table td { padding: 10px 12px; text-align: left; vertical-align: middle; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 13px; color: var(--e-ink-text); white-space: nowrap; }
.state-table th { color: var(--e-ink-muted); font-size: 12px; }
.name-cell { vertical-align: middle; }
.name-cell-inner { display: flex; align-items: center; gap: 8px; }
.status-tag { padding: 1px 8px; border-radius: 0; font-size: 11px; }
.status-tag.active { background: var(--e-ink-panel); color: var(--e-ink-text); }
.status-tag.evicted { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.status-tag.jury { background: var(--e-ink-panel); color: var(--e-ink-text); }
.status-tag.walked { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.badge { padding: 2px 10px; border-radius: 0; font-size: 11px; }
.badge.ok { background: var(--e-ink-panel); color: var(--e-ink-text); }
.badge.sleeping { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.badge.showering { background: var(--e-ink-panel); color: var(--e-ink-text); }
.badge.cooling { background: var(--e-ink-panel); color: var(--e-ink-text); }
.badge.none { background: var(--e-ink-paper-tint); color: var(--e-ink-muted); }
.actions { vertical-align: middle; }
.actions-inner { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.bb-btn-xs { padding: 3px 10px; font-size: 11px; background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); border-radius: 0; cursor: pointer; }
.bb-btn-xs:hover { background: var(--e-ink-panel); }
.bb-btn-xs.danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-xs.danger:hover { background: var(--e-ink-panel); }
.empty { text-align: center; color: var(--e-ink-muted); padding: 30px; }
</style>
