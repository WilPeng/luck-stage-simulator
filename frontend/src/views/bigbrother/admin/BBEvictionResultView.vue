<template>
  <div class="bb-eviction-admin wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>淘汰结果</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ $route.params.round }}周</span>
        </div>
      </div>
    </header>

    <div v-if="lastEviction" class="eviction-result-card">
      <div class="result-icon"><BBIcon name="door" /></div>
      <div class="result-info">
        <div class="result-label">最新淘汰结果</div>
        <div class="result-name">{{ lastEviction.evictedName }}</div>
        <div class="result-votes">{{ votePattern(lastEviction) }}</div>
      </div>
    </div>

    <div v-if="twistInfo && (twistInfo.isTripleEviction || twistInfo.isKarmicPawnship)" class="twist-info-bar">
      <span v-if="twistInfo.isTripleEviction" class="twist-item triple">三重献祭：本轮将淘汰得票最高的 2 人</span>
      <span v-if="twistInfo.isKarmicPawnship" class="twist-item karmic"><BBIcon name="scales" /> 因果报应：被提名但未被淘汰的幸存者将自动成为下轮 HOH</span>
    </div>

    <div class="eviction-night-desk">
      <section class="action-section wb-panel night-console">
        <h2>{{ !night ? '准备淘汰夜' : night.phase === 'announce' ? '宣布淘汰结果' : '淘汰夜已开门' }}</h2>
        <div class="action-buttons">
          <template v-if="!night">
            <div class="mode-select">
              <span class="ms-label">宣布句数：</span>
              <label><input type="radio" :value="3" v-model.number="sentenceMode" /> 3 句（直接宣布淘汰者）</label>
              <label><input type="radio" :value="5" v-model.number="sentenceMode" /> 5 句（先宣布安全者，再宣布淘汰者）</label>
            </div>
            <button class="bb-btn bb-btn-danger" @click="startNight" :disabled="(voteData.votes?.length || 0) === 0 || starting">
              <BBIcon name="moon" /> {{ starting ? '处理中...' : '开始淘汰夜（锁票）' }}
            </button>
          </template>
          <template v-else-if="night.phase === 'announce'">
            <button class="bb-btn bb-btn-primary" @click="nextSentence" :disabled="nexting || (night.released || 0) >= (night.segments || []).length">
              <BBIcon name="megaphone" /> 下一句（{{ night.released || 0 }}/{{ (night.segments || []).length }}）
            </button>
            <button class="bb-btn bb-btn-primary" @click="confirmNight" :disabled="confirming">
              <BBIcon name="check" /> {{ confirming ? '处理中...' : '确定（开门）' }}
            </button>
          </template>
          <button v-else class="bb-btn" disabled><BBIcon name="door" /> 已开门</button>
          <button v-if="night" class="bb-btn" @click="resetNight">清除淘汰夜</button>
        </div>
        <p v-if="!night" class="hint">开始淘汰夜后将锁定投票，并向选手端展示「<BBIcon name="megaphone" /> 淘汰结果宣布」框架；再点「确定」显示开门结果。</p>
      </section>
      <aside v-if="night" class="wb-panel night-screen" aria-label="宣布预览">
        <div v-if="night" class="night-preview">
          <div class="night-phase">{{ night.phase === 'announce' ? '淘汰结果宣布' : '开门结果' }}</div>
          <template v-if="night.phase === 'announce'">
            <div v-for="(s, i) in (night.segments || [])" :key="i" class="night-line"
              :class="{ dim: (night.released || 0) <= i, result: s.type === 'result', evicted: s.type === 'evicted' }">
              {{ s.text }}
            </div>
          </template>
          <template v-else>
            <div v-for="e in night.evicted" :key="e.id" class="night-line door"><BBIcon name="door" /> {{ e.name }} · {{ night.big }}-{{ night.small }}</div>
          </template>
        </div>
        <div v-if="night && night.phase === 'announce' && nominees.length" class="nominee-preview">
          <div class="np-title">本轮被提名者</div>
          <div class="np-list">
            <span v-for="n in nominees" :key="n.id" class="np-chip">{{ n.name }}</span>
          </div>
        </div>
      </aside>
    </div>

    <div class="wb-lanes">
      <div v-if="voteData.votes?.length > 0" class="votes-section wb-panel">
        <h3>投票明细</h3>
        <div class="table-container">
          <table class="bb-table">
            <thead><tr><th>投票者</th><th>投票对象</th><th>时间</th></tr></thead>
            <tbody>
              <tr v-for="v in voteData.votes" :key="v.id">
                <td>{{ v.voterName }}</td>
                <td class="highlight">{{ v.targetName }}</td>
                <td class="time">{{ formatTime(v.createdAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="history-section wb-panel">
        <h3>淘汰历史</h3>
        <div class="table-container">
          <table class="bb-table">
            <thead><tr><th>轮次</th><th>被淘汰者</th><th>得票</th><th>时间</th></tr></thead>
            <tbody>
              <tr v-for="e in evictionHistory" :key="e.id">
                <td>{{ formatTime(e.createdAt) }}</td>
                <td class="highlight">{{ e.evictedName }}</td>
                <td>{{ votePattern(e) }}</td>
                <td class="time">{{ formatTime(e.updatedAt) }}</td>
              </tr>
              <tr v-if="evictionHistory.length === 0"><td colspan="4" class="empty-cell">暂无淘汰记录</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useBbRealtimeStore } from '../../../stores/bbRealtimeStore'
import {
  bbGetVotes, bbGetEvictionHistory, bbGetEvictionNight, bbGetCurrentNomination,
  bbStartEvictionNight, bbConfirmEvictionNight, bbNextEvictionNight, bbResetEvictionNight
} from '../../../services/bbApi'
import type { BBEviction } from '../../../types/bigbrother'

const realtime = useBbRealtimeStore()

const voteData = ref<{ votes: any[]; totalVotes?: number }>({ votes: [], totalVotes: 0 })
const lastEviction = ref<BBEviction | null>(null)
const evictionHistory = ref<BBEviction[]>([])
const twistInfo = ref<any>(null)

const night = ref<any>(null)
const starting = ref(false)
const confirming = ref(false)
const nexting = ref(false)
const sentenceMode = ref<3 | 5>(3)
const nominees = ref<{ id: string; name: string }[]>([])

async function fetchData() {
  try { voteData.value = await bbGetVotes() } catch {}
  try { evictionHistory.value = await bbGetEvictionHistory() } catch {}
  lastEviction.value = evictionHistory.value[0] || null
  try { const r = await bbGetEvictionNight(); night.value = r.night } catch {}
  try {
    const nom: any = await bbGetCurrentNomination()
    nominees.value = (nom?.nomineeIds || []).map((id: string, i: number) => ({ id, name: nom.nomineeNames?.[i] || id }))
  } catch {}
}

async function startNight() {
  if (starting.value) return
  if (!confirm('确定开始淘汰夜？将锁定投票并显示淘汰结果宣布框架。')) return
  starting.value = true
  try {
    night.value = await bbStartEvictionNight(sentenceMode.value)
    await fetchData()
  } catch (e: any) { alert(e?.message || '开始失败') } finally { starting.value = false }
}

async function confirmNight() {
  if (confirming.value) return
  confirming.value = true
  try { night.value = await bbConfirmEvictionNight() } catch (e: any) { alert(e?.message || '确认失败') } finally { confirming.value = false }
}

async function nextSentence() {
  if (nexting.value) return
  nexting.value = true
  try { night.value = await bbNextEvictionNight() } catch (e: any) { alert(e?.message || '揭晓失败') } finally { nexting.value = false }
}

async function resetNight() {
  try { await bbResetEvictionNight(); night.value = null } catch (e: any) { alert(e?.message || '清除失败') }
}

watch(() => realtime.lastEvictionNight, (v) => { night.value = v })

function formatTime(t: string) { return t ? new Date(t).toLocaleString('zh-CN') : '' }

// 票型：始终显示全部票数（位数 = 最终提名人数），如 3-0-0
function votePattern(e: any): string {
  if (e?.voteResults?.length) return e.voteResults.map((v: any) => v.votes).join('-')
  if (e && e.voteCount != null) return e.otherVotes != null ? `${e.voteCount}-${e.otherVotes}` : String(e.voteCount)
  return ''
}

useBbRefresh(fetchData,
  '/eviction/vote', '/eviction/result', '/eviction/night/start', '/eviction/restore', '/nomination', '/round-twist', '/season/set', '/season/next', '/season/reset'
)
onMounted(fetchData)
</script>

<style scoped>
.bb-eviction-admin { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.eviction-result-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; display: flex; align-items: center; gap: 20px; margin-bottom: 20px; }
.result-icon { font-size: 48px; }
.result-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.result-name { font-size: 22px; font-weight: 700; color: var(--e-ink-muted); }
.result-votes { font-size: 14px; color: var(--e-ink-muted); margin-top: 4px; }
.twist-info-bar { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 18px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 6px; }
.twist-item { font-size: 13px; color: var(--e-ink-muted); }
.twist-item.triple { color: var(--e-ink-muted); }
.twist-item.karmic { color: var(--e-ink-text); }
.twist-action-hint { padding: 10px 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 12px; }
.action-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.action-section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.action-buttons { display: flex; gap: 12px; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger:hover { background: var(--e-ink-panel); }
.votes-section h3, .history-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 12px; }
.votes-section { margin-bottom: 20px; }
.bb-table { width: 100%; border-collapse: collapse; }
.bb-table th, .bb-table td { padding: 10px 16px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 14px; color: var(--e-ink-text); }
.bb-table th { color: var(--e-ink-muted); font-size: 12px; text-transform: uppercase; }
.highlight { color: var(--e-ink-text); font-weight: 500; }
.time { font-size: 12px; color: var(--e-ink-muted); }
.empty-cell { text-align: center; color: var(--e-ink-muted); padding: 32px; }
.announce-segments { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
.seg { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; opacity: 0.5; }
.seg.shown { opacity: 1; border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.seg-no { width: 22px; height: 22px; border-radius: 0; background: var(--e-ink-paper); color: var(--e-ink-muted); font-size: 12px; display: flex; align-items: center; justify-content: center; }
.seg.shown .seg-no { background: var(--e-ink-paper); color: var(--e-ink-text); }
.seg-text { color: var(--e-ink-text); font-size: 15px; }
.announce-form { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.announce-form label { color: var(--e-ink-muted); font-size: 13px; }
.bb-select { padding: 8px 12px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 13px; }
.hint { color: var(--e-ink-muted); font-size: 12px; margin-top: 8px; }
.night-preview { margin-top: 16px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 18px; text-align: center; }
.night-phase { color: var(--e-ink-text); font-size: 13px; margin-bottom: 12px; }
.night-line { font-size: 20px; font-weight: 700; color: var(--e-ink-text); padding: 4px 0; }
.night-line.evicted { color: var(--e-ink-muted); }
.night-line.result { color: var(--e-ink-muted); }
.night-line.dim { opacity: 0.2; }
.mode-select { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; width: 100%; margin-bottom: 10px; font-size: 13px; color: var(--e-ink-muted); }
.mode-select .ms-label { color: var(--e-ink-muted); }
.mode-select label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.night-line.door { color: var(--e-ink-text); }
.nominee-preview { margin-top: 14px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 14px; }
.np-title { font-size: 13px; color: var(--e-ink-text); margin-bottom: 10px; }
.np-list { display: flex; flex-wrap: wrap; gap: 8px; }
.np-chip { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 6px 14px; font-size: 14px; color: var(--e-ink-text); }
</style>
