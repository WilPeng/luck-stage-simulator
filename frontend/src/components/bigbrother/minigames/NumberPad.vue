<template>
  <div class="number-pad">
    <div class="np-total" :class="{ zero: value === 0 }">{{ value }}</div>
    <div class="np-buttons">
      <button class="np-btn" @click="add(100)">+100</button>
      <button class="np-btn" @click="add(10)">+10</button>
      <button class="np-btn" @click="add(5)">+5</button>
      <button class="np-btn" @click="add(1)">+1</button>
      <button class="np-btn np-reset" @click="reset">重置为0</button>
    </div>
    <button class="np-confirm" :disabled="disabled" @click="confirm">
      {{ confirmText }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  modelValue: number
  disabled?: boolean
  confirmText?: string
  min?: number
  max?: number
}>(), {
  disabled: false,
  confirmText: '确定',
  min: 0,
  max: 999999
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: number): void
  (e: 'submit', v: number): void
}>()

const value = computed(() => Number(props.modelValue) || 0)

function add(n: number) {
  if (props.disabled) return
  emit('update:modelValue', Math.min(props.max, Math.max(props.min, value.value + n)))
}
function reset() {
  if (props.disabled) return
  emit('update:modelValue', 0)
}
function confirm() {
  if (props.disabled) return
  emit('submit', value.value)
}
</script>

<style scoped>
.number-pad { display: flex; flex-direction: column; gap: 12px; }
.np-total { font-size: 40px; font-weight: 700; color: var(--e-ink-text); text-align: center; background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule); border-radius: 0; padding: 10px; letter-spacing: 2px; }
.np-total.zero { color: var(--e-ink-muted); }
.np-buttons { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.np-btn { padding: 14px 0; font-size: 18px; font-weight: 600; border: 1px solid var(--e-ink-rule); border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); cursor: pointer; transition: all 0.15s; }
.np-btn:hover { background: var(--e-ink-panel); }
.np-reset { grid-column: span 1; border-color: var(--e-ink-rule); color: var(--e-ink-text); }
.np-reset:hover { background: var(--e-ink-panel); }
.np-confirm { padding: 14px; font-size: 16px; font-weight: 700; border: 1px solid var(--e-ink-rule); border-radius: 0; background: var(--e-ink-panel); color: var(--e-ink-text); cursor: pointer; }
.np-confirm:hover:not(:disabled) { background: var(--e-ink-panel); }
.np-confirm:disabled { opacity: 0.4; cursor: not-allowed; }
@media (max-width: 480px) {
  .np-total { font-size: 32px; padding: 8px; }
  .np-buttons { gap: 6px; }
}
</style>
