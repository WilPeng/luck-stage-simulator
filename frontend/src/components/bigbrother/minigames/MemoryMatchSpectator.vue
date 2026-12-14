<template>
  <div class="mm-spectator">
    <div class="mm-head">
      <span class="mm-title"><BBIcon name="cards" /> 全体选手牌面</span>
      <span class="mm-meta">4×4 · {{ totalPairs }} 对</span>
    </div>

    <div class="mm-grid">
      <div
        v-for="p in board?.players || []"
        :key="p.playerId"
        class="mm-player"
        :class="{ done: p.done }"
      >
        <div class="mm-p-head">
          <BBAvatar :name="p.playerName" size="sm" />
          <span class="mm-name">{{ p.playerName }}</span>
          <span class="mm-pairs">{{ p.matchedPairs }}/{{ p.totalPairs }}</span>
        </div>

        <div class="mm-board">
          <div
            v-for="(card, idx) in (p.board || [])"
            :key="idx"
            class="mm-card"
            :class="{
              hidden: !isFlipped(p, idx) && !isMatched(p, idx),
              flipped: isFlipped(p, idx) && !isMatched(p, idx),
              matched: isMatched(p, idx)
            }"
          >
            <span class="mm-card-emoji">{{ card }}</span>
          </div>
        </div>

        <div class="mm-p-foot">
          <span>步数 {{ p.moves }}</span>
          <span v-if="p.done" class="mm-done"><BBIcon name="check" /> {{ fmtDur(p.durationMs) }}</span>
          <span v-else class="mm-playing">进行中</span>
        </div>
      </div>
      <div v-if="!(board?.players || []).length" class="mm-empty">暂无选手牌面</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BBAvatar from '../BBAvatar.vue'

const props = defineProps<{ board: any }>()

const totalPairs = computed(() => Number(props.board?.players?.[0]?.totalPairs) || 8)

function isFlipped(p: any, idx: number) {
  return (p.flipped || []).includes(idx)
}
function isMatched(p: any, idx: number) {
  return (p.matched || []).includes(idx)
}
function fmtDur(ms: number | null) {
  if (ms == null) return '-'
  return `${(ms / 1000).toFixed(1)}s`
}
</script>

<style scoped>
.mm-spectator {
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  padding: 14px;
  margin-bottom: 12px;
}
.mm-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.mm-title { font-size: 14px; font-weight: 700; color: var(--e-ink-text); }
.mm-meta { font-size: 12px; color: var(--e-ink-muted); }
.mm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
.mm-player { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 9px; }
.mm-player.done { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.mm-p-head { display: flex; align-items: center; gap: 6px; margin-bottom: 7px; min-width: 0; }
.mm-name { flex: 1; font-size: 12.5px; color: var(--e-ink-text); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mm-pairs { font-size: 12px; color: var(--e-ink-text); font-weight: 700; }
.mm-board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
.mm-card {
  aspect-ratio: 1; display: flex; align-items: center; justify-content: center;
  border-radius: 0; background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule);
}
.mm-card.hidden { background: var(--e-ink-panel); border-color: var(--e-ink-rule-soft); }
.mm-card.hidden .mm-card-emoji { opacity: 0.22; filter: grayscale(0.6); }
.mm-card.flipped { border-color: var(--e-ink-rule); }
.mm-card.matched { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); opacity: 0.85; }
.mm-card-emoji { font-size: 17px; }
.mm-p-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 7px; font-size: 11px; color: var(--e-ink-muted); }
.mm-done { color: var(--e-ink-text); font-weight: 700; }
.mm-playing { color: var(--e-ink-muted); }
.mm-empty { color: var(--e-ink-muted); font-size: 13px; padding: 20px; grid-column: 1 / -1; text-align: center; }
@media (max-width: 560px) {
  .mm-grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
}
</style>
