<template>
  <div class="archive-chats">
    <header class="page-head">
      <div>
        <h1>💬 聊天记录</h1>
        <p>归档后的聊天记录已全部解锁，可回看历史赛季的公共、房间与私聊内容。</p>
      </div>
      <div class="total-count">共 {{ total }} 条</div>
    </header>

    <div class="filters">
      <input v-model="keyword" class="bb-input" placeholder="搜索内容 / 发送者…" @keyup.enter="reload" />
      <select v-model="roomId" class="bb-select" @change="reload">
        <option value="">全部房间</option>
        <option v-for="r in rooms" :key="r.id" :value="r.id">{{ r.icon || '🏠' }} {{ r.name || r.id }}</option>
      </select>
      <select v-model="chatType" class="bb-select" @change="reload">
        <option value="">全部类型</option>
        <option value="room">房间聊天</option>
        <option value="public">公共聊天</option>
        <option value="private">私聊</option>
      </select>
      <button class="bb-btn" @click="reload">🔄 刷新</button>
    </div>

    <div class="chat-panel">
      <button v-if="hasMore" class="load-more" :disabled="loading" @click="loadMore">
        {{ loading ? '加载中…' : '↑ 加载更早的消息' }}
      </button>

      <div v-if="loading && !messages.length" class="empty">加载中…</div>
      <div v-else-if="!messages.length" class="empty">暂无聊天记录</div>

      <div v-for="m in messages" :key="m.id" class="msg-row">
        <BBAvatar :name="m.senderName || '?'" :avatar="m.senderAvatar || null" size="sm" />
        <div class="msg-main">
          <div class="msg-meta">
            <span class="sender">{{ m.senderName }}</span>
            <span v-if="m.senderRole === 'admin'" class="admin-tag">管理员</span>
            <span class="type-tag">{{ typeLabel(m) }}</span>
            <span class="time">{{ formatTime(m.createdAt) }}</span>
          </div>
          <div class="bubble">{{ m.content }}</div>
          <div v-if="m.chatType === 'private' && m.targetName" class="private-to">私聊对象：{{ m.targetName }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { bbGetArchive, bbGetArchiveChats, type BBArchiveSummary } from '../../../services/bbArchiveApi'
import BBAvatar from '../../../components/bigbrother/BBAvatar.vue'

const route = useRoute()
const archiveId = computed(() => String(route.params.archiveId || ''))
const archive = ref<BBArchiveSummary | null>(null)
const rooms = computed(() => archive.value?.rooms || [])
const messages = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const hasMore = ref(false)
const nextPage = ref(1)
const roomId = ref('')
const chatType = ref('')
const keyword = ref('')

const roomNameById = computed(() => new Map(rooms.value.map(r => [r.id, `${r.icon || '🏠'} ${r.name || r.id}`])))

function typeLabel(m: any) {
  if (m.chatType === 'private') return '私聊'
  if (m.chatType === 'room') return roomNameById.value.get(m.roomId) || '房间聊天'
  return '公共聊天'
}

function formatTime(value: string) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

async function load(reset = false) {
  if (loading.value) return
  loading.value = true
  try {
    const page = reset ? 1 : nextPage.value
    const res = await bbGetArchiveChats(archiveId.value, {
      roomId: roomId.value || undefined,
      chatType: chatType.value || undefined,
      keyword: keyword.value.trim() || undefined,
      page,
      pageSize: 100
    })
    total.value = res.total
    if (reset) messages.value = res.messages
    else messages.value = [...res.messages, ...messages.value]
    nextPage.value = page + 1
    hasMore.value = messages.value.length < res.total
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  await load(false)
}

async function reload() {
  nextPage.value = 1
  hasMore.value = false
  await load(true)
}

async function init() {
  try { archive.value = await bbGetArchive(archiveId.value) } catch {}
  await reload()
}

watch(archiveId, init)
onMounted(init)
</script>

<style scoped>
.archive-chats { display: flex; flex-direction: column; gap: 14px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.page-head h1 { margin: 0 0 6px; font-size: 22px; color: #f2ecff; }
.page-head p { margin: 0; font-size: 13px; color: #8f83b8; }
.total-count { font-size: 13px; color: #b3a6d6; }
.filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.bb-input, .bb-select {
  background: rgba(16, 10, 34, 0.7); border: 1px solid rgba(179, 155, 255, 0.28);
  color: #ece7fb; border-radius: 8px; padding: 8px 12px; font-size: 13px; outline: none;
  font-family: inherit; min-width: 150px;
}
.bb-input:focus, .bb-select:focus { border-color: #b39bff; }
.bb-select option { background: #1b1130; }
.bb-btn {
  background: transparent; border: 1px solid #b39bff44; color: #b39bff;
  padding: 8px 14px; border-radius: 8px; cursor: pointer; font-size: 13px;
}
.bb-btn:hover { background: #b39bff22; }
.chat-panel {
  padding: 16px; border-radius: 14px; background: rgba(30, 18, 54, 0.7);
  border: 1px solid rgba(179, 155, 255, 0.16); max-height: 72vh; overflow-y: auto;
}
.load-more {
  display: block; width: 100%; margin-bottom: 12px; padding: 9px;
  background: rgba(179, 155, 255, 0.08); border: 1px dashed rgba(179, 155, 255, 0.3);
  color: #b39bff; border-radius: 8px; cursor: pointer; font-size: 12px;
}
.empty { color: #8f83b8; text-align: center; padding: 30px; font-size: 14px; }
.msg-row { display: flex; gap: 10px; padding: 8px 4px; }
.msg-main { flex: 1; min-width: 0; }
.msg-meta { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; font-size: 12px; }
.sender { color: #d9c8ff; font-weight: 600; }
.admin-tag { font-size: 10px; color: #ff6b8a; border: 1px solid #ff6b8a55; padding: 0 5px; border-radius: 4px; }
.type-tag { font-size: 10px; color: #9fd8ff; background: rgba(99, 199, 255, 0.1); padding: 1px 6px; border-radius: 999px; }
.time { color: #6b5f92; font-variant-numeric: tabular-nums; }
.bubble {
  margin-top: 5px; padding: 8px 12px; border-radius: 9px; display: inline-block; max-width: 100%;
  background: rgba(255, 255, 255, 0.05); color: #ece7fb; font-size: 13px; line-height: 1.55;
  word-break: break-word; white-space: pre-wrap;
}
.private-to { margin-top: 4px; font-size: 11px; color: #ff9ab0; }
</style>
