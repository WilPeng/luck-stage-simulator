<template>
  <div class="jigsaw-spectator">
    <div class="js-head">
      <span class="js-title"><BBIcon name="game" /> 全体选手盘面</span>
      <span class="js-meta">{{ board?.size || 5 }}×{{ board?.size || 5 }} · {{ board?.imageUrl ? '图片拼图' : '数字拼图' }}</span>
    </div>

    <div class="js-grid">
      <div
        v-for="p in board?.players || []"
        :key="p.playerId"
        class="js-player"
        :class="{ done: p.done, cooling: p.cooldownRemaining > 0 }"
      >
        <div class="js-p-head">
          <BBAvatar :name="p.playerName" size="sm" />
          <span class="js-name">{{ p.playerName }}</span>
          <span v-if="p.done" class="js-status done">完成</span>
          <span v-else-if="p.cooldownRemaining > 0" class="js-status cooling"><BBIcon name="clock" /> {{ p.cooldownRemaining }}s</span>
          <span v-else class="js-status">{{ p.placed }}/{{ p.total }}</span>
        </div>

        <div class="js-board" :style="boardStyle">
          <div
            v-for="(piece, pos) in (p.order || [])"
            :key="pos"
            class="js-cell"
            :style="cellStyle(piece)"
          >
            <span v-if="!board?.imageUrl" class="js-num">{{ piece + 1 }}</span>
          </div>
        </div>

        <div class="js-progress">
          <div class="js-fill" :style="{ width: pct(p) + '%' }"></div>
        </div>
      </div>
      <div v-if="!(board?.players || []).length" class="js-empty">暂无选手盘面</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BBAvatar from '../BBAvatar.vue'

const props = defineProps<{ board: any }>()

const size = computed(() => Number(props.board?.size) || 5)

const IMG = computed(() => {
  const u = props.board?.imageUrl || ''
  return u ? `url(${toAbsolute(u)})` : 'none'
})
const boardStyle = computed(() => ({
  backgroundImage: IMG.value,
  gridTemplateColumns: `repeat(${size.value}, 1fr)`
}))

function toAbsolute(u: string): string {
  if (/^https?:\/\//.test(u)) return u
  const base = ((import.meta as any).env?.VITE_API_BASE || '').replace(/\/$/, '') || '/api'
  const root = base.replace(/\/api$/, '')
  return `${root}${u.startsWith('/') ? '' : '/'}${u}`
}

function cellStyle(piece: number) {
  if (!props.board?.imageUrl) return { background: `hsl(${(piece * 37) % 360} 55% 45%)` }
  const n = size.value
  const col = piece % n
  const row = Math.floor(piece / n)
  const pct = 100 / Math.max(1, n - 1)
  return {
    backgroundImage: IMG.value,
    backgroundSize: `${n * 100}% ${n * 100}%`,
    backgroundPosition: `${col * pct}% ${row * pct}%`
  }
}

function pct(p: any) {
  const total = Number(p?.total) || (size.value * size.value)
  const placed = Number(p?.placed) || 0
  return total > 0 ? Math.min(100, Math.round((placed / total) * 100)) : 0
}
</script>

<style scoped>
.jigsaw-spectator {
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule-soft);
  border-radius: 0;
  padding: 14px;
  margin-bottom: 12px;
}
.js-head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.js-title { font-size: 14px; font-weight: 700; color: var(--e-ink-text); }
.js-meta { font-size: 12px; color: var(--e-ink-muted); }
.js-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
.js-player { background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 9px; }
.js-player.done { border-color: var(--e-ink-rule); background: var(--e-ink-paper-tint); }
.js-player.cooling { border-color: var(--e-ink-rule); }
.js-p-head { display: flex; align-items: center; gap: 6px; margin-bottom: 7px; min-width: 0; }
.js-name { flex: 1; font-size: 12.5px; color: var(--e-ink-text); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.js-status { font-size: 11px; color: var(--e-ink-muted); white-space: nowrap; }
.js-status.done { color: var(--e-ink-text); font-weight: 700; }
.js-status.cooling { color: var(--e-ink-muted); }
.js-board { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1px; width: 100%; aspect-ratio: 1; background: var(--e-ink-paper); border-radius: 0; overflow: hidden; }
.js-cell { position: relative; background-repeat: no-repeat; display: flex; align-items: center; justify-content: center; }
.js-num { font-size: 9px; color: var(--e-ink-text); font-weight: 700; }
.js-progress { height: 4px; background: var(--e-ink-paper-tint); border-radius: 0; overflow: hidden; margin-top: 7px; }
.js-fill { height: 100%; background: var(--e-ink-text); transition: width 0.25s ease; }
.js-empty { color: var(--e-ink-muted); font-size: 13px; padding: 20px; grid-column: 1 / -1; text-align: center; }
@media (max-width: 560px) {
  .js-grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
}
</style>
