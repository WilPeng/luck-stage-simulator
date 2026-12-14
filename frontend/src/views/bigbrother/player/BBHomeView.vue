<template>
  <div class="bb-home wb-page">
    <div class="welcome-section">
      <div class="welcome-row">
        <BBAvatar :name="authStore.currentUser?.name || '?'" :avatar="authStore.currentUser?.avatar" size="lg" />
        <div>
          <h1>赛季首页</h1>
          <p class="subtitle">当前第 {{ seasonStore.currentRoundNumber }} 周 · {{ seasonStore.stageName }}</p>
        </div>
      </div>
    </div>

    <div v-if="currentHoh" class="hoh-banner" :class="{ 'is-me': isMe(currentHoh.winnerName) }">
      <span class="hoh-crown"><BBIcon name="crown" /></span>
      <span class="hoh-text">
        <strong>{{ currentHoh.winnerName }}</strong> 是本周的 HOH<span v-if="isMe(currentHoh.winnerName)">（你）</span>
      </span>
    </div>

    <div class="wb-home-board">
      <div class="status-cards">
        <div class="status-card">
          <div class="card-icon"><BBIcon name="calendar" /></div>
          <div class="card-info">
            <div class="card-label">当前轮次</div>
            <div class="card-value">{{ seasonStore.currentRoundNumber }} / {{ seasonStore.totalRounds }}</div>
          </div>
        </div>
        <div class="status-card">
          <div class="card-icon"><BBIcon name="target" /></div>
          <div class="card-info">
            <div class="card-label">当前阶段</div>
            <div class="card-value stage">{{ seasonStore.stageName }}</div>
          </div>
        </div>
        <div class="status-card">
          <div class="card-icon"><BBIcon name="user" /></div>
          <div class="card-info">
            <div class="card-label">我的角色</div>
            <div class="card-value">{{ authStore.currentUser?.role === 'admin' ? '管理员' : '房客' }}</div>
          </div>
        </div>
      </div>

      <!-- 当前阶段可操作 -->
      <div class="action-section">
        <h2>当前可操作</h2>
        <div class="action-grid">
          <button type="button" v-for="action in currentActions" :key="action.path"
            class="action-card" @click="goTo(action.path)">
            <span class="action-icon"><BBIcon :name="action.icon" /></span>
            <span class="action-title">{{ action.title }}</span>
          </button>
          <div v-if="currentActions.length === 0" class="no-action">
            当前阶段暂无可用操作
          </div>
        </div>
      </div>

      <!-- 历史赛程导航 -->
      <div class="history-section">
        <h2>历史赛程</h2>
        <div class="round-list">
          <div v-for="r in historyRounds" :key="r.round" class="round-card">
            <div class="round-header">第 {{ r.round }} 周</div>
            <div class="stage-links">
              <button type="button" v-for="stage in r.stages" :key="stage.key"
                class="stage-link" :class="stage.class" @click="goTo(stage.path)">
                <span class="stage-icon"><BBIcon :name="stage.icon" /></span>
                <span class="stage-name">{{ stage.label }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useRouter } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { bbGetCurrentHoh } from '../../../services/bbApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'

const router = useRouter()
const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()

const currentHoh = ref<any>(null)

function isMe(name: string): boolean {
  return name === authStore.currentUser?.name
}

const currentActions = computed(() => {
  const stage = seasonStore.currentStage
  const round = seasonStore.currentRoundNumber
  const actions: Record<string, { icon: string; title: string; path: string }> = {
    hoh_competition: { icon: '👑', title: 'HOH 竞争', path: `/games/bigbrother/player/round/${round}/hoh` },
    nomination: { icon: '📋', title: '查看提名', path: `/games/bigbrother/player/round/${round}/nomination` },
    veto_competition: { icon: '🛡️', title: '否决权竞争', path: `/games/bigbrother/player/round/${round}/veto-competition` },
    veto_ceremony: { icon: '⚖️', title: '否决权会议', path: `/games/bigbrother/player/round/${round}/veto-ceremony` },
    eviction_vote: { icon: '🗳️', title: '淘汰投票', path: `/games/bigbrother/player/round/${round}/eviction` },
    eviction: { icon: '🚪', title: '淘汰结果', path: `/games/bigbrother/player/round/${round}/eviction` },
    final3: { icon: '🏁', title: 'F3 终局挑战', path: `/games/bigbrother/player/finale` },
    champion_vote: { icon: '🏆', title: '冠军投票', path: `/games/bigbrother/player/finale` },
  }
  return actions[stage] ? [actions[stage]] : []
})

