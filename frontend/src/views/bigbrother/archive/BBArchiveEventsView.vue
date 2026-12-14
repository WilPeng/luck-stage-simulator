<template>
  <div class="archive-events">
    <div v-if="loading" class="empty">加载中…</div>
    <template v-else>
      <header class="page-head">
        <div>
          <h1>赛程事件</h1>
          <p>按周回顾 HOH、提名、否决权、淘汰投票与终局结果。</p>
        </div>
        <div class="legend">
          <span><i class="dot hoh"></i>HOH</span>
          <span><i class="dot nom"></i>提名</span>
          <span><i class="dot veto"></i>否决权</span>
          <span><i class="dot out"></i>淘汰</span>
        </div>
      </header>

      <div class="round-list">
        <article v-for="r in rounds" :key="r.round" class="round-card" :class="r.kind">
          <header class="round-head">
            <div class="round-title">
              <span class="round-number">第 {{ r.round }} 轮</span>
              <span v-if="r.kind === 'final3'" class="round-kind">F3 终局</span>
              <span v-else-if="r.kind === 'champion'" class="round-kind champion">冠军投票</span>
            </div>
            <div class="twist-chips" v-if="r.twists?.length">
              <span v-for="t in r.twists" :key="t" class="twist-chip">{{ twistName(t) }}</span>
            </div>
          </header>

          <!-- F3 -->
          <template v-if="r.kind === 'final3'">
            <div class="event-grid">
              <div class="event-item">
                <span class="event-label"><BBIcon name="crown" /> 最终 HOH</span>
                <b>{{ r.fhoh?.name || '—' }}</b>
              </div>
              <div class="event-item">
                <span class="event-label"><BBIcon name="flag" /> 决赛二人</span>
                <b>{{ (r.finalTwo || []).map((p:any)=>p.playerName || p.name).join(' vs ') || '—' }}</b>
              </div>
              <div class="event-item">
                <span class="event-label"><BBIcon name="door" /> 最后陪审</span>
                <b>{{ r.eliminated?.name || '—' }}</b>
              </div>
            </div>
            <div class="f3-winners">
              <div v-for="i in 3" :key="i" class="f3-win">
                <span class="f3-badge">第 {{ i }} 场</span>
                <b>{{ r.final3Winners?.[String(i)]?.name || r.final3Winners?.[i]?.name || '—' }}</b>
              </div>
            </div>
          </template>

          <!-- Champion -->
          <template v-else-if="r.kind === 'champion'">
            <div class="champion-result">
              <div class="result-item winner">
                <span class="event-label"><BBIcon name="trophy" /> 冠军</span>
                <b>{{ r.champion?.name || '—' }}</b>
              </div>
              <div class="result-item">
                <span class="event-label">亚军</span>
                <b>{{ r.runnerUp?.name || '—' }}</b>
              </div>
            </div>
            <div class="jury-votes">
              <div class="jury-title">陪审团投票</div>
              <div v-if="r.juryVotes?.length" class="jury-list">
                <div v-for="v in r.juryVotes" :key="v.voterId" class="jury-vote">
                  <span class="jury-voter">{{ v.voterName }}</span>
                  <span class="jury-arrow">→</span>
                  <span class="jury-target">{{ v.targetName }}</span>
                </div>
              </div>
              <div v-else class="muted">暂无陪审团投票记录</div>
            </div>
          </template>

          <!-- Normal round -->
          <template v-else>
            <div class="event-grid">
              <div class="event-item">
                <span class="event-label"><i class="dot hoh"></i>HOH 房主</span>
                <b>{{ r.hoh?.name || '—' }}</b>
                <small v-if="r.hoh?.competitionName">{{ r.hoh.competitionName }}</small>
              </div>
              <div class="event-item">
                <span class="event-label"><i class="dot nom"></i>提名</span>
                <b>{{ nomineeText(r) || '—' }}</b>
                <small v-if="r.replacementNomineeName">替换提名：{{ r.replacementNomineeName }}</small>
              </div>
              <div class="event-item">
                <span class="event-label"><i class="dot veto"></i>否决权</span>
                <b>{{ r.veto?.name || '—' }}</b>
                <small v-if="r.veto?.used">已使用，救下 {{ r.veto.usedOnName || '—' }}</small>
                <small v-else-if="r.veto">未使用</small>
              </div>
              <div class="event-item">
                <span class="event-label"><i class="dot out"></i>淘汰</span>
                <b>{{ evictedText(r) || '—' }}</b>
              </div>
            </div>
            <div v-if="r.votes?.length" class="vote-list">
              <span class="vote-label">票型</span>
              <div class="vote-chips">
                <span v-for="v in r.votes" :key="v.voterId" class="vote-chip">
                  {{ v.voterName }} → {{ v.targetName }}
                </span>
              </div>
            </div>
            <div v-else class="muted vote-empty">本周暂未记录淘汰投票</div>
          </template>
        </article>
      </div>

      <div v-if="!rounds.length" class="empty">暂无赛程记录</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { bbGetArchiveEvents } from '../../../services/bbArchiveApi'
import { BB_TWIST_DEFINITIONS, type BBTwistId } from '../../../types/bigbrother'

