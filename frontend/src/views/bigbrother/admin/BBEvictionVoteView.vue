<template>
  <div class="bb-eviction-admin wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>淘汰投票</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ $route.params.round }}周</span>
        </div>
      </div>
    </header>

    <header class="eviction-vote-phase wb-panel">
      <div>
        <h2>{{ campaignData.voteStarted ? '投票进行中' : '拉票准备' }}</h2>
        <p>{{ campaignData.voteStarted ? '在代投名单查看每位房客的状态，票数随选票更新。' : '核对拉票内容后开启投票。开启后，选手可查看拉票与提交选票。' }}</p>
      </div>
      <div v-if="nomination && !campaignData.voteStarted" class="eviction-vote-launch">
        <span>拉票已提交 {{ submittedCampaignCount }} / {{ campaignNominees.length }}</span>
        <button class="bb-btn bb-btn-gold" @click="startVoting">开始投票</button>
      </div>
    </header>

    <!-- 拉票环节 -->
    <div class="eviction-vote-workspace">
      <div class="eviction-vote-main" :class="{ 'is-voting': campaignData.voteStarted }">
        <div v-if="activeHouseguests.length > 0 && nomination" class="vote-manage-section wb-panel">
          <h3>代投名单</h3>
          <div v-if="!campaignData.voteStarted" class="vote-locked-hint">
            投票尚未开始，请先在上方点击「开始投票」。开始后被提名人提交的拉票内容会展示给所有选手。
          </div>
          <div class="vote-grid">
            <div v-for="h in activeHouseguests" :key="h.id" class="vote-row"
              :class="{ voted: getVote(h.id), isHoh: h.id === currentHohId, isNominee: isNominee(h.id) }">
              <div class="voter-info">
                <span class="voter-name">{{ h.name }}</span>
                <span v-if="h.id === currentHohId" class="hoh-tag">HOH（仅平票可投）</span>
                <span v-if="isNominee(h.id)" class="nominee-tag">被提名</span>
              </div>
              <div class="voter-vote">
                <span v-if="getVote(h.id)" class="voted-target">→ {{ getVote(h.id) }}</span>
                <span v-else-if="isNominee(h.id)" class="not-voted">被提名（不可投票）</span>
                <span v-else class="not-voted">未投票</span>
              </div>
              <div class="voter-action">
                <select v-model="voteSelections[h.id]" class="bb-select-sm" :aria-label="'为 ' + h.name + ' 选择投票对象'"
                  :disabled="isNominee(h.id) || !campaignData.voteStarted"
                  @change="castVoteFor(h.id, h.name, voteSelections[h.id])">
                  <option value="">{{ isNominee(h.id) ? '被提名者不可投票' : '选择投票对象' }}</option>
                  <option v-for="n in nomineeOptions" :key="n.id" :value="n.id"
                    :disabled="h.id === n.id">
                    {{ n.name }}
                  </option>
                </select>
              </div>
            </div>
          </div>
        </div>
        <div v-if="nomination" class="campaign-section wb-panel">
          <div class="campaign-header">
            <h3>拉票环节</h3>
            <span class="campaign-status" :class="campaignData.voteStarted ? 'open' : 'pending'">
              {{ campaignData.voteStarted ? '投票已开始' : '等待开始投票' }}
            </span>
          </div>
          <div class="campaign-grid">
            <div v-for="n in campaignNominees" :key="n.id" class="campaign-card">
              <div class="campaign-name-row">
                <BBAvatar :name="n.name" :avatar="null" size="sm" />
                <span class="campaign-name">{{ n.name }}</span>
                <span v-if="campaignOf(n.id)" class="campaign-submitted-tag">已提交</span>
                <span v-else class="campaign-pending-tag">未提交</span>
              </div>
              <div v-if="campaignOf(n.id)" class="campaign-content">{{ campaignOf(n.id).content }}</div>
              <div v-else class="campaign-empty">尚未提交拉票内容</div>
              <div v-if="campaignOf(n.id)" class="campaign-time">
                提交于 {{ formatTime(campaignOf(n.id).submittedAt) }}
              </div>
            </div>
          </div>
        </div>
      </div>
      <aside class="eviction-vote-aside" aria-label="投票进度与票数">
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-label">已投票数</div>
            <div class="stat-value">{{ voteData.total }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">可投票房客</div>
            <div class="stat-value">{{ activeCount }}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">投票率</div>
            <div class="stat-value">{{ voteData.total > 0 && activeCount > 0 ? Math.round(voteData.total / activeCount * 100) : 0 }}%</div>
          </div>
        </div>
        <div v-if="nomineeOptions.length > 0" class="tally-section wb-panel">
          <div class="tally-header">
            <h3>实时票数</h3>
            <span class="tally-hint">{{ voteData.total }} 票已投出</span>
          </div>
          <div class="tally-grid">
            <div v-for="n in nomineeTally" :key="n.id" class="tally-card" :class="{ leading: n.isLeading && n.votes > 0 }">
              <div class="tally-rank">{{ n.rank }}</div>
              <div class="tally-avatar">
                <BBAvatar :name="n.name" :avatar="null" size="md" />
              </div>
              <div class="tally-info">
                <div class="tally-name">{{ n.name }}</div>
                <div class="tally-votes-text">{{ n.votes }} 票</div>
              </div>
              <div class="tally-bar-wrap">
                <div class="tally-bar" :style="{ width: n.pct + '%' }"></div>
              </div>
              <div class="tally-count">{{ n.votes }}</div>
            </div>
          </div>
          <div v-if="voteData.votes?.length === 0" class="tally-empty">暂无投票</div>
        </div>
      </aside>
    </div>

    <div v-if="twistInfo?.isTripleEviction" class="twist-action-hint">
       三重献祭生效中：宣布结果后将淘汰得票最高的 2 名被提名人
    </div>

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
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetVotes, bbCastVote, bbGetActiveHouseguests, bbGetCurrentNomination, bbGetCurrentHoh, bbGetHouseguestStats, bbGetEvictionCampaign, bbStartEvictionVote } from '../../../services/bbApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'

