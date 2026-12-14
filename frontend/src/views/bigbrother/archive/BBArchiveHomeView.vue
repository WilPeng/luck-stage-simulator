<template>
  <div class="archive-home">
    <div v-if="loading" class="empty">加载中…</div>
    <template v-else>
      <section class="hero-card">
        <div class="hero-main">
          <h1>{{ archive?.name || events?.season?.name || '历史赛季' }}</h1>
          <div class="hero-meta">
            <span>共 {{ season.totalRounds || 0 }} 轮</span>
            <span>·</span>
            <span>{{ players.length }} 名选手</span>
            <span>·</span>
            <span>归档于 {{ formatDate(archive?.archivedAt) }}</span>
          </div>
        </div>
        <div v-if="championName" class="champion-box">
          <div class="champion-crown"><BBIcon name="trophy" /></div>
          <div>
            <div class="champion-label">本赛季冠军</div>
            <div class="champion-name">{{ championName }}</div>
            <div v-if="runnerUpName" class="runner-up">亚军 · {{ runnerUpName }}</div>
          </div>
        </div>
      </section>

      <section class="stat-grid">
        <div class="stat-card">
          <div class="stat-icon"><BBIcon name="users" /></div>
          <div><div class="stat-value">{{ players.length }}</div><div class="stat-label">参赛选手</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon"><BBIcon name="calendar" /></div>
          <div><div class="stat-value">{{ season.totalRounds || 0 }}</div><div class="stat-label">赛季轮次</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon"><BBIcon name="chat" /></div>
          <div><div class="stat-value">{{ archive?.counts?.BBChatMessage ?? '—' }}</div><div class="stat-label">聊天记录</div></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon"><BBIcon name="camera" /></div>
          <div><div class="stat-value">{{ archive?.counts?.BBMinigameReplay ?? '—' }}</div><div class="stat-label">小游戏复盘</div></div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>最终选手名单</h2>
          <router-link :to="`${base}/events`" class="link">查看完整赛程 →</router-link>
        </div>
        <div class="player-grid">
          <div v-for="p in sortedPlayers" :key="p.id" class="player-card"
            :class="{ champion: p.id === championId, walked: p.status === 'walked' }">
            <BBAvatar :name="p.name" :avatar="p.avatar || null" size="md" />
            <div class="player-info">
              <div class="player-name">
                {{ p.name }}
                <span v-if="p.id === championId" class="crown"><BBIcon name="crown" /></span>
              </div>
              <div class="player-status">{{ statusLabel(p.status) }}</div>
            </div>
          </div>
          <div v-if="!players.length" class="empty">暂无选手记录</div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2>赛季概况</h2></div>
        <div class="info-grid">
          <div class="info-item"><span>冠军投票轮</span><b>第 {{ season.championRound || '—' }} 轮</b></div>
          <div class="info-item"><span>F3 终局轮</span><b>第 {{ season.final3Round || '—' }} 轮</b></div>
          <div class="info-item"><span>陪审团人数</span><b>{{ season.jurySize ?? '—' }}</b></div>
          <div class="info-item"><span>最终二人</span><b>{{ finalTwoText || '—' }}</b></div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { bbGetArchive, bbGetArchiveEvents, type BBArchiveSummary } from '../../../services/bbArchiveApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'

const route = useRoute()
const archiveId = computed(() => String(route.params.archiveId || ''))
const base = computed(() => `/games/bigbrother/archive/${archiveId.value}`)
const archive = ref<BBArchiveSummary | null>(null)
const events = ref<any>(null)
const loading = ref(true)

const season = computed(() => events.value?.season || {})
const players = computed<any[]>(() => events.value?.players || [])
const championId = computed(() => season.value.championId || archive.value?.summary?.championId || '')
const championName = computed(() => season.value.championName || archive.value?.summary?.championName || '')
const runnerUpName = computed(() => season.value.runnerUpName || archive.value?.summary?.runnerUpName || '')
const finalTwoText = computed(() => (season.value.finalTwo || []).map((p: any) => p.playerName || p.name).join(' vs '))

const statusRank: Record<string, number> = { active: 0, f2: 1, jury: 2, evicted: 3, walked: 9 }
const sortedPlayers = computed(() => [...players.value].sort((a, b) => {
  if (a.id === championId.value) return -1
  if (b.id === championId.value) return 1
  return (statusRank[a.status] ?? 5) - (statusRank[b.status] ?? 5)
}))

function statusLabel(status: string) {
  return ({ active: '仍在场 / 决赛选手', f2: '决赛二人', jury: '陪审团', evicted: '已淘汰', walked: '退赛' } as Record<string, string>)[status] || status || '选手'
}

function formatDate(value?: string) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

async function load() {
  loading.value = true
  try {
    const [a, e] = await Promise.all([bbGetArchive(archiveId.value), bbGetArchiveEvents(archiveId.value)])
    archive.value = a
    events.value = e
  } finally {
    loading.value = false
  }
}

watch(archiveId, load)
onMounted(load)
</script>

<style scoped>
.archive-home { display: flex; flex-direction: column; gap: 18px; }
.empty { color: var(--e-ink-muted); text-align: center; padding: 30px; font-size: 14px; }
.hero-card {
  display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap;
  padding: 0 0 18px;
  border-bottom: 1px solid var(--bb-border);
}
.hero-main h1 { margin: 8px 0 10px; font-size: 28px; color: var(--e-ink-text); }
.hero-meta { display: flex; gap: 7px; flex-wrap: wrap; font-size: 13px; color: var(--e-ink-muted); }
.champion-box {
  display: flex; align-items: center; gap: 14px; color: var(--bb-text-secondary);
}
.champion-crown { font-size: 34px; }
.champion-label { font-size: 11px; color: var(--e-ink-muted); letter-spacing: 1px; }
.champion-name { font-size: 22px; font-weight: 700; color: var(--e-ink-text); margin-top: 2px; }
.runner-up { font-size: 12px; color: var(--e-ink-text); margin-top: 4px; }
.stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
.stat-card {
  display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--bb-border);
}
.stat-icon { font-size: 26px; }
.stat-value { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.stat-label { font-size: 12px; color: var(--e-ink-muted); margin-top: 2px; }
.panel { padding-block-start: 8px; }
.panel-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.panel-head h2 { margin: 0; font-size: 17px; color: var(--e-ink-text); }
.link { color: var(--e-ink-text); font-size: 13px; text-decoration: none; }
.link:hover { color: var(--e-ink-text); }
.player-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.player-card {
  display: flex; align-items: center; gap: 10px; padding: 10px 0;
  border-bottom: 1px solid var(--bb-border);
}
.player-card.champion .crown { color: var(--bb-gold); }
.player-card.walked { opacity: 0.65; }
.player-name { font-size: 14px; color: var(--e-ink-text); display: flex; align-items: center; gap: 5px; }
.crown { font-size: 13px; }
.player-status { font-size: 11px; color: var(--e-ink-muted); margin-top: 3px; }
.info-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
.info-item { display: flex; flex-direction: column; gap: 5px; padding: 9px 0; border-bottom: 1px solid var(--bb-border); }
.info-item span { font-size: 12px; color: var(--e-ink-muted); }
.info-item b { font-size: 14px; color: var(--e-ink-text); font-weight: 600; }
</style>
