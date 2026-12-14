<template>
  <div class="history-seasons wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>历史赛季</h1>
        <div class="wb-meta">
          <span class="archive-count">已保存 {{ archives.length }} 个历史赛季</span>
        </div>
      </div>
      <div class="wb-page-tools">
        <button class="bb-btn" :disabled="loading" @click="loadAll"><BBIcon name="refresh" /> 刷新</button>
        <button class="bb-btn bb-btn-primary" :disabled="!canArchive || creating" @click="createArchive">
          {{ creating ? '归档中…' : '＋ 归档当前赛季' }}
        </button>
      </div>
    </header>

    <div class="status-banner" :class="{ ready: canArchive, blocked: !canArchive }">
      <span class="status-icon"><BBIcon :name="canArchive ? 'check' : 'clock'" /></span>
      <div class="status-text">
        <b>{{ canArchive ? '当前赛季已结束，可以归档' : '当前赛季尚未结束' }}</b>
        <span v-if="canArchive">归档后会保存本赛季的比赛数据、聊天记录、选手账号与小游戏复盘；之后可以重置赛季开启新赛季。</span>
        <span v-else>只有冠军投票完成、赛季状态变为「已结束」后，才能加入历史赛季。归档后不会自动重置当前赛季。</span>
      </div>
      <div v-if="currentSeason" class="status-season">
        {{ currentSeason.name || '当前赛季' }} · {{ currentSeason.status === 'finished' ? '已结束' : `第 ${currentSeason.currentRound} 轮 / ${currentSeason.currentStage}` }}
      </div>
    </div>

    <div class="create-row">
      <input v-model="newName" class="bb-input" placeholder="归档名称（可选，留空自动使用赛季名 + 日期）" />
      <span class="hint">建议在赛季结束后归档一次，再重置赛季；历史赛季可随时删除以释放存储空间。</span>
    </div>

    <div v-if="loading" class="empty">加载中…</div>
    <div v-else-if="!archives.length" class="empty">还没有历史赛季。赛季结束后点击「归档当前赛季」即可保存。</div>

    <div v-else class="archive-grid">
      <article v-for="a in archives" :key="a.id" class="archive-card">
        <div class="archive-card-head">
          <div class="archive-title">{{ a.name }}</div>
          <div class="archive-date">{{ formatDate(a.archivedAt) }}</div>
        </div>
        <div class="archive-champion" v-if="a.summary?.championName"><BBIcon name="trophy" /> {{ a.summary.championName }}</div>
        <div class="archive-champion none" v-else>未记录冠军</div>
        <div class="archive-stats">
          <span><BBIcon name="calendar" /> {{ a.summary?.totalRounds || a.totalRounds || 0 }} 轮</span>
          <span><BBIcon name="users" /> {{ a.summary?.playerCount || a.playerCount || 0 }} 人</span>
          <span><BBIcon name="chat" /> {{ a.counts?.BBChatMessage ?? 0 }} 条聊天</span>
          <span><BBIcon name="camera" /> {{ a.counts?.BBMinigameReplay ?? 0 }} 场复盘</span>
        </div>
        <div class="archive-actions">
          <button class="bb-btn" @click="openArchive(a)">查看</button>
          <button class="bb-btn" @click="renameArchive(a)">改名</button>
          <button class="bb-btn bb-btn-danger" :disabled="deletingId === a.id" @click="removeArchive(a)">
            {{ deletingId === a.id ? '删除中…' : '删除' }}
          </button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { bbGetSeason } from '../../../services/bbApi'
import { bbGetArchives, bbCreateArchive, bbDeleteArchive, bbRenameArchive, type BBArchiveSummary } from '../../../services/bbArchiveApi'

const router = useRouter()
const archives = ref<BBArchiveSummary[]>([])
const currentSeason = ref<any>(null)
const loading = ref(false)
const creating = ref(false)
const deletingId = ref('')
const newName = ref('')

const canArchive = computed(() => currentSeason.value?.status === 'finished' || !!(currentSeason.value?.championId && currentSeason.value?.currentStage === 'champion_vote'))

function formatDate(value?: string) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

async function loadAll() {
  loading.value = true
  try {
    const [list, season] = await Promise.all([
      bbGetArchives(),
      bbGetSeason().catch(() => null)
    ])
    archives.value = list || []
    currentSeason.value = season
  } finally {
    loading.value = false
  }
}

