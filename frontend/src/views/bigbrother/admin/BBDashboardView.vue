<template>
  <div class="bb-dashboard wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>仪表盘总览</h1>
      </div>
      <div class="wb-page-tools">
        <div class="header-actions">
          <button class="bb-btn" @click="refresh">刷新数据</button>
        </div>
      </div>
    </header>

    <div class="wb-lanes wb-dashboard-top">
      <div class="progress-section wb-panel">
        <h2>赛程进度</h2>
        <div class="round-overview">
          <div class="stat-card current-round">
            <div class="stat-icon"><BBIcon name="calendar" /></div>
            <div class="stat-info">
              <div class="stat-value">{{ seasonStore.currentRoundNumber }} / {{ seasonStore.totalRounds }}</div>
              <div class="stat-label">当前轮次</div>
            </div>
          </div>
          <div class="stat-card stage-info">
            <div class="stat-icon"><BBIcon name="target" /></div>
            <div class="stat-info">
              <div class="stat-value stage-name">{{ seasonStore.stageName }}</div>
              <div class="stat-label">当前阶段</div>
            </div>
          </div>
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar" role="progressbar" aria-label="赛程进度" :aria-valuenow="progressPercent">
            <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
          </div>
          <div class="progress-label">{{ currentHohName }}</div>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon"><BBIcon name="users" /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.total }}</div>
            <div class="stat-label">总房客数</div>
          </div>
        </div>
        <div class="stat-card active">
          <div class="stat-icon"><BBIcon name="check" /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.active }}</div>
            <div class="stat-label">活跃房客</div>
          </div>
        </div>
        <div class="stat-card evicted">
          <div class="stat-icon"><BBIcon name="door" /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.evicted }}</div>
            <div class="stat-label">已淘汰</div>
          </div>
        </div>
        <div class="stat-card jury">
          <div class="stat-icon"><BBIcon name="scales" /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.jury }}</div>
            <div class="stat-label">陪审团</div>
          </div>
        </div>
        <div class="stat-card walked">
          <div class="stat-icon"><BBIcon name="door" /></div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.walked }}</div>
            <div class="stat-label">退赛</div>
          </div>
        </div>
      </div>
    </div>

    <div class="quick-actions wb-panel">
      <h2>快捷操作</h2>
      <div class="action-grid">
        <button type="button" class="action-card" @click="goTo('/games/bigbrother/admin/houseguests')">
          <span class="action-icon"><BBIcon name="users" /></span>
          <span class="action-text">房客管理</span>
        </button>
        <button type="button" class="action-card" @click="goTo('/games/bigbrother/admin/stage')">
          <span class="action-icon"><BBIcon name="target" /></span>
          <span class="action-text">赛程矩阵</span>
        </button>
        <button type="button" class="action-card" @click="runHohCompetition()">
          <span class="action-icon"><BBIcon name="crown" /></span>
          <span class="action-text">模拟 HOH 竞争</span>
        </button>
        <button type="button" class="action-card" @click="goToStage('hoh')">
          <span class="action-icon"><BBIcon name="list" /></span>
          <span class="action-text">管理提名</span>
        </button>
        <button type="button" class="action-card" @click="runVetoCompetition()">
          <span class="action-icon"><BBIcon name="shield" /></span>
          <span class="action-text">模拟否决权竞争</span>
        </button>
        <button type="button" class="action-card" @click="goToStage('eviction')">
          <span class="action-icon"><BBIcon name="vote" /></span>
          <span class="action-text">淘汰投票</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { bbGetHouseguestStats, bbRunHohCompetition, bbRunVetoCompetition } from '../../../services/bbApi'

const router = useRouter()
const seasonStore = useBbSeasonStore()

const stats = ref({ total: 0, active: 0, evicted: 0, jury: 0, walked: 0 })
const currentHohName = ref('')

const progressPercent = computed(() => {
  const total = seasonStore.totalRounds
  const current = seasonStore.currentRoundNumber
  return total > 0 ? Math.round((current / total) * 100) : 0
})

async function refresh() {
  try {
    stats.value = await bbGetHouseguestStats()
    const hoh = await (await import('../../../services/bbApi')).bbGetCurrentHoh()
    currentHohName.value = hoh ? `当前 HOH: ${hoh.winnerName}` : '暂无 HOH'
  } catch {}
}

function goTo(path: string) {
  router.push(path)
}

function goToStage(stage: string) {
  const round = seasonStore.currentRoundNumber
  router.push(`/games/bigbrother/admin/round/${round}/${stage}`)
}

async function runHohCompetition() {
  try {
    const result = await bbRunHohCompetition()
    alert(`HOH 竞争完成！${result.winnerName} 获胜！`)
    await refresh()
  } catch (e: any) {
    alert(e.message || 'HOH竞争失败')
  }
}

async function runVetoCompetition() {
  try {
    const result = await bbRunVetoCompetition()
    alert(`否决权竞争完成！${result.winnerName} 获胜！`)
    await refresh()
  } catch (e: any) {
    alert(e.message || '否决权竞争失败')
  }
}

onMounted(async () => {
  await seasonStore.fetchProgress()
  await refresh()
})
</script>

<style scoped>
.bb-dashboard { max-width: var(--e-ink-page); margin: 0 auto; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.bb-btn {
  background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 24px; }
.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid var(--bb-border);
}
.stat-icon { color: var(--bb-text-secondary); font-size: 18px; }
.stat-info .stat-value { font-size: 24px; font-weight: 600; color: var(--e-ink-text); }
.stat-info .stat-value.stage-name { font-size: 16px; }
.stat-info .stat-label { font-size: 12px; color: var(--e-ink-muted); margin-top: 2px; }
.progress-section { margin-bottom: 24px; }
.progress-section h2 { font-size: 20px; font-weight: 500; color: var(--e-ink-text); margin: 0 0 12px; }
.progress-bar-container { display: flex; align-items: center; gap: 12px; }
.progress-bar {
  flex: 1;
  min-width: 64px;
  height: 12px;
  border: 1px solid var(--e-ink-rule);
  overflow: hidden;
  background-color: var(--e-ink-panel);
  background-image: radial-gradient(circle, var(--e-ink-muted) .55px, transparent .85px);
  background-size: 6px 6px;
}
.progress-fill { height: 100%; background: var(--e-ink-text); border-radius: 0; transition: width 0.5s; }
.progress-label { font-size: 13px; color: var(--e-ink-text); white-space: nowrap; }
.quick-actions h2 { font-size: 20px; font-weight: 500; color: var(--e-ink-text); margin: 0 0 12px; }
.bb-dashboard .quick-actions .action-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 24px;
}
.action-card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--e-ink-rule);
  padding: 8px;
  cursor: pointer;
}
.action-card:hover { background: var(--e-ink-panel); }
.action-icon { font-size: 18px; }
.action-text { font-size: 14px; color: var(--e-ink-text); }
@container workspace (max-width: 480px) {
  .bb-dashboard .quick-actions .action-grid { grid-template-columns: 1fr; }
}
</style>
