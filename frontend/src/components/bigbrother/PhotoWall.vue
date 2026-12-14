<template>
  <div class="photo-wall">
    <button v-if="collapsible" class="pw-toggle" @click="collapsed = !collapsed">
      <span><BBIcon name="image" /> 照片墙</span>
      <span class="pw-toggle-text">{{ collapsed ? '展开 ▼' : '收起 ▲' }}</span>
    </button>
    <template v-if="!collapsed">
      <div v-if="!ready" class="pw-loading">
        <span class="pw-spinner"></span>
        <span>照片墙加载中…</span>
      </div>
      <template v-else>
        <div
          v-for="(p, i) in players"
          :key="p.id"
          class="pw-cell"
          :class="{ out: isOut(p) }"
          :title="p.name"
        >
          <img v-if="p.avatar" :src="p.avatar" class="pw-media" :alt="p.name" />
          <div v-else class="pw-media pw-initial">{{ (p.name || '?').charAt(0) }}</div>
          <span v-if="showNames" class="pw-name">{{ p.name }}</span>
          <div v-if="editable" class="pw-order">
            <button class="pw-btn" :disabled="i === 0" @click.stop="$emit('move', i, -1)">↑</button>
            <button class="pw-btn" :disabled="i === players.length - 1" @click.stop="$emit('move', i, 1)">↓</button>
          </div>
        </div>
        <div v-if="!players.length" class="pw-empty">暂无房客</div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  players: any[]
  editable?: boolean
  showNames?: boolean
  collapsible?: boolean
}>(), {
  editable: false,
  showNames: false,
  collapsible: true
})
defineEmits<{ (e: 'move', index: number, dir: -1 | 1): void }>()

const ready = ref(false)
const collapsed = ref(false)

function preloadAvatars() {
  const urls = (props.players || [])
    .map(p => p?.avatar)
    .filter((u: any) => typeof u === 'string' && u)
  if (!urls.length) { ready.value = true; return }
  ready.value = false
  let remaining = urls.length
  const finish = () => {
    remaining -= 1
    if (remaining <= 0) ready.value = true
  }
  for (const url of urls) {
    const img = new Image()
    img.onload = finish
    img.onerror = finish
    img.src = url
  }
}

watch(() => props.players, preloadAvatars, { deep: true, immediate: true })

function isOut(p: any) {
  return p.status && p.status !== 'active'
}
</script>

<style scoped>
.photo-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
  gap: 0;
  border-radius: 0;
  overflow: hidden;
  width: 100%;
}
.pw-toggle {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  background: var(--e-ink-paper);
  color: var(--e-ink-text);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}
.pw-toggle:hover { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.pw-toggle-text { font-size: 12px; color: var(--e-ink-text); }
.pw-cell {
  position: relative;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border: 1px solid var(--e-ink-rule);
}
.pw-media {
  position: absolute;
  inset: 2px;
  width: calc(100% - 4px);
  height: calc(100% - 4px);
  object-fit: cover;
  z-index: 1;
  background: var(--e-ink-paper);
}
.pw-initial {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--e-ink-text);
  font-size: 22px;
  font-weight: 700;
}
.pw-cell.out .pw-media { filter: grayscale(1) brightness(0.75); }
.pw-cell.out .pw-initial { color: var(--e-ink-muted); }
.pw-name {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  z-index: 2;
  font-size: 11px;
  color: var(--e-ink-paper);
  background: #000000aa;
  text-align: center;
  padding: 1px 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pw-order {
  position: absolute;
  top: 2px; right: 2px;
  z-index: 3;
  display: flex;
  gap: 2px;
}
.pw-btn {
  width: 18px; height: 18px;
  border: 1px solid #ffffff44;
  background: #000000aa;
  color: var(--e-ink-paper);
  border-radius: 0;
  cursor: pointer;
  font-size: 10px;
  line-height: 1;
}
.pw-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.pw-empty { grid-column: 1 / -1; text-align: center; color: var(--e-ink-muted); padding: 20px; }
.pw-loading { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 28px; color: var(--e-ink-text); font-size: 13px; }
.pw-spinner { width: 18px; height: 18px; border: 2px solid var(--e-ink-rule); border-top-color: var(--e-ink-text); border-radius: 50%; animation: pwspin 0.8s linear infinite; }
@keyframes pwspin { to { transform: rotate(360deg); } }
</style>
