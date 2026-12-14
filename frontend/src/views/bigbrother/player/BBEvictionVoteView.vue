<template>
  <div class="bb-eviction-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>淘汰投票</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
          <span v-if="isHistory" class="history-tag">历史记录</span>
          <span v-else-if="isFuture" class="future-tag">未开始</span>
        </div>
      </div>
    </header>

    <!-- 加载中 -->
    <div v-if="loading" class="loading-state">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <template v-else-if="isCurrentRound">
      <!-- 投票开始后：向所有选手展示被提名人的拉票内容 -->
      <div class="wb-vote-board eviction-ballot-workspace">
        <header v-if="seasonStore.currentStage === 'eviction_vote' || seasonStore.currentStage === 'eviction'" class="eviction-ballot-phase">
          <h2>{{ seasonStore.currentStage === 'eviction' ? '等待公布' : campaignData.voteStarted ? '淘汰投票进行中' : '拉票阶段' }}</h2>
          <span v-if="seasonStore.currentStage === 'eviction_vote' && isNominee" class="eviction-ballot-role">被提名人</span>
          <span v-else-if="seasonStore.currentStage === 'eviction_vote' && isHoh" class="eviction-ballot-role">房主</span>
        </header>

        <div v-if="hasVoted" class="voted-card">
          <div class="voted-icon"><BBIcon name="vote" /></div>
          <div class="voted-info">
            <div class="voted-label">投票已提交</div>
            <div class="voted-target">你的选票投给 {{ myVote?.targetName }}</div>
          </div>
        </div>

        <div v-if="isHoh && !hasVoted && campaignData.voteStarted" class="hoh-vote-note">
          <BBIcon name="crown" /> 你是本周的 HOH，请正常投票。你的投票仅在出现平票时作为最终裁决使用，不影响常规计票。
        </div>

        <!-- 投票开始前：被提名人撰写拉票内容 -->
        <div v-if="isNominee && seasonStore.currentStage === 'eviction_vote' && !campaignData.voteStarted" class="campaign-form-card wb-panel">
          <div class="campaign-form-title"><BBIcon name="megaphone" /> 拉票时间</div>
          <div class="campaign-form-desc">
