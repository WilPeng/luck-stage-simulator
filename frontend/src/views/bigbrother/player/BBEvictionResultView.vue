<template>
  <div class="bb-eviction-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>淘汰结果</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
          <span v-if="isHistory" class="history-tag">历史记录</span>
          <span v-else-if="isFuture" class="future-tag">未开始</span>
        </div>
      </div>
    </header>

    <!-- 淘汰夜宣布（管理员逐句手动揭晓） -->
    <div class="wb-results-board eviction-night-player">
      <div v-if="night" class="announce-stage">
        <template v-if="night.phase === 'announce'">
          <header class="eviction-night-heading">
            <h2>淘汰结果宣布</h2>
            <span role="status">已宣布 {{ announceLines.length }} 句</span>
          </header>
          <p v-if="!announceLines.length" class="eviction-night-wait">主持人即将开始宣布。</p>
          <TransitionGroup name="announce" tag="div" class="announce-lines">
            <div v-for="line in announceLines" :key="line.key" class="ann-line shown">
              {{ line.text }}
            </div>
          </TransitionGroup>
        </template>
        <template v-else>
          <div class="door-stage">
            <h2>淘汰结果已公布</h2>
            <div class="door-icon"><BBIcon name="door" /></div>
            <div v-for="e in night.evicted" :key="e.id" class="door-name">{{ e.name }}</div>
            <div class="door-votes">{{ nightVotePattern }}</div>
          </div>
        </template>
      </div>

      <div v-else-if="isHistory && evictionResult" class="result-section">
        <div class="result-card">
          <div class="result-icon"><BBIcon name="door" /></div>
          <div class="result-info">
            <div class="result-name">{{ evictionResult.evictedName }}</div>
            <div class="result-votes">{{ votePattern(evictionResult) }}</div>
            <div v-if="isMe(evictionResult.evictedName)" class="me-evicted">你被淘汰了！</div>
          </div>
        </div>
      </div>
      <div v-else class="empty-card">
        <h2>等待结果公布</h2>
        <p>淘汰夜开始后，主持人的宣布会逐句显示在这里。</p>
      </div>

      <div v-if="nomination && isHistory" class="nomination-summary wb-panel">
        <h3>被提名人</h3>
        <div class="nominees-list">
          <div v-for="(name, i) in (nomination.nomineeNames || [])" :key="i" class="nominee-chip">{{ name }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useRoute } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { useBbRealtimeStore } from '../../../stores/bbRealtimeStore'
import { bbGetEvictionHistory, bbGetNominationHistory, bbGetEvictionNight } from '../../../services/bbApi'
import type { BBEviction } from '../../../types/bigbrother'

const route = useRoute()
const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()
const realtime = useBbRealtimeStore()

const roundNum = computed(() => Number(route.params.round) || 1)
const isHistory = computed(() => seasonStore.isStageCompleted(roundNum.value, 'eviction'))
const isFuture = computed(() => seasonStore.getStageStatus(roundNum.value, 'eviction') === 'future')

const evictionResult = ref<BBEviction | null>(null)
const nomination = ref<any>(null)
const night = ref<any>(null)

const announceLines = computed(() => {
  const n = night.value
  if (!n || !Array.isArray(n.segments)) return []
  return n.segments.slice(0, n.released || 0).map((s: any, i: number) => ({
    key: `${n.round}-${i}`,
    text: s.text
  }))
})

// 票型：始终显示全部票数（位数 = 最终提名人数），如 3-0-0
function votePattern(e: any): string {
  if (e?.voteResults?.length) return e.voteResults.map((v: any) => v.votes).join('-')
  if (e && e.voteCount != null) return e.otherVotes != null ? `${e.voteCount}-${e.otherVotes}` : String(e.voteCount)
  return ''
}

const nightVotePattern = computed(() => {
  const n = night.value
  if (!n) return ''
  if (Array.isArray(n.voteTally) && n.voteTally.length) return n.voteTally.join('-')
  return `${n.big ?? 0}-${n.small ?? 0}`
})

function isMe(name: string): boolean { return name === authStore.currentUser?.name }

async function loadNight() {
  try {
    const r = await bbGetEvictionNight()
    night.value = (r.night && r.night.round === roundNum.value) ? r.night : null
  } catch {}
}

async function loadData() {
  try {
    const history = await bbGetEvictionHistory()
    const roundKey = `round-${roundNum.value}`
    evictionResult.value = history.find(h => h.roundId === roundKey) || null
  } catch {}
  try {
    const nHistory = await bbGetNominationHistory()
    const roundKey = `round-${roundNum.value}`
    nomination.value = nHistory.find(h => h.roundId === roundKey) || null
  } catch {}
  await loadNight()
}

watch(() => realtime.lastEvictionNight, (v) => {
  night.value = (v && v.round === roundNum.value) ? v : null
})

useBbRefresh(loadData, '/eviction/result', '/eviction/night/start', '/eviction/restore', '/nomination', '/round-twist', '/season/reset')
onMounted(loadData)
</script>

<style scoped>
.bb-eviction-player { max-width: 600px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.history-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.future-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.result-section { margin-top: 16px; }
.result-card { display: flex; align-items: center; gap: 16px; padding: 24px; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; }
.result-icon { font-size: 48px; }
.result-name { font-size: 22px; font-weight: 600; color: var(--e-ink-muted); }
.result-votes { font-size: 14px; color: var(--e-ink-muted); margin-top: 4px; }
.me-evicted { margin-top: 8px; font-size: 14px; color: var(--e-ink-muted); font-weight: 600; }
.empty-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 40px; text-align: center; margin-top: 20px; }
.empty-card p { color: var(--e-ink-muted); }
.nomination-summary { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-top: 20px; }
.nomination-summary h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.nominees-list { display: flex; gap: 12px; flex-wrap: wrap; }
.nominee-chip { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 8px 16px; font-size: 14px; color: var(--e-ink-text); }
.announce-stage { margin-top: 16px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 28px 24px; text-align: center; }
.announce-title { color: var(--e-ink-text); font-size: 14px; margin-bottom: 18px; }
.announce-lines { display: flex; flex-direction: column; }
.ann-line { min-height: 44px; display: flex; align-items: center; justify-content: center; font-size: 26px; font-weight: 700; color: var(--e-ink-text); }
.ann-line.shown { animation: fadeIn 0.6s ease both; }
.announce-enter-active { transition: all 0.5s ease; }
.announce-enter-from { opacity: 0; transform: translateY(8px); }
.door-stage { text-align: center; }
.door-icon { font-size: 64px; margin-bottom: 12px; }
.door-name { font-size: 30px; font-weight: 700; color: var(--e-ink-muted); }
.door-votes { margin-top: 8px; font-size: 18px; color: var(--e-ink-muted); }
@keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
</style>