const voteData = ref<{ votes: any[]; total: number }>({ votes: [], total: 0 })
const twistInfo = ref<any>(null)
const activeCount = ref(0)
const activeHouseguests = ref<{ id: string; name: string }[]>([])
const nomination = ref<any>(null)
const currentHoh = ref<any>(null)
const voteSelections = ref<Record<string, string>>({})
const campaignData = ref<{ voteStarted: boolean; campaigns: any[] }>({ voteStarted: false, campaigns: [] })

const currentHohId = computed(() => currentHoh.value?.winnerId || '')

const campaignNominees = computed(() => {
  if (!nomination.value) return []
  const ids = [...(nomination.value.nomineeIds || [])]
  const names = [...(nomination.value.nomineeNames || [])]
  if (nomination.value.replacementNomineeId) {
    ids.push(nomination.value.replacementNomineeId)
    names.push(nomination.value.replacementNomineeName || '')
  }
  const seen = new Set<string>()
  return ids
    .map((id: string, i: number) => ({ id, name: names[i] || '' }))
    .filter((n: any) => {
      if (!n.id || seen.has(n.id)) return false
      seen.add(n.id)
      return true
    })
})

function campaignOf(playerId: string) {
  return campaignData.value.campaigns.find((c: any) => c.playerId === playerId) || null
}

const submittedCampaignCount = computed(() => {
  return campaignNominees.value.filter((n: any) => !!campaignOf(n.id)).length
})

const nomineeOptions = computed(() => {
  const ids = nomination.value?.nomineeIds || []
  const names = nomination.value?.nomineeNames || []
  return ids.map((id: string, i: number) => ({ id, name: names[i] || '' }))
})

const nomineeIdSet = computed(() => new Set(nomination.value?.nomineeIds || []))

const nomineeTally = computed(() => {
  const votes = voteData.value.votes || []
  const counts: Record<string, number> = {}
  for (const v of votes) {
    if (!counts[v.targetId]) counts[v.targetId] = 0
    counts[v.targetId]++
  }
  const list = nomineeOptions.value.map((n: any) => ({
    id: n.id,
    name: n.name,
    votes: counts[n.id] || 0,
    pct: 0,
    rank: 0,
    isLeading: false,
  }))
  list.sort((a, b) => b.votes - a.votes)
  const maxVotes = list.length > 0 ? list[0].votes : 0
  for (let i = 0; i < list.length; i++) {
    list[i].rank = i + 1
    list[i].pct = maxVotes > 0 ? Math.round(list[i].votes / maxVotes * 100) : 0
    list[i].isLeading = list[i].votes === maxVotes && maxVotes > 0
  }
  return list
})

function isNominee(hid: string): boolean {
  return nomineeIdSet.value.has(hid)
}

function getVote(voterId: string): string {
  const v = voteData.value.votes?.find((v: any) => v.voterId === voterId)
  return v ? v.targetName : ''
}