const route = useRoute()
const archiveId = computed(() => String(route.params.archiveId || ''))
const events = ref<any>(null)
const loading = ref(true)
const rounds = computed<any[]>(() => (events.value?.rounds || []).filter((r: any) => r.kind !== 'normal' || hasData(r)))

function hasData(r: any) {
  return !!(r.hoh || r.nominees?.length || r.veto || r.evicted?.length || r.votes?.length)
}

function nomineeText(r: any) {
  const names = (r.nominees || []).map((n: any) => n.name)
  if (!names.length) return ''
  return names.join(' · ')
}

function evictedText(r: any) {
  return (r.evicted || []).map((e: any) => e.votes ? `${e.name}（${e.votes} 票）` : e.name).join(' · ')
}

function twistName(id: string) {
  return BB_TWIST_DEFINITIONS[id as BBTwistId]?.name || id
}

async function load() {
  loading.value = true
  try { events.value = await bbGetArchiveEvents(archiveId.value) } finally { loading.value = false }
}

watch(archiveId, load)
onMounted(load)
</script>

<style scoped>
.archive-events { display: flex; flex-direction: column; gap: 16px; }
.empty { color: #a0aeac; text-align: center; padding: 30px; font-size: 14px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 4px; }
.page-head h1 { margin: 0 0 6px; font-size: 22px; color: #ecf7f8; }
.page-head p { margin: 0; font-size: 13px; color: #a0aeac; }
.legend { display: flex; gap: 14px; font-size: 12px; color: #aeb9ba; flex-wrap: wrap; }
.legend span { display: inline-flex; align-items: center; gap: 5px; }
.dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 2px; }
.dot.hoh { background: #d8c59d; }
.dot.nom { background: #9bcac3; }
.dot.veto { background: #63c7ff; }
.dot.out { background: #ff6b8a; }
.round-list { display: flex; flex-direction: column; gap: 12px; }
.round-card {
  padding: 16px 18px; border-radius: 12px;
  background: rgba(27, 29, 30, 0.72); border: 1px solid rgba(155, 202, 195, 0.16);
}
.round-card.final3 { border-color: rgba(99, 199, 255, 0.35); }
.round-card.champion { border-color: rgba(216, 197, 157, 0.45); }
.round-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.round-title { display: flex; align-items: center; gap: 10px; }
.round-number { font-size: 16px; font-weight: 700; color: #ecf7f8; }
.round-kind {
  font-size: 11px; padding: 2px 9px; border-radius: 999px;
  border: 1px solid rgba(99, 199, 255, 0.4); color: #9fd8ff; background: rgba(99, 199, 255, 0.1);
}
.round-kind.champion { border-color: rgba(216, 197, 157, 0.45); color: #d8c59d; background: rgba(216, 197, 157, 0.1); }
.twist-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.twist-chip {
  font-size: 11px; padding: 2px 8px; border-radius: 999px;
  background: rgba(155, 202, 195, 0.12); color: #bfcacb; border: 1px solid rgba(155, 202, 195, 0.28);
}
.event-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.event-item {
  padding: 10px 12px; border-radius: 9px; background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06); display: flex; flex-direction: column; gap: 4px;
}
.event-label { font-size: 11px; color: #a0aeac; display: flex; align-items: center; gap: 5px; }
.event-item b { font-size: 14px; color: #edf1f0; font-weight: 600; word-break: break-word; }
.event-item small { font-size: 11px; color: #9aa5a6; }
.vote-list { margin-top: 10px; display: flex; gap: 8px; align-items: flex-start; }
.vote-label { font-size: 11px; color: #a0aeac; flex-shrink: 0; padding-top: 2px; }
.vote-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.vote-chip {
  font-size: 11px; padding: 2px 8px; border-radius: 6px;
  background: rgba(99, 199, 255, 0.08); color: #a9d8f5; border: 1px solid rgba(99, 199, 255, 0.18);
}
.vote-empty { margin-top: 8px; }
.muted { color: #7c8788; font-size: 12px; }
.f3-winners { margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.f3-win { display: flex; flex-direction: column; gap: 3px; padding: 8px 10px; border-radius: 8px; background: rgba(99, 199, 255, 0.06); }
.f3-badge { font-size: 11px; color: #9fd8ff; }
.f3-win b { font-size: 13px; color: #edf1f0; }
.champion-result { display: flex; gap: 12px; flex-wrap: wrap; }
.result-item { flex: 1; min-width: 160px; padding: 12px 14px; border-radius: 10px; background: rgba(255, 255, 255, 0.03); display: flex; flex-direction: column; gap: 5px; }
.result-item.winner { background: rgba(216, 197, 157, 0.1); border: 1px solid rgba(216, 197, 157, 0.4); }
.result-item b { font-size: 17px; color: #edf1f0; }
.result-item.winner b { color: #f4d98d; }
.jury-votes { margin-top: 12px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.08); }
.jury-title { font-size: 12px; color: #a0aeac; margin-bottom: 8px; }
.jury-list { display: flex; flex-wrap: wrap; gap: 6px; }
.jury-vote { display: flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 7px; background: rgba(255,255,255,0.04); font-size: 12px; }
.jury-voter { color: #aeb9ba; }
.jury-arrow { color: #50595b; }
.jury-target { color: #d8c59d; }
</style>