投票开启前可以提交和修改拉票内容。投票开启后，所有选手都能看到你的发言。
          </div>
          <textarea
            v-model="campaignInput" aria-label="拉票内容"
            class="campaign-textarea"
            rows="5"
            maxlength="1000"
            placeholder="写下你的拉票内容，向其他选手争取支持..."
          ></textarea>
          <div class="campaign-form-footer">
            <span class="campaign-char-count">{{ campaignInput.length }} / 1000</span>
            <button
              class="bb-btn bb-btn-primary"
              :disabled="!campaignInput.trim() || campaignSubmitting"
              @click="submitCampaign"
            >{{ campaignSubmitting ? '提交中...' : (myCampaign ? '更新拉票内容' : '确认提交') }}</button>
          </div>
          <div v-if="myCampaign" class="campaign-submitted-note">
             已提交（{{ formatTime(myCampaign.submittedAt) }}），管理员开始投票前可以修改
          </div>
        </div>

        <!-- 投票开始前：非被提名人等待拉票环节结束 -->
        <div v-if="!isNominee && seasonStore.currentStage === 'eviction_vote' && !campaignData.voteStarted" class="campaign-waiting-card">
          <div class="nominee-waiting-icon"><BBIcon name="megaphone" /></div>
          <div class="nominee-waiting-title">拉票环节进行中</div>
          <div class="nominee-waiting-desc">被提名人正在撰写拉票内容，管理员开始投票后即可查看拉票内容并投票。</div>
        </div>

        <div v-if="isNominee && seasonStore.currentStage === 'eviction_vote' && campaignData.voteStarted" class="nominee-waiting-card">
          <div class="nominee-waiting-icon"><BBIcon name="clock" /></div>
          <div class="nominee-waiting-title">你本轮是被提名者，等待其他玩家投票</div>
          <div class="nominee-waiting-desc">作为被提名人，你无法参与本轮淘汰投票。结果将在投票结束后公布。</div>
          <div class="nominee-list-preview">
            <div class="nominee-list-label">本轮被提名人：</div>
            <div class="nominee-chips">
              <span v-for="(name, i) in voteOptions" :key="i" class="nominee-chip"
                :class="{ 'is-self': voteOptionIds[i] === authStore.currentUser?.id }">
                <BBAvatar :name="name" :avatar="avatarMap[voteOptionIds[i]] || null" size="sm" />
                {{ name }}{{ voteOptionIds[i] === authStore.currentUser?.id ? '（你）' : '' }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="isNominee && seasonStore.currentStage === 'eviction'" class="nominee-waiting-card result-waiting">
          <div class="nominee-waiting-icon"><BBIcon name="bell" /></div>
          <div class="nominee-waiting-title">投票已结束，等待公布结果</div>
          <div class="nominee-waiting-desc">管理员即将宣布本轮淘汰结果。</div>
        </div>

        <div v-if="nomination && !hasVoted && !isNominee && seasonStore.currentStage === 'eviction_vote' && campaignData.voteStarted" class="vote-section wb-panel">
          <h3>{{ nomination?.ballotMode === 'save' ? '选择你要保留的对象' : '选择你要淘汰的对象' }}</h3>
          <div class="vote-options">
            <button type="button" v-for="(name, i) in voteOptions" :key="i" class="vote-option" :aria-pressed="selectedVote === voteOptionIds[i]"
              :class="{ selected: selectedVote === voteOptionIds[i] }"
              @click="selectedVote = voteOptionIds[i]">
              <BBAvatar :name="name" :avatar="avatarMap[voteOptionIds[i]] || null" size="md" />
              <span class="vote-name">{{ name }}</span>
              <span class="eviction-option-check" aria-hidden="true">{{ selectedVote === voteOptionIds[i] ? '✓' : '○' }}</span>
            </button>
          </div>
          <div class="vote-action eviction-ballot-footer">
            <span role="status">{{ selectedVote ? '已选择 ' + (voteOptions[voteOptionIds.indexOf(selectedVote)] || '') : '请先选择一位房客' }}</span>
            <button class="bb-btn bb-btn-primary" :disabled="!selectedVote" @click="castVote">确认投票</button>
          </div>
        </div>

        <div v-if="campaignData.voteStarted && campaignData.campaigns.length > 0" class="campaign-display wb-panel">
          <h3>被提名人拉票</h3>
          <div class="campaign-display-list">
            <div v-for="c in campaignData.campaigns" :key="c.playerId" class="campaign-display-item">
              <div class="campaign-display-head">
                <BBAvatar :name="c.playerName" :avatar="avatarMap[c.playerId] || null" size="sm" />
                <span class="campaign-display-name">{{ c.playerName }}</span>
              </div>
              <div class="campaign-display-text">{{ c.content }}</div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 历史轮次展示提名 -->
    <div v-if="nomination && isHistory" class="nomination-summary wb-panel">
      <h3>被提名人</h3>
      <div class="nominees-list">
        <div v-for="(name, i) in (nomination.nomineeNames || [])" :key="i" class="nominee-chip">{{ name }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { bbGetCurrentNomination, bbGetNominationHistory, bbCastVote, bbGetMyVote, bbGetCurrentHoh, bbGetActiveHouseguests, bbGetEvictionCampaign, bbSubmitEvictionCampaign } from '../../../services/bbApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import type { BBNomination, BBEvictionVote } from '../../../types/bigbrother'

const route = useRoute()
const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()

const roundNum = computed(() => Number(route.params.round) || 1)
const isCurrentRound = computed(() => roundNum.value === seasonStore.currentRoundNumber)
const isHistory = computed(() => seasonStore.isStageCompleted(roundNum.value, 'eviction_vote'))
const isFuture = computed(() => seasonStore.getStageStatus(roundNum.value, 'eviction_vote') === 'future')

const nomination = ref<BBNomination | null>(null)
const myVote = ref<BBEvictionVote | null>(null)
const currentHoh = ref<any>(null)
const selectedVote = ref<string>('')
const loading = ref(true)
const avatarMap = ref<Record<string, string | null>>({})
const campaignData = ref<{ voteStarted: boolean; campaigns: any[] }>({ voteStarted: false, campaigns: [] })
const campaignInput = ref('')
const campaignSubmitting = ref(false)

const myCampaign = computed(() => {
  if (!authStore.currentUser?.id) return null
  return campaignData.value.campaigns.find(c => c.playerId === authStore.currentUser?.id) || null
})

const hasVoted = computed(() => !!myVote.value)
const isHoh = computed(() => currentHoh.value?.winnerId === authStore.currentUser?.id)

const isNominee = computed(() => {
  if (!nomination.value || !authStore.currentUser?.id) return false
  // BBBB 胜者安全，可参与投票
  if ((nomination.value as any).bbbbWinnerId === authStore.currentUser.id) return false
  const allIds = [...nomination.value.nomineeIds]
  if (nomination.value.replacementNomineeId) allIds.push(nomination.value.replacementNomineeId)
  return allIds.includes(authStore.currentUser.id)
})

const voteOptions = computed(() => {
  if (!nomination.value) return []
  const names = [...nomination.value.nomineeNames]
  if (nomination.value.replacementNomineeName) names.push(nomination.value.replacementNomineeName)
  return [...new Set(names)]
})

const voteOptionIds = computed(() => {
  if (!nomination.value) return []
  const ids = [...nomination.value.nomineeIds]
  if (nomination.value.replacementNomineeId) ids.push(nomination.value.replacementNomineeId)
  return [...new Set(ids)]
})

async function castVote() {
  if (!selectedVote.value) return
  const idx = voteOptionIds.value.indexOf(selectedVote.value)
  const name = voteOptions.value[idx] || ''
  try {
    await bbCastVote(selectedVote.value, name)
    myVote.value = { targetId: selectedVote.value, targetName: name } as any
    alert('投票成功！')
  } catch (e: any) {
    alert(e?.message || '投票失败')
  }
}

async function submitCampaign() {
  const content = campaignInput.value.trim()
  if (!content || campaignSubmitting.value) return
  campaignSubmitting.value = true
  try {
    const entry = await bbSubmitEvictionCampaign(content)
    const others = campaignData.value.campaigns.filter(c => c.playerId !== entry.playerId)
    campaignData.value = {
      voteStarted: campaignData.value.voteStarted,
      campaigns: [...others, entry]
    }
    alert('拉票内容已提交！')
  } catch (e: any) {
    alert(e?.message || '提交失败')
  } finally {
    campaignSubmitting.value = false
  }
}

function formatTime(t: string) {
  return t ? new Date(t).toLocaleString('zh-CN') : ''
}

async function fetchData() {
  // 加载提名数据（当前轮次用 /current 接口，历史轮次用 history 接口）
  if (isCurrentRound.value) {
    try { nomination.value = await bbGetCurrentNomination() } catch {}
  } else {
    try {
      const history = await bbGetNominationHistory()
      const roundKey = `round-${roundNum.value}`
      nomination.value = history.find(h => h.roundId === roundKey) || null
    } catch {}
  }
  if (isCurrentRound.value) {
    try { currentHoh.value = await bbGetCurrentHoh() } catch {}
    await loadMyVote()
    try {
      const campaign = await bbGetEvictionCampaign()
      campaignData.value = {
        voteStarted: !!campaign.voteStarted,
        campaigns: campaign.campaigns || []
      }
      // 首次加载时回填自己已提交的内容；正在编辑时不要覆盖
      const mine = campaignData.value.campaigns.find(c => c.playerId === authStore.currentUser?.id)
      if (mine && loading.value && !campaignInput.value) campaignInput.value = mine.content
    } catch {}
  }
  try {
    const list = await bbGetActiveHouseguests()
    const m: Record<string, string | null> = {}
    for (const h of (list || [])) m[h.id] = (h as any).avatar || null
    avatarMap.value = m
  } catch {}
  loading.value = false
}

async function loadMyVote() {
  if (!isCurrentRound.value) return
  try { myVote.value = await bbGetMyVote() } catch {}
}

useBbRefresh(fetchData,
  '/eviction/campaign', '/eviction/start-vote', '/eviction/night/start', '/eviction/night/reset',
  '/nomination/set', '/nomination/replace', '/nomination/undo', '/nomination/bbbb-winner', '/veto/use',
  '/round-twist', '/season/set', '/season/next', '/season/reset'
)
useBbRefresh(loadMyVote, '/eviction/vote')
onMounted(fetchData)
</script>

<style scoped>
.bb-eviction-player { max-width: 600px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.history-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.future-tag { background: var(--e-ink-panel); color: var(--e-ink-muted); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.hoh-vote-note { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 16px; font-size: 14px; color: var(--e-ink-text); margin-bottom: 16px; line-height: 1.6; }
.loading-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 60px 20px; color: var(--e-ink-muted); font-size: 14px; }
.loading-spinner { width: 32px; height: 32px; border: 3px solid var(--e-ink-rule-soft); border-top-color: var(--e-ink-text); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.voted-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; display: flex; align-items: center; gap: 16px; margin-bottom: 20px; }
.voted-icon { font-size: 36px; }
.voted-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.voted-target { font-size: 16px; font-weight: 600; color: var(--e-ink-text); margin-top: 4px; }
.vote-section, .nomination-summary { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.vote-section h3, .nomination-summary h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.vote-options { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
.vote-option { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; cursor: pointer; transition: all 0.2s; }
.vote-option:hover { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.vote-option.selected { border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.vote-icon { font-size: 20px; }
.vote-name { flex: 1; font-size: 15px; color: var(--e-ink-text); }
.check-mark { color: var(--e-ink-text); font-size: 18px; font-weight: 700; }
.vote-action { text-align: center; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 10px 28px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.nominees-list { display: flex; gap: 12px; flex-wrap: wrap; }
.nominee-chip { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 8px 16px; font-size: 14px; color: var(--e-ink-text); }
.nominee-chip.is-self { background: var(--e-ink-panel); border-color: var(--e-ink-rule); color: var(--e-ink-muted); font-weight: 600; }
.nominee-waiting-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 28px 24px; margin-bottom: 20px; text-align: center; }
.nominee-waiting-card.result-waiting { background: var(--e-ink-panel); border-color: var(--e-ink-rule); }
.nominee-waiting-icon { font-size: 48px; margin-bottom: 12px; }
.nominee-waiting-title { font-size: 18px; font-weight: 600; color: var(--e-ink-muted); margin-bottom: 8px; }
.result-waiting .nominee-waiting-title { color: var(--e-ink-text); }
.nominee-waiting-desc { font-size: 14px; color: var(--e-ink-muted); line-height: 1.6; }
.nominee-list-preview { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--e-ink-rule-soft); text-align: left; }
.nominee-list-label { font-size: 13px; color: var(--e-ink-muted); margin-bottom: 10px; }
.nominee-chips { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.campaign-form-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; margin-bottom: 20px; }
.campaign-form-title { font-size: 18px; font-weight: 600; color: var(--e-ink-text); margin-bottom: 10px; }
.campaign-form-desc { font-size: 13px; color: var(--e-ink-muted); line-height: 1.7; margin-bottom: 14px; }
.campaign-textarea { width: 100%; box-sizing: border-box; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text); font-size: 14px; line-height: 1.6; padding: 12px; resize: vertical; min-height: 120px; outline: none; font-family: inherit; }
.campaign-textarea:focus { border-color: var(--e-ink-text); }
.campaign-form-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 12px; gap: 12px; }
.campaign-char-count { font-size: 12px; color: var(--e-ink-muted); }
.campaign-submitted-note { margin-top: 12px; font-size: 12px; color: var(--e-ink-muted); }
.campaign-waiting-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 28px 24px; margin-bottom: 20px; text-align: center; }
.campaign-waiting-card .nominee-waiting-title { color: var(--e-ink-text); }
.campaign-display { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.campaign-display h3 { margin: 0 0 14px; font-size: 16px; color: var(--e-ink-text); }
.campaign-display-list { display: flex; flex-direction: column; gap: 12px; }
.campaign-display-item { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 16px; }
.campaign-display-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.campaign-display-name { font-size: 14px; font-weight: 600; color: var(--e-ink-text); }
.campaign-display-text { font-size: 14px; color: var(--e-ink-text); line-height: 1.6; white-space: pre-wrap; word-break: break-word; }
</style>
