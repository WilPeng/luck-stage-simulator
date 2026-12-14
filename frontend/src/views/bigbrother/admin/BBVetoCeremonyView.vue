<template>
  <div class="bb-veto-admin wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>否决权会议</h1>
        <div class="wb-meta">
          <span class="round-tag">第{{ $route.params.round }}周</span>
        </div>
      </div>
    </header>

    <div v-if="twistInfo?.isBoomerangPendant" class="twist-info-bar">
      <span class="twist-item boomerang">回旋镖护符：使用否决权时将拯救所有被提名者，HOH 需重新提名全部人</span>
    </div>

    <div class="veto-workspace">
      <div class="veto-workspace-main">
        <div v-if="veto?.status === 'used' && nomination && nomination.nomineeIds.length < 2" class="replacement-hint">
          <span v-if="twistInfo?.isBoomerangPendant">回旋镖护符已触发！提名名单已清空，请前往<a href="javascript:void(0)" @click="$router.push('/games/bigbrother/admin/round/' + $route.params.round + '/replacement-nom')" class="link">替换提名</a>重新提名全部人</span>
          <span v-else><BBIcon name="warning" /> 否决权已使用，请等待房主选择替补提名</span>
        </div>
        <div v-if="veto?.status === 'skipped'" class="final-nomination-confirmed">
          <span>否决权<strong>未被使用</strong>，最终提名名单已确认：<strong class="final-names">{{ finalNomineeNames.join('、') }}</strong>，将进入驱逐投票阶段。</span>
        </div>
        <section class="veto-task wb-panel" aria-label="当前仪式环节">
          <header class="veto-task-head">
            <h2>仪式现场</h2>
            <span class="veto-phase" role="status">{{ veto?.ceremony?.closingSpoken ? '仪式结束' : veto?.status === 'used' ? '已使用 · 查看后续提名' : veto?.status === 'skipped' ? '未使用 · 等待结束发言' : !veto?.ceremony?.started ? '等待开始' : !veto.ceremony.openingSpoken ? '开场发言' : '等待决定' }}</span>
          </header>
          <p v-if="!veto" class="veto-task-note">暂无否决权记录。比赛产生持有者后可开始仪式。</p>
          <div v-if="veto" class="veto-speech">
          <div class="cer-actions">
            <button v-if="!veto.ceremony?.started" class="bb-btn bb-btn-primary" :disabled="ceremonyBusy" @click="startCeremony"><BBIcon name="play" /> 仪式开始（移动到客厅）</button>
            <template v-else-if="!veto.ceremony?.openingSpoken">
              <input v-model="ceremonyText" class="cer-input" placeholder="POV 开场发言（留空默认）" />
              <button class="bb-btn bb-btn-primary" :disabled="ceremonyBusy" @click="speak('opening')">发表开场发言</button>
            </template>
            <template v-else-if="veto.status === 'skipped' && !veto.ceremony?.closingSpoken">
              <input v-model="ceremonyText" class="cer-input" placeholder="结束发言（留空默认：POV仪式结束。）" />
              <button class="bb-btn bb-btn-primary" :disabled="ceremonyBusy" @click="speak('closing')">发表结束发言</button>
            </template>
            <span v-else-if="veto.ceremony?.closingSpoken" class="cer-done">POV 仪式已结束</span>
            <button v-if="veto.status && veto.status !== 'pending'" class="bb-btn bb-btn-danger veto-undo" :disabled="ceremonyBusy" @click="undoDecision"><BBIcon name="back" /> 撤销 POV 决策</button>
          </div>
          </div>
        <div class="action-section wb-panel">
          <h3>是否使用否决权</h3>
          <div class="action-buttons">
            <button class="bb-btn" :disabled="!veto || veto.status !== 'pending' || !veto.ceremony?.started" @click="showUseModal = true">使用否决权</button>
            <button class="bb-btn" :disabled="!veto || veto.status !== 'pending' || !veto.ceremony?.started" @click="showSkipModal = true"><BBIcon name="skip" /> 不使用否决权</button>
          </div>
        </div>
        </section>

      </div>
      <aside class="veto-workspace-aside" aria-label="房客名单与仪式记录">
        <div v-if="veto" class="veto-card">
          <div class="veto-icon"><BBIcon name="shield" /></div>
          <div class="veto-info">
            <div class="veto-label">否决权持有者</div>
            <div class="veto-winner-row">
              <BBAvatar :name="veto.winnerName" :avatar="vetoWinnerAvatar" size="md" />
              <span class="veto-winner">{{ veto.winnerName }}</span>
            </div>
            <div class="veto-status">
              <template v-if="veto.status === 'pending'"><BBIcon name="clock" /> 待决定</template>
              <template v-else-if="veto.status === 'used'">已使用</template>
              <template v-else-if="veto.status === 'skipped'"><BBIcon name="skip" /> 已跳过</template>
              <template v-else>{{ veto.used ? '已使用' : '未使用' }}</template>
            </div>
            <div v-if="veto.status === 'used' && veto.usedOnPlayerName" class="veto-saved">
              拯救: <strong class="highlight">{{ veto.usedOnPlayerName }}</strong>
              <span v-if="twistInfo?.isBoomerangPendant" class="veto-boomerang">（回旋镖护符：全部被提名者已获救）</span>
            </div>
          </div>
        </div>
        <div v-else class="veto-card empty">
          <p>暂无否决权记录</p>
        </div>
        <div class="status-panel wb-panel">
          <div class="status-row hoh-row">
            <span class="status-label"><BBIcon name="crown" /> 当前 HOH</span>
            <span class="status-value" :class="{ 'no-data': !hoh?.winnerName }">
              {{ hoh?.winnerName || '暂无' }}
            </span>
          </div>
          <div class="status-row nom-row">
            <span class="status-label"><BBIcon name="target" /> 被提名人</span>
            <span class="status-value" :class="{ 'no-data': !nomination?.nomineeNames?.length }">
              {{ nomination?.nomineeNames?.join('、') || '暂无' }}
            </span>
          </div>
        </div>
        <details v-if="veto" class="veto-archive wb-panel" :open="!veto.ceremony?.closingSpoken">
          <summary>客厅发言记录</summary>
          <CeremonyChat room-id="living_room" title="POV 仪式记录（客厅）" empty-text="暂无发言" />
        </details>
      </aside>
    </div>

    <Teleport to="body">
      <div v-if="showSkipModal" class="bb-modal-overlay" @click.self="closeSkipModal">
        <div class="bb-modal skip-modal">
          <!-- 第一步：确认弹窗 -->
          <template v-if="!skipConfirmed">
            <div class="bb-modal-header"><h3>确认不使用否决权</h3><button class="close-btn" @click="closeSkipModal">✕</button></div>
            <div class="bb-modal-body">
              <div class="nomination-compare">
                <div class="compare-col">
                  <div class="compare-title"><BBIcon name="list" /> 初始提名</div>
                  <div class="compare-names">
                    <span v-for="name in initialNomineeNames" :key="name" class="compare-tag initial">{{ name }}</span>
                    <span v-if="initialNomineeNames.length === 0" class="no-nominees">暂无</span>
                  </div>
                </div>
                <div class="compare-arrow">→</div>
                <div class="compare-col">
                  <div class="compare-title final-title"><BBIcon name="target" /> 最终提名</div>
                  <div class="compare-names">
                    <span v-for="name in finalNomineeNames" :key="name" class="compare-tag final">{{ name }}</span>
                    <span v-if="finalNomineeNames.length === 0" class="no-nominees">暂无</span>
                  </div>
                </div>
              </div>
              <p class="skip-hint">不使用否决权，提名名单将保持不变，进入驱逐投票阶段。</p>
              <div class="form-actions">
                <button class="bb-btn" @click="closeSkipModal">取消</button>
                <button class="bb-btn bb-btn-warning" @click="skipVeto">确认不使用</button>
              </div>
            </div>
          </template>
          <!-- 第二步：结果展示 -->
          <template v-else>
            <div class="bb-modal-header"><h3>否决权已处理</h3><button class="close-btn" @click="closeSkipModal">✕</button></div>
            <div class="bb-modal-body">
              <div class="skip-result">
                <div class="skip-result-icon"><BBIcon name="skip" /></div>
                <div class="skip-result-text">否决权<strong>未被使用</strong></div>
                <div class="skip-result-detail">
                  持有者 <strong class="highlight">{{ veto?.winnerName }}</strong> 选择不使用否决权
                </div>
              </div>
              <div class="nomination-compare" style="margin-top: 16px;">
                <div class="compare-col">
                  <div class="compare-title"><BBIcon name="list" /> 初始提名</div>
                  <div class="compare-names">
                    <span v-for="name in initialNomineeNames" :key="name" class="compare-tag initial">{{ name }}</span>
                  </div>
                </div>
                <div class="compare-arrow">→</div>
                <div class="compare-col">
                  <div class="compare-title final-title"><BBIcon name="target" /> 最终提名（不变）</div>
                  <div class="compare-names">
                    <span v-for="name in finalNomineeNames" :key="name" class="compare-tag final">{{ name }}</span>
                  </div>
                </div>
              </div>
              <p class="skip-result-hint">最终提名名单已确认，将进入驱逐投票阶段。</p>
              <div class="form-actions">
                <button class="bb-btn bb-btn-primary" @click="closeSkipModal">知道了</button>
              </div>
            </div>
          </template>
        </div>
      </div>
    </Teleport>

    <!-- 使用否决权弹窗 -->
    <Teleport to="body">
      <div v-if="showUseModal" class="bb-modal-overlay" @click.self="showUseModal = false">
        <div class="bb-modal">
          <div class="bb-modal-header"><h3>使用否决权</h3><button class="close-btn" @click="showUseModal = false">✕</button></div>
          <div class="bb-modal-body">
            <p style="color:var(--e-ink-muted);font-size:14px;margin-bottom:16px;">选择要拯救的被提名人</p>
            <div class="form-group">
              <label>拯救对象</label>
              <select v-model="savePlayerId" class="bb-select">
                <option v-for="n in nomineeOptions" :key="n.id" :value="n.id">{{ n.name }}</option>
              </select>
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="showUseModal = false">取消</button>
              <button class="bb-btn bb-btn-primary" @click="useVeto">确认拯救</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'
