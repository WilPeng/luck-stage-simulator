<template>
  <div ref="rootEl" class="notify-settings">
    <button
      type="button"
      class="notify-trigger"
      :class="{ active: notify.enabled }"
      :title="notify.enabled ? '提醒已开启，点击设置' : '提醒已关闭，点击开启'"
      @click="open = !open"
    >
      <span class="notify-icon"><BBIcon :name="notify.enabled ? 'bell' : 'bell-off'" /></span>
      <span class="notify-label">{{ notify.enabled ? '提醒已开启' : '提醒已关闭' }}</span>
      <span v-if="notify.enabled && notify.permission === 'default'" class="notify-dot"></span>
    </button>

    <div v-if="open" class="notify-popover" @click.stop>
      <div class="np-head">
        <span><BBIcon name="bell" /> 消息提醒</span>
        <button type="button" class="np-close" @click="open = false">✕</button>
      </div>

      <div class="np-row">
        <div class="np-text">
          <div class="np-title">开启设备提醒</div>
          <div class="np-desc">房间有新消息、管理员召集比赛时，播放提示音并推送浏览器通知。</div>
        </div>
        <button
          type="button"
          class="np-switch"
          :class="{ on: notify.enabled }"
          role="switch"
          :aria-checked="notify.enabled"
          :aria-label="notify.enabled ? '关闭提醒' : '开启提醒'"
          @click="toggle"
        >
          <span></span>
        </button>
      </div>

      <div class="np-permission" :class="notify.permission">
        <span class="np-perm-dot"></span>
        <span>{{ permissionText }}</span>
      </div>

      <button
        v-if="notify.enabled && notify.permission === 'default'"
        type="button"
        class="np-btn np-btn-primary"
        @click="askPermission"
      >申请浏览器通知权限</button>

      <div class="np-sounds">
        <div class="np-sounds-head">
          <span>新消息提示音</span>
          <button type="button" class="np-preview-btn" @click="preview('message')"><BBIcon name="play" /> 试听</button>
        </div>
        <div class="np-sound-list">
          <button
            v-for="opt in messageOptions"
            :key="opt.id"
            type="button"
            class="np-sound"
            :class="{ selected: notify.messageSound === opt.id }"
            @click="chooseSound('message', opt.id)"
          >
            <span class="np-radio"></span>
            <span class="np-sound-name">{{ opt.label }}</span>
            <span class="np-play"><BBIcon name="play" /></span>
          </button>
        </div>
      </div>

      <div class="np-sounds">
        <div class="np-sounds-head">
          <span>比赛召集提示音</span>
          <button type="button" class="np-preview-btn" @click="preview('summon')"><BBIcon name="play" /> 试听</button>
        </div>
        <div class="np-sound-list">
          <button
            v-for="opt in summonOptions"
            :key="opt.id"
            type="button"
            class="np-sound"
            :class="{ selected: notify.summonSound === opt.id }"
            @click="chooseSound('summon', opt.id)"
          >
            <span class="np-radio"></span>
            <span class="np-sound-name">{{ opt.label }}</span>
            <span class="np-play"><BBIcon name="play" /></span>
          </button>
        </div>
      </div>

      <div class="np-tip">所选提示音保存在当前设备。关闭提醒后，将不再播放提示音，也不会推送浏览器通知。</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  MESSAGE_SOUND_OPTIONS,
  SUMMON_SOUND_OPTIONS,
  previewNotificationSound,
  refreshNotificationPermission,
  requestNotificationPermission,
  setNotificationSound,
  setNotificationsEnabled,
  useBbNotification,
  type BbNotificationSound
} from '../../../composables/useBbNotification'

const notify = useBbNotification()
const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)
const messageOptions = MESSAGE_SOUND_OPTIONS
const summonOptions = SUMMON_SOUND_OPTIONS

const permissionText = computed(() => {
  switch (notify.permission) {
    case 'granted': return '浏览器通知：已允许'
    case 'denied': return '浏览器通知：已被拒绝，请在浏览器设置中允许'
    case 'unsupported': return '当前浏览器不支持系统通知（提示音仍可播放）'
    default: return '浏览器通知：尚未授权'
  }
})

async function toggle() {
  await setNotificationsEnabled(!notify.enabled)
}

async function askPermission() {
  await requestNotificationPermission()
}

function preview(kind: BbNotificationSound) {
  previewNotificationSound(kind)
}

function chooseSound(kind: BbNotificationSound, id: string) {
  setNotificationSound(kind, id)
}

