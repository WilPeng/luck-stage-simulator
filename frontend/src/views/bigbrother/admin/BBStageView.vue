<template>
  <div class="bb-stage wb-page">
    <header class="page-header wb-header">
      <div class="wb-heading">
        <h1>赛季设置</h1>
      </div>
      <div class="wb-page-tools">
        <div class="header-actions">
          <button class="bb-btn" @click="fetchData">刷新</button>
          <button class="bb-btn bb-btn-danger" @click="handleResetSeason">全部重新开始</button>
        </div>
      </div>
    </header>

    <div class="wb-lanes wb-stage-controls">
      <div class="current-status">
        <div class="status-item">
          <span class="label">当前轮次</span>
          <span class="value">{{ seasonStore.currentRoundNumber }}</span>
        </div>
        <div class="status-item">
          <span class="label">当前阶段</span>
          <span class="value stage">{{ seasonStore.stageName }}</span>
        </div>
        <div class="status-item">
          <span class="label">总轮次</span>
          <span class="value">{{ computedTotalRounds }}</span>
        </div>
        <div class="status-actions">
          <button class="bb-btn bb-btn-primary" @click="handleNextStage">推进到下一阶段</button>
        </div>
      </div>

      <!-- 手动设置进度 -->
      <div class="stage-control wb-panel">
        <h3>手动设置进度</h3>
        <div class="control-form">
          <div class="form-group">
            <label>轮次</label>
            <input v-model.number="setRound" type="number" class="bb-input" min="1" :max="computedTotalRounds" />
          </div>
          <div class="form-group">
            <label>阶段</label>
            <select v-model="setStage" class="bb-select">
              <option v-for="s in manualStageOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </div>
          <button class="bb-btn bb-btn-primary" @click="handleSetStage">设置</button>
        </div>
      </div>
    </div>

    <!-- 赛季配置 4 列表格 -->
    <nav class="season-planner-tabs" aria-label="赛季规划">
      <button type="button" :aria-pressed="plannerView === 'config'" @click="plannerView = 'config'">轮次配置</button>
      <button type="button" :aria-pressed="plannerView === 'matrix'" @click="plannerView = 'matrix'">赛程矩阵</button>
    </nav>
    <div v-show="plannerView === 'config'" class="config-card wb-panel">
      <div class="config-header">
        <h3>赛季配置</h3>

      </div>
      <p class="config-hint">
        赛季开始前可编辑全部内容；赛季开始后，已完成的轮次将被锁定，仅可编辑未来轮次的 twist。
      </p>

      <!-- Jury Size & Final Size 设置 -->
      <div class="jury-size-row" :class="{ locked: isSeasonActive }">
        <span class="jury-size-label">Jury 人数：</span>
        <input
          v-model.number="jurySize"
          type="number"
          class="bb-input-sm jury-size-input"
          :disabled="isSeasonActive"
          min="0"
          max="20"
          placeholder="7"
        />
        <span class="jury-size-divider">|</span>
        <span class="jury-size-label">Final 人数：</span>
        <input
          v-model.number="finalSize"
          type="number"
          class="bb-input-sm jury-size-input"
          :disabled="isSeasonActive"
          min="1"
          max="10"
          placeholder="2"
        />
        <span class="jury-size-hint">（赛季开始前设置，最后 {{ finalSize }} 人进入决赛不淘汰，再往前 {{ jurySize }} 个淘汰者为陪审团）</span>
      </div>
      <p class="auto-gen-hint">
        <BBIcon name="bolt" /> 淘汰者名次和陪审团状态会根据在线房客数（{{ totalHouseguests }}人<template v-if="walkedCount">，已扣除 {{ walkedCount }} 名退赛</template>）、Jury人数（{{ jurySize }}人）和Final人数（{{ finalSize }}人）自动计算
      </p>

      <!-- 终局轮次预告 -->
      <div v-if="final3Round > 0" class="final3-hint" :class="{ warning: isCurrentRoundFinal3 }">
        <BBIcon name="flag" /> 按当前配置，普通淘汰将在<strong>第 {{ final3Round - 1 }} 周</strong>结束，存活来到 3 人；随后进入<strong>第 {{ final3Round }} 周 F3 终局</strong>（三轮小游戏 → FHOH 带走 1 人进 FTC），第 {{ championRound }} 周由陪审团进行冠军投票。
        <span v-if="isCurrentRoundFinal3">（当前即终局！）</span>
      </div>
      <div v-else class="final3-hint faint">
        <BBIcon name="flag" /> 配置淘汰轮后，将自动进入终局轮（F3：三轮小游戏决出 FHOH → 冠军投票）。
      </div>

      <div class="config-table-wrapper">
        <table class="config-table">
          <thead>
            <tr>
              <th class="col-round">轮次</th>
              <th class="col-twist">Twist（反转/变数）</th>
              <th class="col-rank">淘汰者名次</th>
              <th class="col-jury">陪审团</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(cfg, idx) in roundConfigs" :key="cfg.round"
              :class="{ locked: isRoundLocked(cfg.round) }">
              <td class="col-round">
                <span class="round-label">第{{ cfg.round }}周</span>
                <span v-if="isRoundLocked(cfg.round)" class="lock-icon"><BBIcon name="lock" /></span>
              </td>
              <td class="col-twist">
                <div class="twist-tags-row">
                  <span v-for="tid in cfg.twists" :key="tid" class="twist-tag" :title="getTwistName(tid)">
                    <span class="tag-icon"><BBIcon :name="getTwistIcon(tid)" /></span>
                    <span class="tag-name">{{ getTwistName(tid) }}</span>
                    <button v-if="!isRoundLocked(cfg.round)" class="tag-remove" @click="removeTwist(idx, tid)">×</button>
                  </span>
                  <button v-if="!isRoundLocked(cfg.round)" class="add-twist-btn" @click="openTwistPicker(idx)">
                    + 添加 Twist
                  </button>
                </div>
              </td>
              <td class="col-rank">
                <span class="rank-value" :class="{ auto: true, noevict: getEvictCount(cfg.round) === 0 }">{{ getEliminationRankRange(cfg.round) }}</span>
              </td>
              <td class="col-jury">
                <span class="jury-label">
                  {{ isJuryRound(cfg.round) ? '是' : '否' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 终局固定轮次 -->
      <div class="endgame-rows">
        <div class="endgame-row">
          <span class="endgame-label"><BBIcon name="flag" /> F3 终局（第 {{ final3Round }} 周）</span>
          <span class="endgame-desc">存活 3 人：三轮小游戏决出 FHOH → 带走 1 人进 FTC</span>
        </div>
        <div class="endgame-row">
          <span class="endgame-label"><BBIcon name="trophy" /> 冠军投票（第 {{ championRound }} 周）</span>
          <span class="endgame-desc">陪审团二选一投票产生冠军，赛季结束</span>
        </div>
      </div>
      <p class="auto-lock-hint"><BBIcon name="lock" /> 赛季总周数（普通淘汰轮 + F3 终局 + 冠军投票）由房客人数与淘汰计划自动演算，无需手动增删轮次。</p>
      <footer class="season-planner-save">
        <span>轮次与终局规则</span>
        <button class="bb-btn bb-btn-primary" @click="handleSaveConfig" :disabled="saving">
          {{ saving ? '保存中...' : '保存赛季配置' }}
        </button>
      </footer>
    </div>

    <!-- Twist 选择弹窗 -->
    <Teleport to="body">
      <div v-if="twistPickerOpen" class="bb-modal-overlay" @click.self="closeTwistPicker">
        <div class="bb-modal twist-picker-modal">
          <div class="bb-modal-header">
            <h3>为第{{ pickerRoundLabel }}周选择 Twist</h3>
            <button class="close-btn" @click="closeTwistPicker">✕</button>
          </div>
          <div class="bb-modal-body">
            <div class="twist-options">
              <label v-for="twist in allTwistDefs" :key="twist.id" class="twist-option">
                <input
                  type="checkbox"
                  :checked="pickerSelected.has(twist.id)"
                  @change="togglePickerTwist(twist.id)"
                />
                <span class="twist-option-icon"><BBIcon :name="twist.icon" /></span>
                <span class="twist-option-name">{{ twist.name }}</span>
                <span class="twist-option-desc">{{ twist.description }}</span>
              </label>
            </div>
            <div class="form-actions">
              <button class="bb-btn" @click="closeTwistPicker">取消</button>
              <button class="bb-btn bb-btn-primary" @click="confirmTwistPicker">确认</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 赛程矩阵预览 -->
    <div v-show="plannerView === 'matrix'" class="matrix-section wb-panel">
      <h3>赛程矩阵</h3>
      <p class="season-matrix-hint">点击阶段格进入对应轮次的操作页。</p>
      <div class="matrix-table-wrapper">
        <table class="matrix-table">
          <thead>
            <tr>
              <th>轮次</th>
              <th v-for="s in stageOptions" :key="s.value" class="stage-header">{{ s.label }}</th>
              <th class="twist-info-col">Twist</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in matrixRounds" :key="r">
              <td class="round-cell">第{{ r }}周</td>
              <td v-for="s in stageOptions" :key="s.value"
                class="stage-cell"
                :class="getCellClass(r, s.value)"
                @click="navigateToStage(r, s.value)">
                <span class="cell-status">{{ getCellText(r, s.value) }}</span>
              </td>
              <td class="twist-info-cell">
                <span v-if="getRoundTwists(r).length > 0" class="twist-tags-preview">
                  <span v-for="tid in getRoundTwists(r)" :key="tid" class="twist-tag-mini" :title="getTwistName(tid)">
                    <BBIcon :name="getTwistIcon(tid)" />
                  </span>
                </span>
                <span v-else class="no-twist">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, reactive, watch } from 'vue'
import { useBbRefresh } from '../../../composables/useBbRefresh'
import { useRouter } from 'vue-router'
import { useBbSeasonStore } from '../../../stores/bbSeasonStore'
import {
  BB_STAGE_ORDER, BB_STAGE_NAME, type BBStageType, type BBTwistId,
  type BBRoundConfig, type BBTwistDef, getAllTwistDefs
} from '../../../types/bigbrother'
import {
  bbGetSeasonConfig, bbSaveSeasonConfig, bbGetHouseguestStats
} from '../../../services/bbApi'

const router = useRouter()
const seasonStore = useBbSeasonStore()

const plannerView = ref<'config' | 'matrix'>('config')
const setRound = ref(1)
const setStage = ref<BBStageType | 'final3' | 'champion_vote'>('hoh_competition')
const saving = ref(false)
const jurySize = ref(7)
const finalSize = ref(2) // 最终不淘汰进入决赛的人数
const totalHouseguests = ref(0) // 参与赛程规划的房客数（总人数 - 退赛人数）
const walkedCount = ref(0)

// 轮次配置
const roundConfigs = ref<BBRoundConfig[]>([])
const allTwistDefs = ref<BBTwistDef[]>([])

// Twist 选择弹窗
const twistPickerOpen = ref(false)
const pickerRoundIdx = ref(-1)
const pickerSelected = reactive<Set<string>>(new Set())

const stageOptions = computed(() => {
  return BB_STAGE_ORDER.map(value => ({ value, label: BB_STAGE_NAME[value] }))
})

// 手动设置进度下拉：普通阶段 + 终局两阶段
const manualStageOptions = computed(() => {
  const normal = BB_STAGE_ORDER.map(value => ({ value, label: BB_STAGE_NAME[value] }))
  normal.push({ value: 'final3', label: `F3 终局（第 ${final3Round.value} 周）` })
  normal.push({ value: 'champion_vote', label: `冠军投票（第 ${championRound.value} 周）` })
  return normal
})

const matrixRounds = computed(() => {
  return Array.from({ length: roundConfigs.value.length }, (_, i) => i + 1)
})

// 判断赛季是否已开始
const isSeasonActive = computed(() => {
  if (seasonStore.currentRoundNumber > 1) return true
  if (seasonStore.currentStage !== 'hoh_competition') return true
  return false
})

function isRoundLocked(round: number): boolean {
  if (!isSeasonActive.value) return false
  return round <= seasonStore.currentRoundNumber
}

// 获取指定轮次的淘汰人数（考虑 twist 影响）
function getEvictCount(round: number): number {
  const cfg = roundConfigs.value.find(c => c.round === round)
  if (cfg?.twists?.some(id => id === 'triple_offering' || id === 'save_vote' || id === 'split_house')) return 2
  if (cfg?.twists?.some(id => id === 'battle_back' || id === 'costly_return')) return 0
  return 1
}

// 终局轮（F3）预告：存活人数首次 <=3 的轮次
const final3Round = computed(() => {
  if (totalHouseguests.value <= 0) return 0
  let alive = totalHouseguests.value
  for (const r of matrixRounds.value) {
    const ec = getEvictCount(r)
    alive -= ec
    if (alive <= 3) return r + 1 // 该轮淘汰后存活 ≤3 → 下一轮进入终局 F3
  }
  return matrixRounds.value.length + 1
})

// 冠军投票轮 = F3 终局轮 + 1
const championRound = computed(() => {
  return final3Round.value > 0 ? final3Round.value + 1 : 0
})

// 赛季总周数 = 普通淘汰轮 + F3 终局 + 冠军投票
const computedTotalRounds = computed(() => {
  if (championRound.value > 0) return championRound.value
  return roundConfigs.value.length + 2
})

// 自动计算“应存在的普通轮行数”：普通淘汰一路到存活 3 人
function computeNeededNormalRounds(): number {
  if (totalHouseguests.value <= 0) return 0
  let alive = totalHouseguests.value
  let needed = 0
  while (alive > 3) {
    needed++
    let ec = getEvictCount(needed)
    if (ec > alive - 3) ec = Math.max(alive - 3, 1)
    alive -= ec
  }
  return needed
}

// 根据当前配置自动收敛普通轮行数（无需手动增删轮次）
// 赛季开始后也能自动裁剪：final3Round-1 之后的“多余普通轮”永远不会发生（该轮已是 F3 终局）
function resizeRoundsToNeeded() {
  if (totalHouseguests.value <= 0) return
  const maxNormal = final3Round.value > 0 ? final3Round.value - 1 : computeNeededNormalRounds()
  const cur = roundConfigs.value
  if (isSeasonActive.value) {
    // 赛季中：只裁掉永不发生的多余普通轮行；普通轮结构已定，不再增补
    if (cur.length > maxNormal) {
      roundConfigs.value = cur.slice(0, maxNormal)
    }
    return
  }
  const needed = computeNeededNormalRounds()
  if (needed > cur.length) {
    for (let r = cur.length + 1; r <= needed; r++) {
      cur.push({ round: r, twists: [], eliminationRank: null, isJury: false })
    }
  } else if (needed < cur.length) {
    roundConfigs.value = cur.slice(0, needed)
  }
}

// 当前是否已到终局轮（当前轮 >= final3Round）
const isCurrentRoundFinal3 = computed(() => {
  return final3Round.value > 0 && seasonStore.currentRoundNumber >= final3Round.value
})

// 自动计算淘汰者名次范围（考虑 twist 对淘汰人数的影响）
// 第1轮淘汰最高名次（总人数），逐轮递减，三重献祭轮次产生2个名次
function getEliminationRankRange(round: number): string {
  if (totalHouseguests.value <= 0) return '-'
  const evictCount = getEvictCount(round)
  if (evictCount === 0) return '无淘汰'

  // 累计前 (round-1) 轮的总淘汰人数，得到本轮起始名次
  let cumulativeEvicted = 0
  for (let r = 1; r < round; r++) {
    cumulativeEvicted += getEvictCount(r)
  }

  const startRank = totalHouseguests.value - cumulativeEvicted
  const endRank = startRank - evictCount + 1

  if (evictCount === 1) {
    return startRank > 0 ? `第${startRank}名` : '-'
  }
  return startRank > 0 ? `第${startRank}-${endRank}名` : '-'
}

// 自动判断该普通轮被淘汰者是否为陪审团：
// 赛制说明（final 人进 FTC / F3 特殊轮淘汰 1 人）：
//  - 名次 1..finalSize 是最终决赛选手，不参与淘汰投票；
//  - 名次 finalSize+1（即第 3 名）在 F3 特殊轮被淘汰，是"最后一位"陪审；
//  - 因此普通淘汰轮只产生剩余 (jurySize-1) 位陪审：
//    名次 ∈ (finalSize, finalSize+jurySize]（例 final=2、jury=7 → 名次 4..9）被淘汰者为陪审，
//    其余更早淘汰者（名次更大）为普通 evicted。
function isJuryRound(round: number): boolean {
  if (jurySize.value <= 0) return false
  const evictCount = getEvictCount(round)
  if (evictCount === 0) return false

  // 该轮淘汰者名次范围：[endRank(最小名次=最靠近冠军) .. startRank(最大名次)]
  let cumulativeBefore = 0
  for (let r = 1; r < round; r++) cumulativeBefore += getEvictCount(r)
  const startRank = totalHouseguests.value - cumulativeBefore        // 该轮首个淘汰的名次（最大）
  const endRank = startRank - evictCount + 1                          // 该轮最后淘汰的名次（最小）

  // jury 名次窗口（普通轮部分）：finalSize+1 < rank <= finalSize+jurySize
  const lo = finalSize.value + 1
  const hi = finalSize.value + jurySize.value
  // 只要该轮淘汰名次范围与窗口有交集，即本轮产生陪审
  return endRank <= hi && startRank > lo
}

async function fetchData() {
  await seasonStore.fetchProgress()
  setRound.value = seasonStore.currentRoundNumber
  setStage.value = seasonStore.currentStage
  await loadConfig()
  await loadRoster()
}

async function loadConfig() {
  try {
    const config = await bbGetSeasonConfig()
    roundConfigs.value = config.roundConfigs || []
    allTwistDefs.value = config.allTwists || getAllTwistDefs()
    jurySize.value = config.jurySize ?? 7
    finalSize.value = config.finalSize ?? 2
  } catch {
    allTwistDefs.value = getAllTwistDefs()
    const total = Math.max((seasonStore.totalRounds || 10) - 2, 1) // 扣除 F3 与冠军两终局周
    roundConfigs.value = Array.from({ length: total }, (_, i) => ({
      round: i + 1,
      twists: [] as BBTwistId[],
      eliminationRank: null,
      isJury: false
    }))
  }
  resizeRoundsToNeeded()
}

async function loadRoster() {
  // 获取参与赛程规划的房客数（退赛相当于提前少一名选手）
  try {
    const stats = await bbGetHouseguestStats()
    walkedCount.value = stats.walked || 0
    totalHouseguests.value = Math.max(0, stats.total - walkedCount.value)
  } catch {}
  resizeRoundsToNeeded()
}

// Twist 相关
function getTwistIcon(twistId: string): string {
  return allTwistDefs.value.find(t => t.id === twistId)?.icon || '❓'
}

function getTwistName(twistId: string): string {
  return allTwistDefs.value.find(t => t.id === twistId)?.name || twistId
}

function removeTwist(rowIdx: number, twistId: string) {
  const cfg = roundConfigs.value[rowIdx]
  cfg.twists = cfg.twists.filter(t => t !== twistId)
  resizeRoundsToNeeded()
}

function getRoundTwists(round: number): BBTwistId[] {
  const cfg = roundConfigs.value.find(c => c.round === round)
  return cfg?.twists || []
}

// Twist 选择弹窗
function openTwistPicker(idx: number) {
  pickerRoundIdx.value = idx
  pickerSelected.clear()
  const cfg = roundConfigs.value[idx]
  cfg.twists.forEach(t => pickerSelected.add(t))
  twistPickerOpen.value = true
}

function closeTwistPicker() {
  twistPickerOpen.value = false
}

const pickerRoundLabel = computed(() => {
  if (pickerRoundIdx.value >= 0 && pickerRoundIdx.value < roundConfigs.value.length) {
    return roundConfigs.value[pickerRoundIdx.value].round
  }
  return '?'
})

function togglePickerTwist(twistId: string) {
  if (pickerSelected.has(twistId)) {
    pickerSelected.delete(twistId)
  } else {
    pickerSelected.add(twistId)
  }
}

function confirmTwistPicker() {
  if (pickerRoundIdx.value >= 0) {
    roundConfigs.value[pickerRoundIdx.value].twists = Array.from(pickerSelected) as BBTwistId[]
  }
  closeTwistPicker()
  resizeRoundsToNeeded()
}

// 轮次自动收敛（赛季开始前手动重算，通常由 twist 变更触发）
function rebuildRounds() {
  if (totalHouseguests.value > 0 && !isSeasonActive.value) {
    // 用当前 twist 计划推演到达 3 人所需普通轮数
    let alive = totalHouseguests.value
    let needed = 0
    const list: BBRoundConfig[] = []
    while (alive > 3) {
      needed++
      let ec = getEvictCount(needed)
      if (ec > alive - 3) ec = Math.max(alive - 3, 1)
      alive -= ec
      const existing = roundConfigs.value.find(c => c.round === needed)
      list.push({
        round: needed,
        twists: existing?.twists || [],
        eliminationRank: existing?.eliminationRank ?? null,
        isJury: existing?.isJury ?? false
      })
    }
    roundConfigs.value = list
  }
}

async function addRound() {
  rebuildRounds()
}

async function insertRoundAfter(_round: number) {
  alert('普通轮次已自动演算，无需手动插入')
}

async function deleteRound(_round: number) {
  alert('普通轮次已自动演算，无需手动删除')
}

// 保存
async function handleSaveConfig() {
  saving.value = true
  try {
    resizeRoundsToNeeded()
    const configsToSave = roundConfigs.value.map(cfg => {
      // 累计前 (cfg.round-1) 轮的总淘汰人数
      let cumulativeEvicted = 0
      for (let r = 1; r < cfg.round; r++) {
        cumulativeEvicted += getEvictCount(r)
      }
      const startRank = totalHouseguests.value > 0 ? totalHouseguests.value - cumulativeEvicted : null
      return {
        ...cfg,
        eliminationRank: startRank,
        isJury: isJuryRound(cfg.round)
      }
    })
    await bbSaveSeasonConfig({ roundConfigs: configsToSave, jurySize: jurySize.value, finalSize: finalSize.value })
    await seasonStore.fetchSeason()
    alert('赛季配置已保存')
  } catch (e: any) {
    alert(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

// 赛程矩阵
function getCellClass(round: number, stage: string) {
  return seasonStore.getStageStatus(round, stage as BBStageType)
}

function getCellText(round: number, stage: string) {
  const status = seasonStore.getStageStatus(round, stage as BBStageType)
  const map: Record<string, string> = { completed: '已完成', current: '当前', future: '未开始' }
  return map[status] || ''
}

function navigateToStage(round: number, stage: string) {
  if (seasonStore.getStageStatus(round, stage as BBStageType) === 'future') return
  const stageRoutes: Record<string, string> = {
    hoh_competition: 'hoh',
    nomination: 'nomination',
    veto_competition: 'veto-competition',
    veto_ceremony: 'veto-ceremony',
    replacement_nom: 'replacement-nom',
    eviction_vote: 'eviction-vote',
    eviction: 'eviction'
  }
  router.push(`/games/bigbrother/admin/round/${round}/${stageRoutes[stage] || 'hoh'}`)
}

async function handleSetStage() {
  try {
    await seasonStore.setStage(setRound.value, setStage.value as BBStageType)
  } catch (e: any) { alert(e.message) }
}

async function handleNextStage() {
  try {
    await seasonStore.nextStage()
  } catch (e: any) { alert(e.message) }
}

async function handleResetSeason() {
  if (!confirm('确定要全部重新开始吗？\n此操作将清除所有比赛数据，重置为第1周。')) return
  try {
    await seasonStore.resetSeason()
    await fetchData()
    alert('赛季已重置')
  } catch (e: any) { alert(e.message) }
}

watch(() => seasonStore.currentRoundNumber, (round, previousRound) => {
  if (setRound.value === previousRound) setRound.value = round
})
watch(() => seasonStore.currentStage, (stage, previousStage) => {
  if (setStage.value === previousStage) setStage.value = stage
})
useBbRefresh(loadConfig, '/season/config', '/season/twists', '/season/round', '/season/reset')
useBbRefresh(loadRoster, '/houseguests', '/season/reset')
onMounted(fetchData)
</script>

<style scoped>
.bb-stage { max-width: 1400px; margin: 0 auto; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h1 { font-size: 24px; font-weight: 600; color: var(--e-ink-text); margin: 0; }
.bb-btn {
  background: transparent; border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  padding: 8px 20px; border-radius: 0; cursor: pointer; font-size: 14px; transition: all 0.2s;
}
.bb-btn:hover { background: var(--e-ink-panel); }
.bb-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.bb-btn-primary { background: var(--e-ink-text); border-color: var(--e-ink-text); color: var(--e-ink-paper); }
.bb-btn-sm { padding: 6px 16px; font-size: 13px; }
.bb-btn-danger { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.bb-btn-danger:hover { background: var(--e-ink-panel); }
.bb-input {
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text);
  padding: 8px 12px; border-radius: 0; font-size: 14px; outline: none;
}
.bb-input-sm {
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text);
  padding: 6px 10px; border-radius: 0; font-size: 13px; outline: none; width: 80px; text-align: center;
}
.bb-input-sm:disabled { opacity: 0.4; border-color: var(--e-ink-rule); }
.bb-select {
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); color: var(--e-ink-text);
  padding: 8px 12px; border-radius: 0; font-size: 14px; outline: none; cursor: pointer; width: 100%;
}

.current-status {
  display: flex; align-items: center; gap: 24px;
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  padding: 16px 20px; margin-bottom: 20px;
}
.status-item { display: flex; flex-direction: column; gap: 4px; }
.status-item .label { font-size: 11px; color: var(--e-ink-muted); text-transform: uppercase; }
.status-item .value { font-size: 20px; font-weight: 700; color: var(--e-ink-text); }
.status-item .value.stage { font-size: 16px; color: var(--e-ink-text); }
.status-actions { margin-left: auto; }

/* 配置表格 */
.config-card {
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  padding: 20px; margin-bottom: 20px;
}
.config-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.config-header h3 { margin: 0; font-size: 16px; color: var(--e-ink-text); }
.config-hint { font-size: 12px; color: var(--e-ink-muted); margin: 0 0 16px; }
.jury-size-row {
  display: flex; align-items: center; gap: 8px; margin-bottom: 16px;
  padding: 10px 14px; background: var(--e-ink-paper); border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
}
.jury-size-row.locked { opacity: 0.55; background: var(--e-ink-paper); }
.jury-size-label { font-size: 14px; color: var(--e-ink-text); font-weight: 500; }
.jury-size-input { width: 60px; }
.jury-size-divider { color: var(--e-ink-muted); font-size: 14px; }
.jury-size-hint { font-size: 12px; color: var(--e-ink-muted); }
.auto-gen-hint { font-size: 12px; color: var(--e-ink-muted); margin: 0 0 16px; padding: 8px 12px; background: var(--e-ink-paper-tint); border-radius: 0; border: 1px solid var(--e-ink-rule-soft); }
.final3-hint { font-size: 13px; color: var(--e-ink-muted); margin: 0 0 14px; padding: 10px 14px; background: var(--e-ink-paper-tint); border-radius: 0; border: 1px solid var(--e-ink-rule); line-height: 1.6; }
.final3-hint strong { color: var(--e-ink-text); }
.final3-hint.warning { color: var(--e-ink-text); border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.final3-hint.faint { color: var(--e-ink-muted); border-color: var(--e-ink-rule-soft); background: var(--e-ink-paper-tint); }
.config-table-wrapper { overflow-x: auto; }
.config-table { width: 100%; border-collapse: collapse; }
.config-table th, .config-table td {
  padding: 12px 14px; text-align: center; border-bottom: 1px solid var(--e-ink-rule-soft); font-size: 13px;
}
.config-table th { color: var(--e-ink-muted); font-weight: 500; font-size: 12px; background: var(--e-ink-panel); }
.col-round { width: 100px; color: var(--e-ink-muted); font-weight: 500; }
.col-twist { min-width: 350px; }
.col-rank { width: 100px; }
.col-jury { width: 100px; }
.col-actions { width: 140px; }

.config-table tr.locked { opacity: 0.55; }
.config-table tr.locked td { background: var(--e-ink-panel); }
.config-table tr.locked .twist-tag { opacity: 0.7; }

.round-label { font-size: 14px; color: var(--e-ink-text); }
.lock-icon { margin-left: 6px; font-size: 12px; }

/* Twist 标签 */
.twist-tags-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.twist-tag {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule);
  border-radius: 0; font-size: 12px; color: var(--e-ink-text);
}
.tag-icon { font-size: 14px; }
.tag-name { font-size: 12px; }
.tag-remove {
  background: none; border: none; color: var(--e-ink-muted); cursor: pointer;
  font-size: 14px; padding: 0 2px; line-height: 1; margin-left: 2px;
}
.tag-remove:hover { color: var(--e-ink-muted); }
.add-twist-btn {
  background: transparent; border: 1px dashed var(--e-ink-rule); color: var(--e-ink-text);
  padding: 4px 12px; border-radius: 0; cursor: pointer; font-size: 12px;
  transition: all 0.2s;
}
.add-twist-btn:hover { background: var(--e-ink-paper-tint); border-style: solid; }

/* 名次展示 */
.rank-value { font-size: 13px; color: var(--e-ink-text); font-weight: 500; }
.rank-value.auto { color: var(--e-ink-text); }
.rank-value.noevict { color: var(--e-ink-muted); }

/* 陪审团展示 */
.jury-label { font-size: 13px; color: var(--bb-text-secondary); }

/* 操作按钮 */
.action-btn {
  padding: 4px 10px; border-radius: 0; cursor: pointer; font-size: 11px;
  border: 1px solid var(--e-ink-rule); background: transparent; color: var(--e-ink-muted); margin: 0 2px;
  transition: all 0.2s;
}
.action-btn.insert { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.action-btn.insert:hover { background: var(--e-ink-panel); }
.action-btn.delete { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.action-btn.delete:hover { background: var(--e-ink-panel); }

.add-round-row { margin-top: 16px; display: flex; justify-content: center; }

/* 终局固定轮次展示 */
.endgame-rows {
  margin-top: 14px; display: flex; flex-direction: column; gap: 8px;
  padding: 12px 14px; background: var(--e-ink-paper); border-radius: 0;
  border: 1px solid var(--e-ink-rule);
}
.endgame-row { display: flex; align-items: center; gap: 12px; font-size: 13px; }
.endgame-label { font-size: 13px; color: var(--bb-text-secondary); }
.endgame-desc { color: var(--e-ink-muted); font-size: 12px; }
.auto-lock-hint { font-size: 12px; color: var(--e-ink-muted); margin: 12px 0 0; }

/* Twist 选择弹窗 */
.twist-picker-modal { width: 520px; max-width: 92vw; }
.twist-options { display: flex; flex-direction: column; gap: 8px; max-height: 400px; overflow-y: auto; }
.twist-option {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  cursor: pointer; transition: all 0.2s;
}
.twist-option:hover { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.twist-option input[type="checkbox"] { accent-color: var(--e-ink-text); width: 16px; height: 16px; }
.twist-option-icon { font-size: 20px; }
.twist-option-name { font-size: 14px; font-weight: 500; color: var(--e-ink-text); min-width: 100px; }
.twist-option-desc { font-size: 12px; color: var(--e-ink-muted); flex: 1; }

/* 手动设置进度 */
.stage-control {
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule-soft); border-radius: 0;
  padding: 20px; margin-bottom: 20px;
}
.stage-control h3 { margin: 0 0 12px; font-size: 16px; color: var(--e-ink-text); }
.control-form { display: flex; gap: 12px; align-items: flex-end; }
.control-form .form-group { flex: 1; }
.control-form .form-group label { display: block; font-size: 12px; color: var(--e-ink-muted); margin-bottom: 4px; }

/* 赛程矩阵 */
.matrix-section h3 { font-size: 16px; color: var(--e-ink-text); margin: 0 0 12px; }
.matrix-table-wrapper { overflow-x: auto; }
.matrix-table { width: 100%; border-collapse: collapse; }
.matrix-table th, .matrix-table td {
  padding: 10px 12px; text-align: center; border: 1px solid var(--e-ink-rule-soft); font-size: 13px;
}
.matrix-table th { color: var(--e-ink-muted); font-weight: 500; font-size: 12px; background: var(--e-ink-panel); }
.matrix-table .stage-header { min-width: 80px; }
.round-cell { color: var(--e-ink-muted); font-weight: 500; background: var(--e-ink-paper); }
.stage-cell { cursor: pointer; transition: all 0.2s; }
.stage-cell:hover { background: var(--e-ink-paper-tint); }
.stage-cell.completed { color: var(--e-ink-text); }
.stage-cell.current { color: var(--e-ink-text); background: var(--e-ink-panel); }
.stage-cell.future { color: var(--e-ink-muted); cursor: not-allowed; }
.cell-status { vertical-align: middle; }
.twist-info-col { min-width: 100px; }
.twist-info-cell { text-align: left; padding: 10px 8px; }
.twist-tags-preview { display: flex; gap: 3px; flex-wrap: wrap; }
.twist-tag-mini {
  display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 22px; background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule);
  border-radius: 0; font-size: 12px;
}
.no-twist { color: var(--e-ink-muted); font-size: 12px; }

/* 弹窗 */
.bb-modal-overlay { position: fixed; inset: 0; background: var(--e-ink-scrim); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.bb-modal { background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); border-radius: 0; max-width: 90vw; }
.bb-modal-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid var(--e-ink-rule-soft); }
.bb-modal-header h3 { margin: 0; color: var(--e-ink-text); font-size: 16px; }
.close-btn { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 18px; }
.bb-modal-body { padding: 20px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; font-size: 13px; color: var(--e-ink-muted); margin-bottom: 6px; }
.form-actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }
</style>