async function createArchive() {
  if (!canArchive.value || creating.value) return
  if (!confirm('确定将当前已结束的赛季加入历史赛季吗？归档会复制一份完整数据，不会影响当前赛季。')) return
  creating.value = true
  try {
    const created = await bbCreateArchive(newName.value.trim() || undefined)
    newName.value = ''
    await loadAll()
    alert(`已归档：${created.name}`)
  } catch (e: any) {
    alert(e?.message || '归档失败')
  } finally {
    creating.value = false
  }
}

async function renameArchive(a: BBArchiveSummary) {
  const input = window.prompt('请输入新的历史赛季名称', a.name)
  if (input === null) return
  const name = input.trim()
  if (!name) {
    alert('名称不能为空')
    return
  }
  if (name === a.name) return
  try {
    const updated = await bbRenameArchive(a.id, name)
    a.name = updated.name
    archives.value = [...archives.value]
  } catch (e: any) {
    alert(e?.message || '改名失败')
  }
}

async function removeArchive(a: BBArchiveSummary) {  if (deletingId.value) return
  if (!confirm(`确定删除历史赛季「${a.name}」吗？\n\n删除后该赛季的聊天记录、比赛数据和小游戏复盘将无法恢复。`)) return
  deletingId.value = a.id
  try {
    await bbDeleteArchive(a.id)
    archives.value = archives.value.filter(x => x.id !== a.id)
  } catch (e: any) {
    alert(e?.message || '删除失败')
  } finally {
    deletingId.value = ''
  }
}

function openArchive(a: BBArchiveSummary) {
  router.push(`/games/bigbrother/archive/${a.id}/home`)
}

onMounted(loadAll)
</script>

<style scoped>
.history-seasons { max-width: 1200px; margin: 0 auto; }
.page-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.wb-heading h1 { margin: 0 0 6px; font-size: 22px; color: var(--e-ink-text); }
.archive-count { font-size: 12px; color: var(--e-ink-muted); }
.wb-page-tools { display: flex; gap: 8px; }
.bb-btn {
  background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 7px 14px; border-radius: 0; cursor: pointer; font-size: 13px;
}
.bb-btn:hover:not(:disabled) { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.bb-btn-primary { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-primary:hover:not(:disabled) { background: var(--e-ink-panel); }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger:hover:not(:disabled) { background: var(--e-ink-panel); }
.status-banner {
  display: flex; align-items: center; gap: 14px; padding: 16px 20px; border-radius: 0;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule);
  margin-bottom: 14px; flex-wrap: wrap;
}
.status-banner.ready { border-color: var(--e-ink-rule); background: var(--e-ink-panel); }
.status-banner.blocked { border-color: var(--e-ink-rule); }
.status-icon { font-size: 24px; }
.status-text { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 4px; }
.status-text b { font-size: 14px; color: var(--e-ink-text); }
.status-text span { font-size: 12px; color: var(--e-ink-muted); line-height: 1.5; }
.status-season { font-size: 12px; color: var(--e-ink-muted); }
.create-row { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; flex-wrap: wrap; }
.bb-input {
  flex: 1; min-width: 240px; background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  border-radius: 0; padding: 9px 12px; font-size: 13px; outline: none; font-family: inherit;
}
.bb-input:focus { border-color: var(--e-ink-text); }
.hint { font-size: 12px; color: var(--e-ink-muted); }
.empty {
  text-align: center; color: var(--e-ink-muted); padding: 50px 20px; font-size: 14px;
  border: 1px dashed var(--e-ink-rule); border-radius: 0;
}
.archive-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 14px; }
.archive-card {
  padding: 16px 18px; border-radius: 0; background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule); display: flex; flex-direction: column; gap: 10px;
}
.archive-card-head { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }
.archive-title { font-size: 15px; font-weight: 600; color: var(--e-ink-text); line-height: 1.4; }
.archive-date { font-size: 11px; color: var(--e-ink-muted); white-space: nowrap; }
.archive-champion { font-size: 13px; color: var(--e-ink-text); }
.archive-champion.none { color: var(--e-ink-muted); }
.archive-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; color: var(--e-ink-muted); }
.archive-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
@media (max-width: 600px) {
  .archive-grid { grid-template-columns: 1fr; }
}
</style>