function handleDocumentClick(event: MouseEvent) {
  if (!open.value) return
  if (rootEl.value && !rootEl.value.contains(event.target as Node)) open.value = false
}

onMounted(() => {
  refreshNotificationPermission()
  document.addEventListener('click', handleDocumentClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<style scoped>
.notify-settings { position: relative; }
.notify-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  background: transparent;
  color: var(--e-ink-muted);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.notify-trigger:hover { background: var(--e-ink-paper-tint); color: var(--e-ink-text); }
.notify-trigger.active { color: var(--e-ink-text); border-color: var(--e-ink-text); background: var(--e-ink-panel); }
.notify-icon { font-size: 14px; line-height: 1; }
.notify-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--e-ink-text);
}
.notify-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 1200;
  width: 300px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 96px);
  overflow-y: auto;
  padding: 14px;
  background: var(--e-ink-panel);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  text-align: left;
}
.np-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--e-ink-text);
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}
.np-close {
  background: none;
  border: none;
  color: var(--e-ink-muted);
  cursor: pointer;
  font-size: 14px;
}
.np-row { display: flex; align-items: flex-start; gap: 12px; }
.np-text { flex: 1; min-width: 0; }
.np-title { color: var(--e-ink-text); font-size: 13px; font-weight: 600; margin-bottom: 3px; }
.np-desc { color: var(--e-ink-muted); font-size: 11px; line-height: 1.5; }
.np-switch {
  flex: none;
  width: 42px;
  height: 24px;
  padding: 2px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper-tint);
  cursor: pointer;
  transition: all 0.2s;
}
.np-switch span {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 0;
  background: var(--e-ink-panel);
  transition: all 0.2s;
}
.np-switch.on { background: var(--e-ink-panel); border-color: var(--e-ink-rule); }
.np-switch.on span { transform: translateX(18px); background: var(--e-ink-paper); }
.np-permission {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 12px 0;
  padding: 7px 9px;
  border-radius: 0;
  background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule-soft);
  color: var(--e-ink-muted);
  font-size: 11px;
  line-height: 1.45;
}
.np-perm-dot {
  flex: none;
  width: 7px;
  height: 7px;
  margin-top: 3px;
  border-radius: 50%;
  background: var(--e-ink-text);
}
.np-permission.granted { color: var(--e-ink-text); background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.np-permission.granted .np-perm-dot { background: var(--e-ink-text); }
.np-permission.denied { color: var(--e-ink-text); background: var(--e-ink-panel); border-color: var(--e-ink-text); }
.np-permission.denied .np-perm-dot { background: var(--e-ink-text); }
.np-permission.default .np-perm-dot { background: var(--e-ink-text); }
.np-btn {
  width: 100%;
  padding: 7px 10px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  background: transparent;
  color: var(--e-ink-text);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.np-btn:hover { background: var(--e-ink-paper-tint); }
.np-btn-primary { border-color: var(--e-ink-text); color: var(--e-ink-text); }
.np-btn-primary:hover { background: var(--e-ink-muted); color: var(--e-ink-paper); }
.np-sounds { margin-top: 14px; }
.np-sounds-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 7px;
  color: var(--e-ink-text);
  font-size: 12px;
  font-weight: 600;
}
.np-preview-btn {
  padding: 2px 8px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  background: transparent;
  color: var(--e-ink-text);
  font-size: 10px;
  cursor: pointer;
  transition: all 0.2s;
}
.np-preview-btn:hover { background: var(--e-ink-paper-tint); }
.np-sound-list { display: flex; flex-direction: column; gap: 5px; }
.np-sound {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper-tint);
  color: var(--e-ink-muted);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s;
}
.np-sound:hover { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); }
.np-sound.selected { background: var(--e-ink-panel); border-color: var(--e-ink-text); color: var(--e-ink-text); }
.np-radio {
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule);
  transition: all 0.2s;
}
.np-sound.selected .np-radio {
  border-color: var(--e-ink-text);
  background: transparent;
}
.np-sound-name { flex: 1; min-width: 0; }
.np-play { flex: none; font-size: 9px; color: var(--e-ink-muted); }
.np-sound.selected .np-play { color: var(--e-ink-text); }
.np-tip { margin-top: 12px; color: var(--e-ink-muted); font-size: 10px; line-height: 1.4; }

@media (max-width: 768px) {
  .notify-label { display: none; }
  .notify-trigger { padding: 6px 9px; }
  .notify-popover {
    position: fixed;
    top: 58px;
    right: 10px;
    left: 10px;
    width: auto;
    max-width: none;
    max-height: calc(100vh - 72px);
  }
}
</style>