import CeremonyChat from '../../../components/bigbrother/CeremonyChat.vue'
import { bbGetCurrentVeto, bbUseVeto, bbSkipVeto, bbGetCurrentNomination, bbGetCurrentHoh, bbGetNominationHistory, bbVetoCeremonyStart, bbVetoSpeech, bbUndoVetoDecision } from '../../../services/bbApi'
import type { BBVetoRecord, BBNomination, BBHohRecord } from '../../../types/bigbrother'

const veto = ref<BBVetoRecord | null>(null)
const ceremonyText = ref('')
const ceremonyBusy = ref(false)

async function undoDecision() {
  if (ceremonyBusy.value) return
  if (!confirm('确定撤销本轮 POV 决策吗？\n将还原提名名单（若已使用否决权）并回到否决权会议阶段。')) return
  ceremonyBusy.value = true
  try { await bbUndoVetoDecision(); await fetchData() }
  catch (e: any) { alert(e?.message || '撤销失败') }
  finally { ceremonyBusy.value = false }
}

async function startCeremony() {
  if (ceremonyBusy.value) return
  ceremonyBusy.value = true
  try { await bbVetoCeremonyStart(); await fetchData() }
  catch (e: any) { alert(e?.message || '开始仪式失败') }
  finally { ceremonyBusy.value = false }
}