async function castVoteFor(voterId: string, voterName: string, targetId: string) {
  if (!targetId) return
  if (!campaignData.value.voteStarted) {
    alert('投票尚未开始，请先点击「开始投票」')
    voteSelections.value[voterId] = ''
    return
  }
  try {
    const target = nomineeOptions.value.find((n: any) => n.id === targetId)
    await bbCastVote(targetId, target?.name || '', voterId, voterName)
    try { voteData.value = await bbGetVotes() } catch {}
    voteSelections.value[voterId] = ''
  } catch (e: any) {
    alert(e?.message || '投票失败')
    voteSelections.value[voterId] = ''
  }
}

async function startVoting() {
  if (campaignData.value.voteStarted) return
  const missing = campaignNominees.value.filter((n: any) => !campaignOf(n.id))
  const msg = missing.length
    ? `还有 ${missing.length} 位被提名人未提交拉票内容（${missing.map((n: any) => n.name).join('、')}），确定现在开始投票吗？`
    : '确定开始投票吗？开始后拉票内容将展示给所有选手，并开放投票。'
  if (!confirm(msg)) return
  try {
    const result = await bbStartEvictionVote()
    campaignData.value = {
      voteStarted: true,
      campaigns: result?.campaigns || campaignData.value.campaigns
    }
    try { nomination.value = await bbGetCurrentNomination() } catch {}
    alert('投票已开始！')
  } catch (e: any) {
    alert(e?.message || '开始投票失败')
  }
}

async function loadVotes() {
  try { voteData.value = await bbGetVotes() } catch {}
}

async function fetchData() {
  await loadVotes()
  try { const stats = await bbGetHouseguestStats(); activeCount.value = stats.active } catch {}
  try { activeHouseguests.value = await bbGetActiveHouseguests() } catch {}
  try { nomination.value = await bbGetCurrentNomination() } catch {}
  try { currentHoh.value = await bbGetCurrentHoh() } catch {}
  try {
    const campaign = await bbGetEvictionCampaign()
    campaignData.value = {
      voteStarted: !!campaign.voteStarted,
      campaigns: campaign.campaigns || []
    }
  } catch {}
  for (const h of activeHouseguests.value) {
    voteSelections.value[h.id] ??= ''
  }
}

function formatTime(t: string) { return t ? new Date(t).toLocaleString('zh-CN') : '' }

useBbRefresh(fetchData,
  '/eviction/campaign', '/eviction/start-vote', '/eviction/night/start', '/eviction/night/reset',
  '/eviction/result', '/eviction/restore', '/hoh', '/nomination/set', '/nomination/replace', '/nomination/undo',
  '/nomination/bbbb-winner', '/veto/use', '/round-twist', '/houseguests', '/season/set', '/season/next', '/season/reset'
)
useBbRefresh(loadVotes, '/eviction/vote')
onMounted(fetchData)
</script>