const stageInfo: Record<string, { icon: string; label: string; path: string }> = {
  hoh_competition: { icon: '👑', label: 'HOH', path: 'hoh' },
  nomination: { icon: '📋', label: '提名', path: 'nomination' },
  veto_competition: { icon: '🛡️', label: '否决权', path: 'veto-competition' },
  veto_ceremony: { icon: '⚖️', label: '否决权', path: 'veto-ceremony' },
  replacement_nom: { icon: '🔄', label: '替换提名', path: 'replacement-nom' },
  eviction_vote: { icon: '🗳️', label: '淘汰', path: 'eviction' },
  eviction: { icon: '🚪', label: '结果', path: 'eviction' },
}

const historyRounds = computed(() => {
  const rounds: { round: number; stages: { key: string; icon: string; label: string; path: string; class: string }[] }[] = []
  for (let r = 1; r <= seasonStore.currentRoundNumber; r++) {
    const stages: any[] = []
    const allStages = ['hoh_competition', 'nomination', 'veto_competition', 'veto_ceremony', 'replacement_nom', 'eviction_vote', 'eviction']
    for (const s of allStages) {
      const status = seasonStore.getStageStatus(r, s as any)
      if (status === 'future') continue
      const info = stageInfo[s]
      if (!info) continue
      // 替换提名共享提名页面，只在已完成时显示
      if (s === 'replacement_nom' && status !== 'completed') continue
      stages.push({
        key: s,
        icon: info.icon,
        label: info.label,
        path: `/games/bigbrother/player/round/${r}/${info.path}`,
        class: status === 'current' ? 'current' : 'completed'
      })
    }
    rounds.push({ round: r, stages })
  }
  return rounds.reverse() // 最新轮次在上
})

function goTo(path: string) {
  router.push(path)
}

async function loadHoh() {
  try { currentHoh.value = await bbGetCurrentHoh() } catch {}
}

useBbRefresh(loadHoh, '/hoh', '/round-twist', '/season/set', '/season/next', '/season/reset')
onMounted(async () => {
  await seasonStore.fetchProgress()
  await loadHoh()
})
</script>

<style scoped>
.bb-home { max-width: 1000px; margin: 0 auto; }
.welcome-section { margin-bottom: 24px; }
.welcome-row { display: flex; align-items: center; gap: 16px; }
.welcome-section h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0 0 8px; }
.subtitle { font-size: 14px; color: var(--e-ink-muted); margin: 0; }

.hoh-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0 16px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--e-ink-rule);
}
.hoh-crown { font-size: 20px; }
.hoh-text { font-size: 15px; }
.hoh-text strong { font-weight: 700; }

.status-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px; }
.status-card { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--bb-border); }
.card-icon { font-size: 28px; }
.card-label { font-size: 12px; color: var(--e-ink-muted); }
.card-value { font-size: 18px; font-weight: 700; color: var(--e-ink-text); }
.card-value.stage { color: var(--e-ink-text); font-size: 14px; }
.action-section h2 { font-size: 18px; font-weight: 600; color: var(--e-ink-text); margin: 0 0 12px; }
.action-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.action-card {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  justify-self: start;
  min-height: 44px;
  padding: 12px 16px;
  background: var(--e-ink-text);
  border: 0;
  color: var(--e-ink-paper);
  cursor: pointer;
}
.action-card:hover { background: var(--e-ink-muted); }
.action-icon { font-size: 17px; }
.action-title { font-size: 14px; font-weight: 600; }
.no-action { grid-column: 1 / -1; text-align: center; color: var(--e-ink-muted); padding: 40px; }

.history-section { margin-top: 24px; padding-block-start: 16px; border-block-start: 1px solid var(--e-ink-rule); }
.history-section h2 { font-size: 18px; font-weight: 600; color: var(--e-ink-text); margin: 0 0 16px; }
.round-list { display: flex; flex-direction: column; gap: 16px; }
.round-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 16px; }
.round-header { font-size: 14px; font-weight: 600; color: var(--e-ink-muted); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 1px; }
.stage-links { display: flex; gap: 8px; flex-wrap: wrap; }
.stage-link { display: flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 0; font-size: 13px; cursor: pointer; min-height: 44px; }
.stage-link.completed { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-muted); }
.stage-link.completed:hover { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.stage-link.current { background: var(--e-ink-panel); border: 1px solid var(--e-ink-text); color: var(--e-ink-text); }
.stage-link.current:hover { background: var(--e-ink-panel); }
.stage-icon { font-size: 16px; }
.stage-name { font-weight: 500; }
</style>