async function speak(phase: 'opening' | 'closing') {
  if (ceremonyBusy.value) return
  ceremonyBusy.value = true
  try { await bbVetoSpeech(phase, ceremonyText.value); ceremonyText.value = ''; await fetchData() }
  catch (e: any) { alert(e?.message || '发言失败') }
  finally { ceremonyBusy.value = false }
}
const twistInfo = ref<any>(null)
const nomination = ref<BBNomination | null>(null)
const hoh = ref<BBHohRecord | null>(null)
const showUseModal = ref(false)
const showSkipModal = ref(false)
const skipConfirmed = ref(false)
const savePlayerId = ref('')
const initialNomination = ref<BBNomination | null>(null)

const vetoWinnerAvatar = computed(() => {
  return (veto.value as any)?.winnerAvatar || null
})

const nomineeOptions = computed(() => {
  if (!nomination.value) return []
  return nomination.value.nomineeIds.map((id, i) => ({
    id,
    name: nomination.value!.nomineeNames[i] || id
  }))
})

// 初始提名名单（否决权使用前）
const initialNomineeNames = computed(() => {
  return initialNomination.value?.nomineeNames || []
})

// 最终提名名单（当前提名，即否决权决定后的结果）
const finalNomineeNames = computed(() => {
  return nomination.value?.nomineeNames || []
})

