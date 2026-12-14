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
  border-radius: 8px;
  border: 1px solid #9bcac344;
  background: transparent;
  color: #a0aeac;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.notify-trigger:hover { background: #9bcac315; color: #9bcac3; }
.notify-trigger.active { color: #d8c59d; border-color: #d8c59d66; background: #d8c59d12; }
.notify-icon { font-size: 14px; line-height: 1; }
.notify-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ff6b6b;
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
  background: #2c3234;
  border: 1px solid #9bcac355;
  border-radius: 12px;
  text-align: left;
}
.np-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #d8c59d;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}
.np-close {
  background: none;
  border: none;
  color: #a0aeac;
  cursor: pointer;
  font-size: 14px;
}
.np-row { display: flex; align-items: flex-start; gap: 12px; }
.np-text { flex: 1; min-width: 0; }
.np-title { color: #edf1f0; font-size: 13px; font-weight: 600; margin-bottom: 3px; }
.np-desc { color: #a0aeac; font-size: 11px; line-height: 1.5; }
.np-switch {
  flex: none;
  width: 42px;
  height: 24px;
  padding: 2px;
  border-radius: 999px;
  border: 1px solid #ffffff22;
  background: #ffffff10;
  cursor: pointer;
  transition: all 0.2s;
}
.np-switch span {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #a0aeac;
  transition: all 0.2s;
}
.np-switch.on { background: #d8c59d44; border-color: #d8c59d88; }
.np-switch.on span { transform: translateX(18px); background: #d8c59d; }
.np-permission {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 12px 0;
  padding: 7px 9px;
  border-radius: 7px;
  background: #ffffff06;
  border: 1px solid #ffffff10;
  color: #a4afb0;
  font-size: 11px;
  line-height: 1.45;
}
.np-perm-dot {
  flex: none;
  width: 7px;
  height: 7px;
  margin-top: 3px;
  border-radius: 50%;
  background: #a0aeac;
}
.np-permission.granted { color: #8ee6b0; background: #22c55e14; border-color: #22c55e33; }
.np-permission.granted .np-perm-dot { background: #8ee6b0; }
.np-permission.denied { color: #ff9b9b; background: #ff444412; border-color: #ff444433; }
.np-permission.denied .np-perm-dot { background: #ff6b6b; }
.np-permission.default .np-perm-dot { background: #d8c59d; }
.np-btn {
  width: 100%;
  padding: 7px 10px;
  border-radius: 7px;
  border: 1px solid #9bcac344;
  background: transparent;
  color: #9bcac3;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.np-btn:hover { background: #9bcac318; }
.np-btn-primary { border-color: #d8c59d66; color: #d8c59d; }
.np-btn-primary:hover { background: #d8c59d18; }
.np-sounds { margin-top: 14px; }
.np-sounds-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 7px;
  color: #cad5d6;
  font-size: 12px;
  font-weight: 600;
}
.np-preview-btn {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid #9bcac344;
  background: transparent;
  color: #9bcac3;
  font-size: 10px;
  cursor: pointer;
  transition: all 0.2s;
}
.np-preview-btn:hover { background: #9bcac318; }
.np-sound-list { display: flex; flex-direction: column; gap: 5px; }
.np-sound {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border-radius: 7px;
  border: 1px solid #ffffff12;
  background: #ffffff05;
  color: #a4afb0;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s;
}
.np-sound:hover { background: #9bcac312; border-color: #9bcac344; }
.np-sound.selected { background: #d8c59d12; border-color: #d8c59d66; color: #d8c59d; }
.np-radio {
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid #6d7879;
  transition: all 0.2s;
}
.np-sound.selected .np-radio {
  border-color: #d8c59d;
  background: transparent;
}
.np-sound-name { flex: 1; min-width: 0; }
.np-play { flex: none; font-size: 9px; color: #7c8788; }
.np-sound.selected .np-play { color: #d8c59d; }
.np-tip { margin-top: 12px; color: #6d7879; font-size: 10px; line-height: 1.4; }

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