<style scoped>
.bb-eviction-admin { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.stats-row { display: flex; gap: 16px; margin-bottom: 20px; }
.stat-card { flex: 1; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 16px; text-align: center; }
.stat-value { font-size: 28px; font-weight: 700; color: var(--e-ink-text); }
.stat-label { font-size: 12px; color: var(--e-ink-muted); margin-top: 4px; }
.vote-manage-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.vote-manage-section h3 { margin: 0 0 16px; font-size: 16px; color: var(--e-ink-text); }
.vote-grid { display: flex; flex-direction: column; gap: 8px; }
.vote-row { display: flex; align-items: center; gap: 12px; padding: 10px 14px; background: var(--e-ink-panel); border-radius: 0; border: 1px solid var(--e-ink-rule-soft); }
.vote-row.voted { border-color: var(--e-ink-rule); }
.vote-row.isHoh { border-color: var(--e-ink-rule); background: var(--e-ink-paper); }
.vote-row.isNominee { border-color: var(--e-ink-rule); background: var(--e-ink-paper); }
.voter-info { flex: 1; min-width: 0; }
.voter-name { font-size: 14px; color: var(--e-ink-text); font-weight: 500; }
.hoh-tag { display: inline-block; margin-left: 8px; font-size: 10px; color: var(--e-ink-text); background: var(--e-ink-panel); padding: 1px 8px; border-radius: 0; }
.nominee-tag { display: inline-block; margin-left: 8px; font-size: 10px; color: var(--e-ink-muted); background: var(--e-ink-panel); padding: 1px 8px; border-radius: 0; }
.voter-vote { width: 120px; text-align: center; }
.voted-target { color: var(--e-ink-text); font-size: 13px; }
.not-voted { color: var(--e-ink-muted); font-size: 12px; }
.voter-action { width: 160px; }
.bb-select-sm { width: 100%; padding: 6px 8px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 12px; }
.bb-select-sm:disabled { opacity: 0.4; cursor: not-allowed; background: var(--e-ink-paper); }
.bb-select-sm:focus { border-color: var(--e-ink-text); outline: none; }
.bb-select-sm option { background: var(--e-ink-paper); color: var(--e-ink-text); }
.twist-action-hint { padding: 10px 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 12px; }
.votes-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 12px; }
.bb-table { width: 100%; border-collapse: collapse; }
.bb-table th, .bb-table td { padding: 10px 16px; text-align: left; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 14px; color: var(--e-ink-text); }
.bb-table th { color: var(--e-ink-muted); font-size: 12px; text-transform: uppercase; }
.highlight { color: var(--e-ink-text); font-weight: 500; }
.time { font-size: 12px; color: var(--e-ink-muted); }
.tally-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.tally-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.tally-header h3 { margin: 0; font-size: 16px; color: var(--e-ink-text); }
.tally-hint { font-size: 12px; color: var(--e-ink-muted); }
.tally-grid { display: flex; flex-direction: column; gap: 10px; }
.tally-card { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; transition: all 0.3s ease; }
.tally-card.leading { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.tally-rank { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; border-radius: 0; font-size: 12px; font-weight: 700; color: var(--e-ink-muted); background: var(--e-ink-paper-tint); flex-shrink: 0; }
.tally-card:nth-child(1) .tally-rank { background: var(--e-ink-panel); color: var(--e-ink-muted); }
.tally-card:nth-child(2) .tally-rank { background: var(--e-ink-panel); color: var(--e-ink-text); }
.tally-card:nth-child(3) .tally-rank { background: var(--e-ink-panel); color: var(--e-ink-text); }
.tally-avatar { flex-shrink: 0; }
.tally-info { min-width: 80px; }
.tally-name { font-size: 14px; font-weight: 600; color: var(--e-ink-text); }
.tally-votes-text { font-size: 12px; color: var(--e-ink-muted); margin-top: 2px; }
.tally-bar-wrap { flex: 1; height: 6px; background: var(--e-ink-text); border-radius: 0; overflow: hidden; }
.tally-bar { height: 100%; background: var(--e-ink-text); border-radius: 0; transition: width 0.5s ease; }
.tally-card.leading .tally-bar { background: var(--e-ink-text); }
.tally-count { font-size: 20px; font-weight: 700; color: var(--e-ink-muted); min-width: 32px; text-align: right; flex-shrink: 0; }
.tally-card.leading .tally-count { color: var(--e-ink-muted); }
.tally-empty { text-align: center; color: var(--e-ink-muted); font-size: 13px; padding: 16px; }
.campaign-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.campaign-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.campaign-header h3 { margin: 0; font-size: 16px; color: var(--e-ink-text); }
.campaign-status { font-size: 12px; padding: 2px 10px; border-radius: 0; border: 1px solid; }
.campaign-status.pending { color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.campaign-status.open { color: var(--e-ink-muted); background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.campaign-grid { display: flex; flex-direction: column; gap: 10px; }
.campaign-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 16px; }
.campaign-name-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.campaign-name { font-size: 14px; font-weight: 600; color: var(--e-ink-text); }
.campaign-submitted-tag { font-size: 10px; color: var(--e-ink-muted); background: var(--e-ink-paper-tint); padding: 1px 8px; border-radius: 0; }
.campaign-pending-tag { font-size: 10px; color: var(--e-ink-muted); background: var(--e-ink-paper-tint); padding: 1px 8px; border-radius: 0; }
.campaign-content { font-size: 14px; color: var(--e-ink-text); line-height: 1.6; white-space: pre-wrap; word-break: break-word; }
.campaign-empty { font-size: 13px; color: var(--e-ink-muted); }
.campaign-time { margin-top: 8px; font-size: 11px; color: var(--e-ink-muted); }
.campaign-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 16px; }
.campaign-progress { font-size: 12px; color: var(--e-ink-muted); }
.campaign-open-hint { font-size: 12px; color: var(--e-ink-muted); }
.vote-locked-hint { padding: 10px 14px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; font-size: 13px; color: var(--e-ink-text); margin-bottom: 12px; }
.bb-btn-gold { border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.bb-btn-gold:hover { background: var(--e-ink-panel); }
</style>