async function fetchData() {
  try {
    const result = await bbGetCurrentVeto()
    veto.value = result as any
    twistInfo.value = (result as any)?.twists || null
  } catch {}
  try { nomination.value = await bbGetCurrentNomination() } catch {}
  try { hoh.value = await bbGetCurrentHoh() } catch {}
  // 获取提名历史，取最近的一条作为初始提名
  try {
    const history = await bbGetNominationHistory()
    if (history && history.length > 0) {
      initialNomination.value = history[0]
    }
  } catch {}
}

async function useVeto() {
  if (!savePlayerId.value) { alert('请选择要拯救的对象'); return }
  const p = nomineeOptions.value.find(n => n.id === savePlayerId.value)
  try {
    await bbUseVeto(savePlayerId.value, p?.name || '')
    showUseModal.value = false
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

async function skipVeto() {
  try {
    await bbSkipVeto()
    skipConfirmed.value = true
    await fetchData()
  } catch (e: any) { alert(e.message) }
}

// 关闭 skip 弹窗时重置状态
function closeSkipModal() {
  showSkipModal.value = false
  skipConfirmed.value = false
}

useBbRefresh(fetchData,
  '/veto', '/hoh', '/nomination', '/round-twist', '/season/set', '/season/next', '/season/reset'
)
onMounted(fetchData)
</script>

<style scoped>
.bb-veto-admin { max-width: 1000px; margin: 0 auto; }
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.round-tag { background: var(--e-ink-panel); color: var(--e-ink-text); padding: 2px 12px; border-radius: 0; font-size: 12px; border: 1px solid var(--e-ink-rule); }
.veto-card { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 24px; display: flex; align-items: center; gap: 20px; margin-bottom: 20px; }
.veto-card.empty { border-color: var(--e-ink-rule); }
.veto-card.empty p { text-align: center; color: var(--e-ink-muted); width: 100%; }
.veto-icon { font-size: 48px; }
.veto-label { font-size: 12px; color: var(--e-ink-muted); text-transform: uppercase; }
.veto-winner-row { display: flex; align-items: center; gap: 12px; margin-top: 4px; }
.veto-winner { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.veto-status { font-size: 13px; color: var(--e-ink-muted); margin-top: 4px; }
.veto-saved { margin-top: 8px; font-size: 14px; color: var(--e-ink-muted); }
.highlight { color: var(--e-ink-text); }
.veto-boomerang { display: block; font-size: 12px; color: var(--e-ink-text); margin-top: 4px; font-weight: 600; }
.twist-info-bar { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 14px 18px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 6px; }
.twist-item { font-size: 13px; color: var(--e-ink-muted); }
.twist-item.boomerang { color: var(--e-ink-text); }
.replacement-hint { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 16px; font-size: 14px; color: var(--e-ink-text); margin-bottom: 20px; }
.replacement-hint .link { color: var(--e-ink-text); text-decoration: underline; }
.final-nomination-confirmed { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 12px 16px; font-size: 14px; color: var(--e-ink-text); margin-bottom: 20px; }
.final-nomination-confirmed strong { color: var(--e-ink-text); }
.final-names { font-size: 15px; }
.status-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 16px 20px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 12px; }
.status-row { display: flex; align-items: center; gap: 12px; padding: 8px 0; }
.status-row + .status-row { border-top: 1px solid var(--e-ink-rule-soft); }
.status-label { font-size: 13px; color: var(--e-ink-muted); min-width: 120px; }
.status-value { font-size: 14px; font-weight: 600; color: var(--e-ink-text); }
.status-value.no-data { color: var(--e-ink-muted); font-weight: 400; }
.hoh-row .status-value { color: var(--e-ink-muted); }
.nom-row .status-value { color: var(--e-ink-muted); }
.replacement-hint .link { color: var(--e-ink-text); text-decoration: underline; }
.action-section { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 20px; margin-bottom: 20px; }
.action-section h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.action-buttons { display: flex; gap: 12px; flex-wrap: wrap; }
.bb-btn { background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s; }
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-warning { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-warning:hover { background: var(--e-ink-panel); }
.bb-modal-overlay { position: fixed; inset: 0; background: var(--e-ink-scrim); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.bb-modal { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; width: 400px; max-width: 90vw; }
.skip-modal { width: 520px; max-width: 92vw; }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 6px; }
.bb-select { background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text); padding: 8px 12px; border-radius: 0; font-size: 14px; outline: none; cursor: pointer; width: 100%; }
.form-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }

/* 提名对比面板 */
.nomination-compare { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
.compare-col { flex: 1; }
.compare-title { font-size: 13px; font-weight: 600; color: var(--e-ink-muted); margin-bottom: 10px; }
.compare-title.final-title { color: var(--e-ink-muted); }
.compare-names { display: flex; flex-direction: column; gap: 6px; }
.compare-tag {
  display: inline-block; padding: 6px 12px; border-radius: 0; font-size: 14px; font-weight: 600;
}
.compare-tag.initial {
  background: var(--e-ink-paper-tint); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule);
}
.compare-tag.final {
  background: var(--e-ink-paper-tint); color: var(--e-ink-muted); border: 1px solid var(--e-ink-rule);
}
.no-nominees { font-size: 13px; color: var(--e-ink-muted); font-style: italic; }
.compare-arrow {
  display: flex; align-items: center; padding-top: 28px;
  font-size: 20px; color: var(--e-ink-muted); font-weight: 700;
}
.skip-hint { font-size: 13px; color: var(--e-ink-text); margin: 0; padding: 12px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; }

/* 不使用否决权结果展示 */
.skip-result { text-align: center; padding: 12px 0; }
.skip-result-icon { font-size: 40px; margin-bottom: 12px; }
.skip-result-text { font-size: 16px; color: var(--e-ink-text); margin-bottom: 8px; }
.skip-result-text strong { color: var(--e-ink-text); }
.skip-result-detail { font-size: 13px; color: var(--e-ink-muted); }
.skip-result-detail .highlight { color: var(--e-ink-text); }
.skip-result-hint { font-size: 13px; color: var(--e-ink-text); margin: 16px 0 0; padding: 12px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; }
.ceremony-panel { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 18px; margin-bottom: 16px; }
.cer-title { font-size: 15px; font-weight: 700; color: var(--e-ink-text); margin-bottom: 10px; }
.cer-msgs { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
.cer-msg { background: var(--e-ink-paper); border-radius: 0; padding: 8px 12px; font-size: 14px; color: var(--e-ink-text); border-left: 3px solid var(--e-ink-rule); }
.cer-sender { color: var(--e-ink-text); font-weight: 600; margin-right: 6px; }
.cer-empty { color: var(--e-ink-muted); font-size: 13px; }
.cer-actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.cer-input { flex: 1; min-width: 200px; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text); padding: 8px 12px; border-radius: 0; outline: none; }
.cer-done { color: var(--e-ink-text); font-size: 13px; }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger:hover { background: var(--e-ink-panel); }
</style>
