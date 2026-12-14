<template>
  <div class="bb-veto-player wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>否决权会议</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ roundNum }}周</span>
          <span v-if="isHistory" class="history-tag">历史记录</span>
          <span v-else-if="isFuture" class="future-tag">未开始</span>
        </div>
      </div>
    </header>

    <div class="veto-workspace">
      <div class="veto-workspace-main">
        <div v-if="veto?.status === 'used'" class="result-banner used">
          <span class="result-icon"><BBIcon name="check" /></span>
          <span>否决权已使用，{{ veto.usedOnPlayerName }} 已从提名名单中移除</span>
        </div>
        <div v-if="veto?.status === 'skipped'" class="result-banner skipped">
          <span class="result-icon"><BBIcon name="skip" /></span>
          <span>否决权未被使用，最终提名名单已确认</span>
        </div>
        <section class="veto-task wb-panel" aria-label="当前仪式环节">
          <header class="veto-task-head">
            <h2>仪式现场</h2>
            <span class="veto-phase" role="status">{{ isFuture ? '未开始' : isHistory ? '历史记录' : veto?.ceremony?.closingSpoken ? '仪式结束' : veto?.status === 'used' ? '已使用' : veto?.status === 'skipped' ? '未使用 · 等待结束发言' : !veto?.ceremony?.started ? '等待开始' : !veto.ceremony.openingSpoken ? '开场发言' : '等待决定' }}</span>
          </header>
          <p v-if="!veto" class="veto-task-note">暂无否决权记录。</p>
          <p v-else-if="!isVetoHolder && !isHistory && !isFuture && veto.status === 'pending'" class="veto-task-note">由否决权持有者决定是否使用。可查看本轮提名名单。</p>
          <div v-if="veto && isVetoHolder && !isFuture" class="veto-speech">
          <div v-if="!veto.ceremony?.started" class="cer-waiting">
            等待管理员在管理员端点击「仪式开始」…
          </div>
          <template v-else>
            <div v-if="!veto.ceremony?.openingSpoken" class="cer-actions">
              <button class="bb-btn bb-btn-primary" :disabled="speaking" @click="speak('opening')">发表开场发言</button>
            </div>
            <div v-else-if="veto.status === 'skipped' && !veto.ceremony?.closingSpoken" class="cer-actions">
              <button class="bb-btn bb-btn-primary" :disabled="speaking" @click="speak('closing')">发表结束发言</button>
            </div>
            <div v-else-if="veto.ceremony?.closingSpoken" class="cer-done">POV 仪式已结束</div>
          </template>
          </div>
        <div v-if="isVetoHolder && canOperate" class="action-section wb-panel">
          <div class="action-header">
            <span class="action-icon"><BBIcon name="bolt" /></span>
            <div class="action-header-text">
              <div class="action-title">是否使用否决权</div>
              <div class="action-subtitle">你可以选择使用否决权拯救一名被提名者，或跳过不使用</div>
            </div>
          </div>
          <div class="action-buttons">
            <button class="bb-btn bb-btn-use" @click="showUseModal = true">
               使用否决权
            </button>
            <button class="bb-btn bb-btn-skip" @click="showSkipModal = true">
              <BBIcon name="skip" /> 不使用否决权
            </button>
          </div>
        </div>
        </section>
        <details v-if="veto && isVetoHolder && !isFuture" class="draft-panel wb-panel wb-draft" :open="!veto.ceremony?.started">
          <summary>编辑发言稿</summary>
          <div class="wb-draft-fields">
            <div class="draft-field">
              <label>开场发言</label>
              <textarea v-model="draftOpening" class="draft-textarea" rows="2"
                placeholder="现在是POV仪式，我作为否决权获得者，将决定是否使用否决权。"></textarea>
            </div>
            <div class="draft-field">
              <label>使用否决权发言 <span class="draft-hint">可用 {name} 代表被拯救者</span></label>
              <textarea v-model="draftUse" class="draft-textarea" rows="3"
                placeholder="我决定对{name}使用POV。因为我对{name}使用了POV，所以HOH需要选择1名其他房客进行替补。"></textarea>
            </div>
            <div class="draft-field">
              <label>不使用否决权发言</label>
              <textarea v-model="draftSkip" class="draft-textarea" rows="2"
                placeholder="我决定不使用POV"></textarea>
            </div>
            <div class="draft-field">
              <label>结束发言</label>
              <textarea v-model="draftClosing" class="draft-textarea" rows="2"
                placeholder="POV仪式结束。"></textarea>
            </div>
            <div class="draft-actions">
              <button class="bb-btn bb-btn-primary" :disabled="savingDrafts" @click="saveDrafts()">
                {{ savingDrafts ? '保存中…' : '保存发言稿' }}
              </button>
              <span v-if="draftSavedTip" class="draft-saved-tip">已保存</span>
            </div>
          </div>
        </details>
      </div>
      <aside class="veto-workspace-aside" aria-label="房客名单与仪式记录">
        <div v-if="veto" class="veto-card" :class="{ 'no-winner': !veto.winnerId }">
          <div class="veto-icon"><BBIcon name="shield" /></div>
          <div class="veto-info">
            <div class="veto-label">否决权持有者</div>
            <div class="veto-winner">{{ veto.winnerName || '暂无' }}</div>
            <div class="veto-status">{{ vetoStatusText }}</div>
            <div v-if="veto.used && veto.usedOnPlayerName" class="veto-saved">
              拯救: <strong class="highlight">{{ veto.usedOnPlayerName }}</strong>
              <span class="veto-removed">已从提名名单中移除</span>
            </div>
          </div>
        </div>
        <div v-else class="veto-card empty">
          <p>暂无否决权记录</p>
        </div>
        <div v-if="nomination" class="nomination-panel wb-panel">
          <div class="nom-title"><BBIcon name="target" /> 当前提名</div>
          <div class="nom-names">
            <span v-for="(name, i) in nomination.nomineeNames" :key="i" class="nom-tag">{{ name }}</span>
            <span v-if="!nomination.nomineeNames?.length" class="nom-empty">暂无提名</span>
          </div>
        </div>
        <details v-if="veto && isVetoHolder && !isFuture && veto.ceremony?.started" class="veto-archive wb-panel" :open="!veto.ceremony?.closingSpoken">
          <summary>客厅发言记录</summary>
          <CeremonyChat room-id="living_room" title="POV 仪式记录（客厅）" empty-text="暂无发言" />
        </details>
      </aside>
    </div>

    <Teleport to="body">
      <div v-if="showUseModal" class="bb-modal-overlay" @click.self="showUseModal = false">
        <div class="bb-modal">
          <div class="bb-modal-header">
            <h3>使用否决权</h3>
            <button class="close-btn" @click="showUseModal = false">✕</button>
          </div>
          <div class="bb-modal-body">
            <p class="use-hint">选择要拯救的被提名人：</p>
            <div class="nominee-list">
              <label v-for="n in nomineeOptions" :key="n.id" class="nominee-option"
                :class="{ selected: savePlayerId === n.id }">
                <input type="radio" :value="n.id" v-model="savePlayerId" class="nominee-radio" />
                <span class="nominee-name">{{ n.name }}</span>
              </label>
            </div>
            <div v-if="nomineeOptions.length === 0" class="no-nominees">
              暂无被提名者
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="showUseModal = false">取消</button>
              <button class="bb-btn bb-btn-primary" :disabled="!savePlayerId || using" @click="useVeto">
                {{ using ? '确认中...' : '确认拯救' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 不使用否决权确认弹窗 -->
    <Teleport to="body">
      <div v-if="showSkipModal" class="bb-modal-overlay" @click.self="showSkipModal = false">
        <div class="bb-modal skip-modal">
          <div class="bb-modal-header">
            <h3>确认不使用否决权</h3>
            <button class="close-btn" @click="showSkipModal = false">✕</button>
          </div>
          <div class="bb-modal-body">
            <div class="skip-confirm-text">
              不使用否决权，提名名单将保持不变，进入驱逐投票阶段。
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="showSkipModal = false">取消</button>
              <button class="bb-btn bb-btn-warning" :disabled="skipping" @click="skipVeto">
                {{ skipping ? '确认中...' : '确认不使用' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useRoute } from 'vue-router'
import { useBbAuthStore } from '../../../stores/bbAuthStore'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import { bbGetVetoHistory, bbGetCurrentNomination, bbUseVeto, bbSkipVeto, bbVetoSpeech, bbVetoSaveDrafts } from '../../../services/bbApi'
import type { BBVetoRecord, BBNomination } from '../../../types/bigbrother'
import CeremonyChat from '../../../components/bigbrother/CeremonyChat.vue'

const route = useRoute()
const authStore = useBbAuthStore()
const seasonStore = useBbSeasonStore()

const roundNum = computed(() => Number(route.params.round) || 1)
const isHistory = computed(() => seasonStore.isStageCompleted(roundNum.value, 'veto_ceremony'))
const isFuture = computed(() => seasonStore.getStageStatus(roundNum.value, 'veto_ceremony') === 'future')
const veto = ref<BBVetoRecord | null>(null)
const nomination = ref<BBNomination | null>(null)

const myId = computed(() => authStore.currentUser?.id || '')

// 是否为否决权持有者
const isVetoHolder = computed(() => {
  if (!veto.value || !veto.value.winnerId) return false
  return veto.value.winnerId === myId.value
})

// 是否可以操作（pending 状态 + 当前阶段）
const canOperate = computed(() => {
  if (!isVetoHolder.value) return false
  if (veto.value?.status !== 'pending') return false
  if (isFuture.value) return false
  // 管理员点击「仪式开始」后才能操作
  if (!veto.value?.ceremony?.started) return false
  // 当前必须是 veto_ceremony 阶段
  return seasonStore.currentStage === 'veto_ceremony'
})

const vetoStatusText = computed(() => {
  if (!veto.value) return ''
  if (veto.value.status === 'pending') return '⏳ 待决定'
  if (veto.value.status === 'used') return '✅ 已使用'
  if (veto.value.status === 'skipped') return '⏭️ 已跳过'
  return veto.value.used ? '✅ 已使用' : '⏳ 未使用'
})

const nomineeOptions = computed(() => {
  if (!nomination.value) return []
  return nomination.value.nomineeIds.map((id, i) => ({
    id,
    name: nomination.value!.nomineeNames[i] || id
  }))
})

// ===== 操作 =====
const showUseModal = ref(false)
const showSkipModal = ref(false)
const savePlayerId = ref('')
const using = ref(false)
const skipping = ref(false)
const speaking = ref(false)
const draftOpening = ref('')
const draftUse = ref('')
const draftSkip = ref('')
const draftClosing = ref('')
const draftsReady = ref(false)
const savingDrafts = ref(false)
const draftSavedTip = ref(false)

function syncDrafts(record: BBVetoRecord | null) {
  if (draftsReady.value) return
  const d: any = record?.ceremony?.drafts
  if (!d) return
  draftOpening.value = d.opening || ''
  draftUse.value = d.use || ''
  draftSkip.value = d.skip || ''
  draftClosing.value = d.closing || ''
  draftsReady.value = true
}

async function saveDrafts(showTip = true): Promise<boolean> {
  if (savingDrafts.value) return false
  savingDrafts.value = true
  try {
    await bbVetoSaveDrafts({
      opening: draftOpening.value,
      use: draftUse.value,
      skip: draftSkip.value,
      closing: draftClosing.value
    })
    draftsReady.value = true
    if (showTip) {
      draftSavedTip.value = true
      setTimeout(() => { draftSavedTip.value = false }, 2000)
    }
    return true
  } catch (e: any) {
    if (showTip) alert(e?.message || '保存发言稿失败')
    return false
  } finally {
    savingDrafts.value = false
  }
}

async function speak(phase: 'opening' | 'closing') {
  if (speaking.value) return
  speaking.value = true
  try {
    const text = phase === 'opening' ? draftOpening.value : draftClosing.value
    await bbVetoSpeech(phase, text)
    await fetchData()
  } catch (e: any) {
    alert(e?.message || '发言失败')
  } finally {
    speaking.value = false
  }
}

async function useVeto() {
  if (!savePlayerId.value || using.value) return
  using.value = true
  try {
    if (!(await saveDrafts(false))) return
    const p = nomineeOptions.value.find(n => n.id === savePlayerId.value)
    await bbUseVeto(savePlayerId.value, p?.name || '')
    showUseModal.value = false
    savePlayerId.value = ''
    await fetchData()
  } catch (e: any) {
    alert(e?.message || '操作失败')
  } finally {
    using.value = false
  }
}

async function skipVeto() {
  if (skipping.value) return
  skipping.value = true
  try {
    if (!(await saveDrafts(false))) return
    await bbSkipVeto()
    showSkipModal.value = false
    await fetchData()
  } catch (e: any) {
    alert(e?.message || '操作失败')
  } finally {
    skipping.value = false
  }
}

async function fetchData() {
  try {
    const history = await bbGetVetoHistory()
    const roundKey = `round-${roundNum.value}`
    veto.value = history.find(h => h.roundId === roundKey) || null
    syncDrafts(veto.value)
  } catch {}
  try {
    nomination.value = await bbGetCurrentNomination()
  } catch {}
}

useBbRefresh(fetchData, '/veto', '/nomination/set', '/nomination/replace', '/round-twist', '/season/set', '/season/next', '/season/reset')

let pollTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  fetchData()
  pollTimer = setInterval(() => {
    if (!isFuture.value) fetchData()
  }, 3000)
})
onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<style scoped>
.bb-veto-player { max-width: 600px; margin: 0 auto; padding: 16px; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: #edf1f0; margin: 0; }
.round-tag { background: #9bcac322; color: #9bcac3; padding: 2px 12px; border-radius: 10px; font-size: 12px; border: 1px solid #9bcac344; }
.history-tag { background: #88888822; color: #a4afb0; padding: 2px 12px; border-radius: 10px; font-size: 12px; border: 1px solid #88888844; }
.future-tag { background: #44444422; color: #6d7879; padding: 2px 12px; border-radius: 10px; font-size: 12px; border: 1px solid #44444444; }

.veto-card {
  background: #1c2022;
  border: 1px solid #d8c59d; border-radius: 12px;
  padding: 24px; display: flex; align-items: center; gap: 20px;
  margin-bottom: 16px;
}
.veto-card.no-winner { border-color: #4a5556; }
.veto-card.empty { border-color: #2e3031; }
.veto-card.empty p { text-align: center; color: #6d7879; width: 100%; margin: 0; }
.veto-icon { font-size: 48px; }
.veto-label { font-size: 12px; color: #a0aeac; text-transform: uppercase; }
.veto-winner { font-size: 20px; font-weight: 700; color: #d8c59d; }
.veto-status { font-size: 13px; color: #a4afb0; margin-top: 4px; }
.veto-saved { margin-top: 8px; font-size: 14px; color: #a4afb0; }
.highlight { color: #9bcac3; font-weight: 600; }
.veto-removed { display: block; font-size: 12px; color: #9bcac3; margin-top: 4px; }

/* 提名信息 */
.nomination-panel {
  background: #1c2022; border: 1px solid #ff444433; border-radius: 10px;
  padding: 16px 20px; margin-bottom: 16px;
}
.nom-title { font-size: 14px; font-weight: 600; color: #edf1f0; margin-bottom: 10px; }
.nom-names { display: flex; flex-wrap: wrap; gap: 8px; }
.nom-tag {
  padding: 6px 14px; border-radius: 8px; font-size: 14px; font-weight: 600;
  background: #ff444415; color: #ff4444; border: 1px solid #ff444433;
}
.nom-empty { font-size: 13px; color: #50595b; }

/* 操作区 */
.action-section {
  background: #1a1a0f;
  border: 1px solid #d8c59d44; border-radius: 12px;
  padding: 20px; margin-bottom: 16px;
}
.action-header {
  display: flex; align-items: flex-start; gap: 12px; margin-bottom: 16px;
}
.action-icon { font-size: 24px; }
.action-header-text { flex: 1; }
.action-title { font-size: 15px; font-weight: 600; color: #edf1f0; }
.action-subtitle { font-size: 12px; color: #a0aeac; margin-top: 4px; }
.action-buttons { display: flex; gap: 12px; }

/* 结果提示 */
.result-banner {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 18px; border-radius: 10px;
  font-size: 14px; margin-bottom: 16px;
}
.result-banner.used { background: #9bcac310; border: 1px solid #9bcac344; color: #9bcac3; }
.result-banner.skipped { background: #d8c59d10; border: 1px solid #d8c59d44; color: #d8c59d; }
.result-icon { font-size: 18px; }

/* 按钮 */
.bb-btn {
  background: transparent; border: 1px solid #9bcac344; color: #9bcac3;
  padding: 10px 24px; border-radius: 6px; cursor: pointer; font-size: 14px;
  transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px;
}
.bb-btn:hover:not(:disabled) { background: #9bcac322; }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-primary { background: #9bcac322; border-color: #9bcac3; }
.bb-btn-use { border-color: #9bcac344; color: #9bcac3; }
.bb-btn-use:hover { background: #9bcac322; }
.bb-btn-skip { border-color: #d8c59d44; color: #d8c59d; }
.bb-btn-skip:hover { background: #d8c59d15; }
.bb-btn-warning { border-color: #d8c59d44; color: #d8c59d; }
.bb-btn-warning:hover { background: #d8c59d15; }

/* 弹窗 */
.bb-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.bb-modal { background: #2c3234; border: 1px solid #9bcac344; border-radius: 12px; width: 400px; max-width: 90vw; }
.skip-modal { width: 440px; max-width: 92vw; }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #9bcac322; }
.bb-modal-header h3 { margin: 0; color: #9bcac3; font-size: 16px; }
.close-btn { background: none; border: none; color: #a0aeac; cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
.use-hint { color: #a4afb0; font-size: 14px; margin-bottom: 16px; }
.skip-confirm-text { font-size: 14px; color: #d8c59d; padding: 12px; background: #d8c59d08; border: 1px solid #d8c59d22; border-radius: 6px; }
.form-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }

/* 被提名者选择 */
.nominee-list { display: flex; flex-direction: column; gap: 8px; }
.nominee-option {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 16px; border: 1px solid #ffffff10; border-radius: 8px;
  cursor: pointer; transition: all 0.2s;
}
.nominee-option:hover { background: #ffffff08; border-color: #9bcac333; }
.nominee-option.selected { background: #9bcac315; border-color: #9bcac3; }
.nominee-radio { accent-color: #9bcac3; }
.nominee-name { font-size: 14px; color: #edf1f0; font-weight: 500; }
.no-nominees { text-align: center; color: #6d7879; font-size: 13px; padding: 16px; }
.draft-panel { background: #1c2022; border: 1px solid #4488ff44; border-radius: 12px; padding: 18px; margin-bottom: 16px; }
.draft-field { margin-bottom: 12px; }
.draft-field label { display: block; font-size: 13px; color: #7fb0ff; margin-bottom: 6px; }
.draft-hint { color: #a0aeac; font-size: 12px; margin-left: 6px; }
.draft-textarea { width: 100%; box-sizing: border-box; padding: 10px 12px; background: #131516; border: 1px solid #4488ff44; border-radius: 8px; color: #edf1f0; font-size: 14px; line-height: 1.5; outline: none; resize: vertical; font-family: inherit; }
.draft-actions { display: flex; align-items: center; gap: 12px; }
.draft-saved-tip { color: #6ee7a8; font-size: 13px; }
.ceremony-panel { background: #1c2022; border: 1px solid #d8c59d44; border-radius: 12px; padding: 18px; margin-bottom: 16px; }
.cer-title { font-size: 15px; font-weight: 700; color: #d8c59d; margin-bottom: 10px; }
.cer-msgs { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
.cer-msg { background: #1e2021; border-radius: 8px; padding: 8px 12px; font-size: 14px; color: #ddd; border-left: 3px solid #d8c59d66; }
.cer-sender { color: #d8c59d; font-weight: 600; margin-right: 6px; }
.cer-empty { color: #6d7879; font-size: 13px; }
.cer-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.cer-actions .bb-input { flex: 1; min-width: 180px; background: #131516; border: 1px solid #d8c59d44; color: #edf1f0; padding: 8px 12px; border-radius: 6px; outline: none; }
.cer-done { color: #9bcac3; font-size: 13px; }
.cer-waiting { color: #aeb9ba; font-size: 14px; padding: 8px 0; }
</style>
