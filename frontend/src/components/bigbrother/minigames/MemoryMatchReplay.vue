<template>
  <div class="mm-replay">
    <div class="mmr-overview">
      <div class="mmr-rules">
        <span class="mmr-rules-title">比赛规则</span>
        4×4 共 {{ totalPairs }} 对卡片，翻开两张相同图案即可配对；完成全部 {{ totalPairs }} 对后，用时最短者获胜。
      </div>

      <table class="mmr-table">
        <thead>
          <tr>
            <th>名次</th>
            <th>选手</th>
            <th>配对</th>
            <th>翻牌次数</th>
            <th>用时</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(p, i) in sortedPlayers" :key="p.playerId">
            <td>{{ i + 1 }}</td>
            <td class="mmr-name">
              <BBAvatar :name="p.playerName" size="sm" />
              <span>{{ p.playerName }}</span>
            </td>
            <td class="mmr-pairs">{{ p.matchedPairs }}/{{ p.totalPairs }}</td>
            <td>{{ p.moves }}</td>
            <td>{{ p.done ? fmtDur(p.durationMs) : '-' }}</td>
            <td :class="p.done ? 'mmr-ok' : 'mmr-bad'">{{ p.done ? '已完成' : '未完成' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="mmr-selector" aria-label="选择选手">
      <button v-for="p in sortedPlayers" :key="p.playerId" type="button" :class="{ active: activePlayer?.playerId === p.playerId }" @click="selectPlayer(p.playerId)">{{ p.playerName }}</button>
    </div>
    <div v-if="activePlayer" :key="activePlayer.playerId" class="mmr-player">
      <template v-for="p in [activePlayer]" :key="p.playerId">
      <div class="mmr-p-head">
        <BBAvatar :name="p.playerName" size="sm" />
        <span class="mmr-p-name">{{ p.playerName }}</span>
        <span class="mmr-p-stats">配对 {{ p.matchedPairs }}/{{ p.totalPairs }} · {{ p.moves }} 次翻牌</span>
        <span v-if="p.done" class="mmr-p-time">用时 {{ fmtDur(p.durationMs) }}</span>
      </div>

      <div class="mmr-body">
        <!-- 固定牌面：让复盘者知道这道题的布局 -->
        <div class="mmr-board-wrap">
          <div class="mmr-board-title">{{ revealAll ? '赛后全牌面' : '本次翻牌时的盘面' }}</div>
          <label class="mmr-reveal"><input v-model="revealAll" type="checkbox" /> 显示全部牌面</label>
          <div class="mmr-board">
            <div
              v-for="(card, idx) in (p.board || [])"
              :key="idx"
              class="mmr-card"
              :class="{ matched: matchedAtStep.includes(idx), current: currentFlip && (currentFlip.a === idx || currentFlip.b === idx) }"
            >
              <span class="mmr-emoji">{{ revealAll || matchedAtStep.includes(idx) || (currentFlip && (currentFlip.a === idx || currentFlip.b === idx)) ? card : '？' }}</span>
              <span class="mmr-idx">#{{ idx + 1 }}</span>
            </div>
          </div>
        </div>

        <!-- 每一次翻牌两张牌的过程 -->
        <div class="mmr-history">
          <div class="mmr-board-title">翻牌过程</div>
          <div v-if="p.history?.length" class="mmr-step-controls">
            <button type="button" :disabled="step <= 0" @click="step--">上一轮</button>
            <span>第 {{ step + 1 }} / {{ p.history.length }} 次</span>
            <button type="button" :disabled="step >= p.history.length - 1" @click="step++">下一轮</button>
          </div>
          <div v-if="(p.history || []).length" class="mmr-hscroll">
            <table class="mmr-table compact">
              <thead>
                <tr>
                  <th>轮次</th>
                  <th>第一张</th>
                  <th>第二张</th>
                  <th>结果</th>
                  <th>用时</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(h, i) in p.history" :key="i" :class="{ good: h.matched, bad: !h.matched, selected: step === i }" @click="step = i">
                  <td>{{ i + 1 }}</td>
                  <td><span class="mmr-flip">#{{ h.a + 1 }} {{ h.cardA }}</span></td>
                  <td><span class="mmr-flip">#{{ h.b + 1 }} {{ h.cardB }}</span></td>
                  <td :class="h.matched ? 'mmr-ok' : 'mmr-bad'">
                    {{ h.matched ? '配对成功' : '未配对' }}
                  </td>
                  <td>{{ fmtOffset(h.at, p.startTime) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="mmr-empty">该选手没有翻牌记录</div>
        </div>
      </div>
      </template>
    </div>

    <div v-if="!sortedPlayers.length" class="mmr-empty">暂无复盘数据</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BBAvatar from '../BBAvatar.vue'

const props = defineProps<{ meta: any }>()
const selectedPlayer = ref('')
const step = ref(0)
const revealAll = ref(false)
watch(() => props.meta, () => { selectedPlayer.value = ''; step.value = 0; revealAll.value = false })
function selectPlayer(id: string) { selectedPlayer.value = id; step.value = 0; revealAll.value = false }
const activePlayer = computed<any>(() => sortedPlayers.value.find((p: any) => p.playerId === selectedPlayer.value) || sortedPlayers.value[0])
const currentFlip = computed<any>(() => activePlayer.value?.history?.[step.value])
const matchedAtStep = computed<number[]>(() => (activePlayer.value?.history || []).slice(0, step.value).filter((h: any) => h.matched).flatMap((h: any) => [h.a, h.b]))

const totalPairs = computed(() => Number(props.meta?.totalPairs) || 8)

const sortedPlayers = computed(() => {
  const list = [...(props.meta?.players || [])]
  return list.sort((a: any, b: any) => {
    if (!!a.done !== !!b.done) return a.done ? -1 : 1
    const da = a.durationMs == null ? Infinity : a.durationMs
    const db = b.durationMs == null ? Infinity : b.durationMs
    if (da !== db) return da - db
    return (b.matchedPairs || 0) - (a.matchedPairs || 0)
  })
})

function fmtDur(ms: number | null) {
  if (ms == null || !Number.isFinite(ms)) return '-'
  return `${(ms / 1000).toFixed(1)}s`
}
function fmtOffset(at: number, start: number | null) {
  if (!start || !at) return '-'
  const ms = at - start
  if (!Number.isFinite(ms) || ms < 0) return '-'
  return `+${(ms / 1000).toFixed(1)}s`
}
</script>

<style scoped>
.mmr-selector, .mmr-step-controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
.mmr-selector button, .mmr-step-controls button { color: var(--e-ink-text); background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 7px 12px; cursor: pointer; }
.mmr-selector button.active { background: var(--e-ink-panel); border-color: var(--e-ink-text); }
.mmr-step-controls button:disabled { opacity: .4; cursor: default; }
.mmr-reveal { display: block; color: var(--e-ink-text); font-size: 12px; margin-bottom: 8px; }
.mmr-card.current { border-color: var(--e-ink-text); }
.mmr-table tr.selected td { outline: 1px solid var(--e-ink-text); }
.mmr-table tbody tr { cursor: pointer; }
.mm-replay { display: flex; flex-direction: column; gap: 14px; }
.mmr-overview { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 12px; }
.mmr-rules {
  font-size: 13px; color: var(--e-ink-text); line-height: 1.6; margin-bottom: 10px;
  padding: 8px 10px; background: var(--e-ink-paper-tint); border-left: 3px solid var(--e-ink-rule); border-radius: 0;
}
.mmr-rules-title { color: var(--e-ink-text); font-weight: 700; margin-right: 8px; }
.mmr-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.mmr-table th, .mmr-table td { border: 1px solid var(--e-ink-rule-soft); padding: 6px 10px; text-align: center; color: var(--e-ink-text); }
.mmr-table th { background: var(--e-ink-paper-tint); color: var(--e-ink-text); font-weight: 600; }
.mmr-table td.mmr-name { display: flex; align-items: center; gap: 6px; text-align: left; white-space: nowrap; }
.mmr-pairs { color: var(--e-ink-text); font-weight: 700; }
.mmr-ok { color: var(--e-ink-text); }
.mmr-bad { color: var(--e-ink-muted); }
.mmr-player { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 12px; }
.mmr-p-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.mmr-p-name { font-size: 15px; color: var(--e-ink-text); font-weight: 700; }
.mmr-p-stats { font-size: 12px; color: var(--e-ink-muted); }
.mmr-p-time { font-size: 12px; color: var(--e-ink-text); margin-left: auto; }
.mmr-body { display: grid; grid-template-columns: minmax(160px, 220px) 1fr; gap: 14px; align-items: start; }
.mmr-board-title { font-size: 12px; color: var(--e-ink-text); margin-bottom: 6px; font-weight: 600; }
.mmr-board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
.mmr-card {
  position: relative; aspect-ratio: 1; display: flex; align-items: center; justify-content: center;
  border-radius: 0; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule-soft);
}
.mmr-card.matched { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.mmr-emoji { font-size: 19px; }
.mmr-idx { position: absolute; right: 2px; bottom: 1px; font-size: 8px; color: var(--e-ink-muted); }
.mmr-hscroll { overflow-x: auto; }
.mmr-table.compact th, .mmr-table.compact td { padding: 4px 8px; font-size: 12px; }
.mmr-table tr.good td { background: var(--e-ink-paper-tint); }
.mmr-table tr.bad td { background: var(--e-ink-paper-tint); }
.mmr-flip { font-weight: 600; color: var(--e-ink-text); white-space: nowrap; }
.mmr-empty { color: var(--e-ink-muted); font-size: 13px; padding: 16px; text-align: center; }
@media (max-width: 700px) {
  .mmr-body { grid-template-columns: 1fr; }
}
</style>
