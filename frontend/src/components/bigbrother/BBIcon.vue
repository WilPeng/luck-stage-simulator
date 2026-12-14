<template>
  <svg class="bb-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true" focusable="false">
    <path :d="paths[resolvedName] ?? paths.circle" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ name?: string | null }>()

const paths: Record<string, string> = {
  archive: 'M4 8v12h16V8M3 4h18v4H3zM10 12h4',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'M20 12H5m6-6-6 6 6 6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
  'bell-off': 'm3 3 18 18M10 3a6 6 0 0 1 8 5m-12 2c0 5-3 5-3 7h12m-5 3a2 2 0 0 0 4 0',
  bolt: 'm13 2-8 12h6l-1 8 9-12h-6z',
  calendar: 'M4 5h16v15H4zM8 3v4m8-4v4M4 10h16',
  camera: 'M3 6h12v12H3zM15 10l6-3v10l-6-3',
  cards: 'M7 6h12v15H7zM5 18H3V3h12v1m-2 6 2 3-2 3-2-3z',
  chat: 'M20 5H4v12h4v4l5-4h7zM8 9h8m-8 4h5',
  check: 'm5 12 4 4L19 6',
  chevron: 'm9 6 6 6-6 6',
  circle: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14Z',
  clock: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 4v5l3 2',
  close: 'm6 6 12 12M18 6 6 18',
  crown: 'm3 7 5 4 4-6 4 6 5-4-2 12H5z',
  door: 'M5 21h14m-12 0V3h10v18m-4-9h.01',
  download: 'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  edit: 'm4 16 12-12 4 4L8 20H4zM14 6l4 4',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Zm10-2a2 2 0 1 1 0 4 2 2 0 1 1 0-4Z',
  'eye-off': 'm3 3 18 18M10 6c5-1 10 3 12 6a17 17 0 0 1-3 3M6 7a17 17 0 0 0-4 5s4 6 10 6c2 0 4-.5 5-1.5',
  flag: 'M5 21V4h14l-3 4 3 4H5',
  game: 'M7 7h10c3 0 4 4 4 8 0 2-2 3-4 1l-2-2H9l-2 2c-2 2-4 1-4-1 0-4 1-8 4-8Zm0 4h4m-2-2v4m7-2h.01m2 2h.01',
  heart: 'M12 20 4 12a4.5 4.5 0 1 1 8-4 4.5 4.5 0 1 1 8 4z',
  home: 'm3 10 9-7 9 7M5 9v12h14V9M10 21v-7h4v7',
  image: 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5m-6-9h.01',
  list: 'M6 4h12v16H6zM9 8h6m-6 4h6m-6 4h4',
  link: 'm10 14 4-4m-6 6-1 1a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m2 6a3 3 0 0 0 4 0l4-4a3 3 0 0 0-4-4l-1 1',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  megaphone: 'm4 10 15-5v14L4 14zm3 5 2 5h3l-2-4M2 10v4',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 1 1-6 0zm-3 6v1a6 6 0 1 0 12 0v-1m-6 7v4',
  moon: 'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z',
  music: 'M9 17V5l11-2v12M9 17a3 2 0 1 1-6 0 3 2 0 0 1 6 0Zm11-2a3 2 0 1 1-6 0 3 2 0 0 1 6 0Z',
  pause: 'M7 5h3v14H7zm7 0h3v14h-3z',
  pin: 'M12 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11Zm0-13a2 2 0 1 0 0 4 2 2 0 1 0 0-4Z',
  play: 'm8 5 12 7-12 7z',
  refresh: 'M20 10a8 8 0 1 0 0 5m0-10v5h-5',
  scales: 'M12 3v17m-6 0h12M4 7h16M6 7l-4 7h8Zm12 0-4 7h8Z',
  search: 'M10 4a6 6 0 1 1 0 12 6 6 0 1 1 0-12Zm4 10 6 6',
  shield: 'M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z',
  skip: 'm5 5 11 7-11 7zm14 0v14',
  'skip-back': 'm19 5-11 7 11 7zM5 5v14',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z',
  stop: 'M6 6h12v12H6z',
  target: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 1 0 0-10Zm0 5h.01',
  trash: 'M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v6m-4 0h8',
  unlock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 7-2m-3 9v3',
  upload: 'M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4',
  user: 'M12 4a4 4 0 1 1 0 8 4 4 0 1 1 0-8Zm-7 16a7 5 0 0 1 14 0',
  users: 'M10 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-7 16a7 5 0 0 1 14 0M17 5a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5',
  volume: 'M3 9h4l5-4v14l-5-4H3zm12 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
  'volume-off': 'M3 9h4l5-4v14l-5-4H3zm13 1 5 4m0-4-5 4',
  vote: 'M6 12H3v8h18v-8h-3M8 15h8M7 7l7-4 4 7-7 4z',
  warning: 'M12 3 2 20h20zM12 9v4m0 3h.01',
  water: 'M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11Z',
}

// Room and game records from existing seasons may still supply a pictogram.
const legacyNames: Record<string, string> = {
  '🗂': 'archive', '📁': 'archive', '🔔': 'bell', '📅': 'calendar', '📹': 'camera', '🎬': 'camera',
  '💬': 'chat', '✅': 'check', '⏳': 'clock', '⏱': 'clock', '❌': 'close', '👑': 'crown',
  '🚪': 'door', '✏': 'edit', '👁': 'eye', '🏁': 'flag', '🎮': 'game', '🎲': 'game', '🧩': 'game',
  '🏠': 'home', '🏡': 'home', '🖼': 'image', '📋': 'list', '📜': 'list', '📝': 'list', '🔒': 'lock',
  '📣': 'megaphone', '📢': 'megaphone', '😴': 'moon', '🌙': 'moon', '📍': 'pin', '▶': 'play',
  '🔄': 'refresh', '⚖': 'scales', '🔍': 'search', '🛡': 'shield', '🎯': 'target', '🗑': 'trash',
  '🏆': 'trophy', '👤': 'user', '👥': 'users', '🗳': 'vote', '⚠': 'warning', '🚫': 'warning',
  '📊': 'list', '🧮': 'list', '🎤': 'mic', '🔕': 'bell-off', '🔓': 'unlock', '🔗': 'link',
  '🃏': 'cards', '🎴': 'cards', '🎵': 'music', '🚿': 'water', '🛁': 'water', '🛏': 'moon',
  '⚡': 'bolt', '✨': 'star', '🧠': 'game', '♟': 'game', '🎱': 'target', '🗺': 'pin',
  '🐍': 'warning', '🎭': 'user', '🪃': 'refresh', '🔱': 'shield', '⛓': 'link',
}

const resolvedName = computed(() => {
  const name = props.name?.replace(/\uFE0F/g, '') || 'circle'
  return legacyNames[name] ?? name
})
</script>

<style>
.bb-icon {
  display: inline-block;
  width: 1em;
  height: 1em;
  flex: none;
  vertical-align: -0.125em;
}
</style>
