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
.empty { color: var(--e-ink-muted); text-align: center; padding: 30px; font-size: 14px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 4px; }
.page-head h1 { margin: 0 0 6px; font-size: 22px; color: var(--e-ink-text); }
.page-head p { margin: 0; font-size: 13px; color: var(--e-ink-muted); }
.legend { display: flex; gap: 14px; font-size: 12px; color: var(--e-ink-muted); flex-wrap: wrap; }
.legend span { display: inline-flex; align-items: center; gap: 5px; }
.dot { width: 8px; height: 8px; border-radius: 0; display: inline-block; margin-right: 2px; }
.dot.hoh { background: var(--e-ink-paper); }
.dot.nom { background: var(--e-ink-paper); }
.dot.veto { background: var(--e-ink-paper); }
.dot.out { background: var(--e-ink-panel); }
.round-list { display: flex; flex-direction: column; gap: 12px; }
.round-card {
  padding: 16px 18px; border-radius: 0;
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule);
}
.round-card.final3 { border-color: var(--e-ink-rule); }
.round-card.champion { border-color: var(--e-ink-rule); }
.round-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.round-title { display: flex; align-items: center; gap: 10px; }
.round-number { font-size: 16px; font-weight: 700; color: var(--e-ink-text); }
.round-kind {
  font-size: 11px; padding: 2px 9px; border-radius: 0;
  border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); background: var(--e-ink-panel);
}
.round-kind.champion { border-color: var(--e-ink-rule); color: var(--e-ink-text); background: var(--e-ink-panel); }
.twist-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.twist-chip {
  font-size: 11px; padding: 2px 8px; border-radius: 0;
  background: var(--e-ink-panel); color: var(--e-ink-text); border: 1px solid var(--e-ink-rule);
}
.event-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
.event-item {
  padding: 10px 12px; border-radius: 0; background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule-soft); display: flex; flex-direction: column; gap: 4px;
}
.event-label { font-size: 11px; color: var(--e-ink-muted); display: flex; align-items: center; gap: 5px; }
.event-item b { font-size: 14px; color: var(--e-ink-text); font-weight: 600; word-break: break-word; }
.event-item small { font-size: 11px; color: var(--e-ink-muted); }
.vote-list { margin-top: 10px; display: flex; gap: 8px; align-items: flex-start; }
.vote-label { font-size: 11px; color: var(--e-ink-muted); flex-shrink: 0; padding-top: 2px; }
.vote-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.vote-chip {
  font-size: 11px; padding: 2px 8px; border-radius: 0;
  background: var(--e-ink-paper-tint); color: var(--e-ink-text); border: 1px solid var(--e-ink-rule);
}
.vote-empty { margin-top: 8px; }
.muted { color: var(--e-ink-muted); font-size: 12px; }
.f3-winners { margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.f3-win { display: flex; flex-direction: column; gap: 3px; padding: 8px 10px; border-radius: 0; background: var(--e-ink-paper-tint); }
.f3-badge { font-size: 11px; color: var(--e-ink-text); }
.f3-win b { font-size: 13px; color: var(--e-ink-text); }
.champion-result { display: flex; gap: 12px; flex-wrap: wrap; }
.result-item { flex: 1; min-width: 160px; padding: 12px 14px; border-radius: 0; background: var(--e-ink-paper-tint); display: flex; flex-direction: column; gap: 5px; }
.result-item.winner { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); }
.result-item b { font-size: 17px; color: var(--e-ink-text); }
.result-item.winner b { color: var(--e-ink-text); }
.jury-votes { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--e-ink-rule-soft); }
.jury-title { font-size: 12px; color: var(--e-ink-muted); margin-bottom: 8px; }
.jury-list { display: flex; flex-wrap: wrap; gap: 6px; }
.jury-vote { display: flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 0; background: var(--e-ink-paper-tint); font-size: 12px; }
.jury-voter { color: var(--e-ink-muted); }
.jury-arrow { color: var(--e-ink-muted); }
.jury-target { color: var(--e-ink-text); }
</style>
