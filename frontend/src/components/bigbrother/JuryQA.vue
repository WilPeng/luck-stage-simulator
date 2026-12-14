<template>
  <div
    ref="rootEl"
    class="jury-chat"
    :class="{ large: !!large }"
    :style="chatHeight != null ? { height: chatHeight + 'px' } : undefined"
  >
    <div class="jc-head">
      <div>
        <div class="jc-title"><BBIcon name="mic" /> 陪审团问答室</div>
        <div class="jc-sub">冠军投票前，陪审团与决赛二人进行问答</div>
      </div>
      <div class="jc-phase-badge" :class="room.phase">{{ room.phaseName || phaseLabel }}</div>
    </div>

    <!-- 管理员控制台 -->
    <div v-if="isAdmin" class="jc-admin">
      <div class="jc-admin-row">
        <span class="jc-admin-label">环节</span>
        <div class="jc-phase-btns">
          <button
            v-for="p in PHASES"
            :key="p.id"
            class="jc-phase-btn"
            :class="{ active: room.phase === p.id }"
            @click="setPhase(p.id)"
          >{{ p.label }}</button>
        </div>
      </div>

      <div v-if="room.phase === 'qa'" class="jc-admin-row order-row">
        <span class="jc-admin-label">提问顺序</span>
        <div class="jc-order-list">
          <div
            v-for="(j, i) in orderDraft"
            :key="j.playerId"
            class="jc-order-item"
            :class="{ turn: room.currentTurn?.playerId === j.playerId }"
          >
            <span class="jc-order-idx">{{ i + 1 }}</span>
            <span class="jc-order-name">{{ j.name }}</span>
            <button class="jc-mini" :disabled="i === 0" @click="moveOrder(i, -1)">↑</button>
            <button class="jc-mini" :disabled="i === orderDraft.length - 1" @click="moveOrder(i, 1)">↓</button>
          </div>
          <span v-if="!orderDraft.length" class="jc-order-empty">暂无陪审团成员</span>
        </div>
        <div class="jc-order-actions">
          <button class="jc-mini save" @click="saveOrder">保存顺序</button>
          <button class="jc-mini" @click="nextTurn">下一位</button>
        </div>
      </div>
      <div v-if="room.phase === 'qa' && room.currentTurn" class="jc-turn-hint">
        当前轮到：<strong>{{ room.currentTurn.name }}</strong> 提问
      </div>
    </div>

    <!-- 陪审团提问顺序（所有玩家可见） -->
    <div v-if="!isAdmin && room.phase === 'qa'" class="jc-public-order">
      <div class="jc-public-order-head">
        <span class="jc-public-order-title">陪审团提问顺序</span>
        <span v-if="room.currentTurn" class="jc-public-order-turn">
          当前轮到：<strong>{{ room.currentTurn.name }}</strong>
        </span>
      </div>
      <div class="jc-public-order-list">
        <span
          v-for="(j, i) in room.juryOrder"
          :key="j.playerId"
          class="jc-order-chip"
          :class="{ turn: room.currentTurn?.playerId === j.playerId, mine: j.playerId === myId }"
        >
          <span class="jc-order-chip-no">{{ i + 1 }}</span>
          <span class="jc-order-chip-name">{{ j.name }}</span>
        </span>
        <span v-if="!room.juryOrder.length" class="jc-order-empty">暂无陪审团成员</span>
      </div>
      <div v-if="isJury" class="jc-public-order-note">
        <template v-if="isMyTurn">
          轮到你提问，可以连续提多个问题；问完后点击下方「下一位」。
          <button class="jc-next-turn" @click="nextTurn">下一位</button>
        </template>
        <template v-else-if="room.currentTurn">
          请等待 {{ room.currentTurn.name }} 提问结束后再轮到你。
        </template>
      </div>
    </div>

    <!-- 消息区 -->
    <div ref="messagesEl" class="jc-messages">
      <div v-if="!room.messages.length" class="jc-empty">
        <span class="jc-empty-icon"><BBIcon name="chat" /></span>
        <span>{{ emptyHint }}</span>
      </div>

      <div v-for="m in room.messages" :key="m.id" class="jc-msg-wrap">
        <!-- 管理员消息 -->
        <div v-if="m.senderRole === 'admin'" class="jc-admin-msg">
          <span class="jc-admin-msg-tag">管理员</span>
          <span class="jc-admin-msg-text">{{ m.content }}</span>
        </div>

        <!-- 其他消息：自己右侧，他人左侧；F2 发言高亮 -->
        <div v-else class="jc-row" :class="isMine(m) ? 'right' : 'left'">
          <BBAvatar v-if="!isMine(m)" :name="m.senderName" size="sm" />
          <div
            class="jc-bubble"
            :class="[
              isMine(m) ? 'mine' : 'other',
              m.senderRole === 'finalist' ? 'finalist' : 'jury',
              { answer: m.type === 'answer' }
            ]"
          >
            <div class="jc-meta">
              <span class="jc-name">{{ m.senderName }}</span>
              <span class="jc-role" :class="{ finalist: m.senderRole === 'finalist' }">
                {{ m.senderRole === 'finalist' ? (m.type === 'answer' ? '回答' : '决赛选手') : '陪审团' }}
              </span>
              <span class="jc-time">{{ fmt(m.createdAt) }}</span>
            </div>
            <!-- 回答引用 -->
            <div v-if="m.type === 'answer' && m.replyToContent" class="jc-quote">
              <div class="jc-quote-head">引用 {{ m.replyToName }}</div>
              <div class="jc-quote-body">{{ m.replyToContent }}</div>
            </div>
            <div class="jc-text">{{ m.content }}</div>
            <div v-if="m.senderRole !== 'finalist' && isFinalist && room.phase === 'qa'" class="jc-answer-row">
              <button class="jc-answer-btn" @click="startReply(m)">回答</button>
            </div>
          </div>
          <BBAvatar v-if="isMine(m)" :name="m.senderName" size="sm" />
        </div>
      </div>
    </div>

    <!-- 输入区 -->
    <div class="jc-composer">
      <div v-if="replyTarget" class="jc-reply-preview">
        <div class="jc-reply-head">
          <span>引用 {{ replyTarget.senderName }} 的提问</span>
          <button class="jc-reply-x" @click="replyTarget = null">×</button>
        </div>
        <div class="jc-reply-text">{{ replyTarget.content }}</div>
      </div>
      <div class="jc-input-row">
        <input
          ref="inputEl"
          v-model="draft"
          class="jc-input"
          :placeholder="placeholder"
          :disabled="!canSend"
          @keyup.enter="send"
        />
        <button class="jc-send" :disabled="!canSend || !draft.trim() || sending" @click="send">
          {{ sending ? '发送中…' : sendLabel }}
        </button>
      </div>
      <div v-if="hint" class="jc-hint">{{ hint }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import {
  bbGetJuryQA, bbSendJuryQAMessage, bbAnswerJuryQuestion,
  bbSetJuryQAPhase, bbSetJuryQAOrder, bbNextJuryQATurn
} from '../../services/bbApi'
import { useBbRefresh } from '../../composables/useBbRefresh'
import { useBbAuthStore } from '../../stores/bbAuthStore'
import BBAvatar from './BBAvatar.vue'

type Phase = 'opening' | 'qa' | 'closing'
interface JuryOrderItem { playerId: string; name: string }

const props = defineProps<{ isJury?: boolean; isFinalist?: boolean; isAdmin?: boolean; large?: boolean }>()

const PHASES: { id: Phase; label: string }[] = [
  { id: 'opening', label: '① 决赛开场发言' },
  { id: 'qa', label: '② 陪审团轮流提问' },
  { id: 'closing', label: '③ 决赛总结发言' }
]

const authStore = useBbAuthStore()
const myId = computed(() => authStore.currentUser?.id || '')

const room = ref<{
  roundId: string
  phase: Phase
  phaseName: string
  juryOrder: JuryOrderItem[]
  turnIndex: number
  currentTurn: JuryOrderItem | null
  messages: any[]
}>({
  roundId: '',
  phase: 'opening',
  phaseName: '决赛开场发言',
  juryOrder: [],
  turnIndex: 0,
  currentTurn: null,
  messages: []
})

const draft = ref('')
const sending = ref(false)
const replyTarget = ref<any | null>(null)
const messagesEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const rootEl = ref<HTMLElement | null>(null)
const chatHeight = ref<number | null>(null)

// 选手端：让问答室输入框底部正好落在可视窗口底部
function updateHeight() {
  if (!props.large) { chatHeight.value = null; return }
  const el = rootEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  // 抵消内部滚动容器（.bb-main）的滚动偏移，保证高度按页面初始位置计算
  const scrollParent = el.closest('.bb-main') as HTMLElement | null
  const scrollTop = scrollParent ? scrollParent.scrollTop : (window.scrollY || 0)
  const viewportH = window.visualViewport?.height || window.innerHeight
  chatHeight.value = Math.max(360, Math.floor(viewportH - rect.top - scrollTop))
}

function onResize() {
  updateHeight()
}

const orderDraft = ref<JuryOrderItem[]>([])
const orderDirty = ref(false)

const phaseLabel = computed(() => PHASES.find(p => p.id === room.value.phase)?.label || '')

const isMyTurn = computed(() => {
  if (!props.isJury) return false
  const cur = room.value.currentTurn
  return !!cur && cur.playerId === myId.value
})

const canSend = computed(() => {
  if (props.isAdmin) return true
  if (room.value.phase === 'opening' || room.value.phase === 'closing') {
    return !!props.isFinalist
  }
  // qa
  if (props.isFinalist) return true
  if (props.isJury) return isMyTurn.value
  return false
})

const sendLabel = computed(() => {
  if (replyTarget.value) return '回答'
  if (props.isJury) return '提问'
  return '发送'
})

const placeholder = computed(() => {
  if (props.isAdmin) return '以管理员身份发言（可选）…'
  if (room.value.phase === 'opening' || room.value.phase === 'closing') {
    return props.isFinalist ? '输入你的发言…' : '本环节仅决赛二人发言'
  }
  if (props.isFinalist) {
    return replyTarget.value ? '输入你的回答…' : '主动发言，或点击某条提问旁的「回答」…'
  }
  if (props.isJury) {
    return isMyTurn.value ? '轮到你提问…' : '等待轮到你提问'
  }
  return '只有决赛二人和陪审团可以发言'
})

const hint = computed(() => {
  if (props.isAdmin) return ''
  if (room.value.phase === 'opening') return '第一阶段：两名 F2 分别发言，陪审团暂不能发言'
  if (room.value.phase === 'closing') return '第三阶段：两名 F2 分别总结发言，陪审团暂不能发言'
  if (props.isJury) {
    if (isMyTurn.value) return '轮到你提问，可以连续提多个问题；问完后点击上方「下一位」'
    return room.value.currentTurn ? `当前轮到 ${room.value.currentTurn.name} 提问` : '等待陪审团提问'
  }
  return ''
})

const emptyHint = computed(() => {
  if (room.value.phase === 'opening') return '等待决赛二人开场发言'
  if (room.value.phase === 'closing') return '等待决赛二人总结发言'
  return '暂无消息，陪审团可以按顺序开始提问'
})

function isMine(m: any): boolean {
  return !!m && !!myId.value && m.senderId === myId.value
}

function fmt(t: string) {
  if (!t) return ''
  const d = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function scrollToBottom() {
  await nextTick()
  const el = messagesEl.value
  if (el) el.scrollTop = el.scrollHeight
}

async function load() {
  try {
    const res: any = await bbGetJuryQA()
    const el = messagesEl.value
    const nearBottom = !el || el.scrollHeight - el.clientHeight - el.scrollTop <= 32
    room.value = {
      roundId: res?.roundId || '',
      phase: res?.phase || 'opening',
      phaseName: res?.phaseName || '',
      juryOrder: res?.juryOrder || [],
      turnIndex: res?.turnIndex || 0,
      currentTurn: res?.currentTurn || null,
      messages: res?.messages || []
    }
    if (!orderDirty.value) orderDraft.value = [...(res?.juryOrder || [])]
    if (nearBottom) await scrollToBottom()
  } catch {}
}

function startReply(m: any) {
  if (!props.isFinalist || room.value.phase !== 'qa') return
  replyTarget.value = m
  nextTick(() => inputEl.value?.focus())
}

async function send() {
  const text = draft.value.trim()
  if (!text || sending.value || !canSend.value) return
  sending.value = true
  try {
    if (replyTarget.value && props.isFinalist) {
      await bbAnswerJuryQuestion(replyTarget.value.id, text)
      replyTarget.value = null
    } else {
      await bbSendJuryQAMessage(text)
    }
    draft.value = ''
    await load()
  } catch (e: any) {
    alert(e?.message || '发送失败')
  } finally {
    sending.value = false
  }
}

async function setPhase(phase: Phase) {
  try {
    await bbSetJuryQAPhase(phase)
    replyTarget.value = null
    orderDirty.value = false
    await load()
  } catch (e: any) {
    alert(e?.message || '切换环节失败')
  }
}

function moveOrder(idx: number, dir: number) {
  const j = idx + dir
  if (j < 0 || j >= orderDraft.value.length) return
  const arr = [...orderDraft.value]
  const tmp = arr[idx]
  arr[idx] = arr[j]
  arr[j] = tmp
  orderDraft.value = arr
  orderDirty.value = true
}

async function saveOrder() {
  try {
    await bbSetJuryQAOrder(orderDraft.value.map(j => j.playerId))
    orderDirty.value = false
    await load()
  } catch (e: any) {
    alert(e?.message || '保存顺序失败')
  }
}

async function nextTurn() {
  try {
    await bbNextJuryQATurn()
    await load()
  } catch (e: any) {
    alert(e?.message || '轮转失败')
  }
}

useBbRefresh(load,
  '/jury-qa', '/season/endgame/reset', '/season/reset'
)
onMounted(async () => {
  await nextTick()
  updateHeight()
  window.addEventListener('resize', onResize)
  window.visualViewport?.addEventListener('resize', onResize)
  await load()
})
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  window.visualViewport?.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.jury-chat {
  display: flex;
  flex-direction: column;
  background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule);
  border-radius: 0;
  margin-bottom: 18px;
  overflow: hidden;
  min-height: 360px;
}
.jc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper);
}
.jc-title { font-size: 16px; font-weight: 700; color: var(--e-ink-muted); }
.jc-sub { font-size: 12px; color: var(--e-ink-muted); margin-top: 2px; }
.jc-phase-badge {
  font-size: 12px; padding: 4px 12px; border-radius: 0;
  background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-muted); white-space: nowrap;
}
.jc-phase-badge.opening { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.jc-phase-badge.qa { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.jc-phase-badge.closing { background: var(--e-ink-paper-tint); border-color: var(--e-ink-rule); color: var(--e-ink-text); }

/* 选手端放大：高度由 JS 撑满到可视窗口底部 */
.jury-chat.large { min-height: 0; }
.jury-chat.large .jc-messages { flex: 1 1 auto; min-height: 0; max-height: none; padding: 20px; }
.jury-chat.large .jc-bubble { max-width: 82%; }
.jury-chat.large .jc-text { font-size: 15px; }
.jury-chat.large .jc-input { font-size: 15px; padding: 12px 16px; }
.jury-chat.large .jc-send { padding: 12px 26px; font-size: 15px; }

/* 选手端可见的陪审提问顺序 */
.jc-public-order {
  padding: 10px 16px;
  border-bottom: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.jc-public-order-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.jc-public-order-title { font-size: 12px; color: var(--e-ink-muted); font-weight: 600; }
.jc-public-order-turn { font-size: 12px; color: var(--e-ink-muted); }
.jc-public-order-turn strong { color: var(--e-ink-text); }
.jc-public-order-list { display: flex; flex-wrap: wrap; gap: 6px; }
.jc-order-chip {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 12px; color: var(--e-ink-text); background: var(--e-ink-paper-tint);
  border: 1px solid var(--e-ink-rule-soft); border-radius: 0; padding: 3px 10px;
}
.jc-order-chip.turn { color: var(--e-ink-muted); border-color: var(--e-ink-rule); background: var(--e-ink-panel); font-weight: 700; }
.jc-order-chip-no { color: var(--e-ink-muted); font-size: 11px; }
.jc-order-chip.turn .jc-order-chip-no { color: var(--e-ink-muted); }
.jc-order-chip-name { white-space: nowrap; }
.jc-public-order-note { font-size: 11px; color: var(--e-ink-muted); display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.jc-next-turn {
  padding: 3px 12px; border-radius: 0; cursor: pointer; font-size: 11px;
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); color: var(--e-ink-muted);
}
.jc-next-turn:hover { background: var(--e-ink-panel); }

/* 管理员控制台 */
.jc-admin {
  padding: 12px 16px;
  border-bottom: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-paper);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.jc-admin-row { display: flex; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.jc-admin-label { font-size: 12px; color: var(--e-ink-muted); min-width: 56px; padding-top: 4px; }
.jc-phase-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.jc-phase-btn {
  padding: 4px 12px; border-radius: 0; cursor: pointer; font-size: 12px;
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
}
.jc-phase-btn.active { border-color: var(--e-ink-text); color: var(--e-ink-muted); background: var(--e-ink-panel); }
.jc-order-list { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 200px; }
.jc-order-item {
  display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--e-ink-text);
  padding: 3px 8px; border-radius: 0; background: var(--e-ink-paper-tint);
}
.jc-order-item.turn { background: var(--e-ink-panel); color: var(--e-ink-text); }
.jc-order-idx { width: 16px; color: var(--e-ink-muted); }
.jc-order-name { flex: 1; }
.jc-order-empty { font-size: 12px; color: var(--e-ink-muted); }
.jc-order-actions { display: flex; gap: 6px; }
.jc-mini {
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
  border-radius: 0; cursor: pointer; padding: 2px 8px; font-size: 11px;
}
.jc-mini:disabled { opacity: 0.3; cursor: not-allowed; }
.jc-mini.save { border-color: var(--e-ink-rule); color: var(--e-ink-muted); }
.jc-turn-hint { font-size: 12px; color: var(--e-ink-muted); }
.jc-turn-hint strong { color: var(--e-ink-text); }

/* 消息区 */
.jc-messages {
  flex: 1;
  max-height: 420px;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.jc-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 8px; color: var(--e-ink-muted); font-size: 13px; padding: 48px 0;
}
.jc-empty-icon { font-size: 28px; }
.jc-msg-wrap { display: flex; flex-direction: column; }
.jc-row { display: flex; align-items: flex-end; gap: 8px; }
.jc-row.left { justify-content: flex-start; }
.jc-row.right { justify-content: flex-end; }
.jc-bubble {
  max-width: 78%;
  padding: 10px 14px;
  border-radius: 0;
  border: 1px solid var(--e-ink-rule-soft);
  background: var(--e-ink-panel);
}
.jc-bubble.jury { border-color: var(--e-ink-rule); }
.jc-bubble.other { border-bottom-left-radius: 4px; }
.jc-bubble.mine { border-bottom-right-radius: 4px; }
/* F2 发言高亮 */
.jc-bubble.finalist {
  background: var(--e-ink-panel);
  border-color: var(--e-ink-rule);
}
.jc-bubble.finalist .jc-name { color: var(--e-ink-text); }
.jc-bubble.finalist .jc-role.finalist { color: var(--e-ink-text); background: var(--e-ink-panel); }
.jc-meta { display: flex; align-items: center; gap: 6px; font-size: 11px; margin-bottom: 4px; }
.jc-name { color: var(--e-ink-text); font-weight: 600; }
.jc-role { color: var(--e-ink-muted); background: var(--e-ink-paper-tint); border-radius: 0; padding: 0 6px; }
.jc-role.finalist { color: var(--e-ink-text); background: var(--e-ink-paper-tint); }
.jc-time { color: var(--e-ink-muted); margin-left: auto; }
.jc-text { font-size: 14px; line-height: 1.55; color: var(--e-ink-text); white-space: pre-wrap; word-break: break-word; }
.jc-quote {
  margin-bottom: 8px; padding: 8px 10px; border-radius: 0;
  background: var(--e-ink-paper); border-left: 3px solid var(--e-ink-rule);
}
.jc-quote-head { font-size: 11px; color: var(--e-ink-text); margin-bottom: 2px; }
.jc-quote-body { font-size: 12px; color: var(--e-ink-muted); white-space: pre-wrap; word-break: break-word; }
.jc-answer-row { display: flex; justify-content: flex-end; margin-top: 8px; }
.jc-answer-btn {
  padding: 3px 12px; border-radius: 0; cursor: pointer; font-size: 11px;
  background: var(--e-ink-paper-tint); border: 1px solid var(--e-ink-rule); color: var(--e-ink-text);
}
.jc-answer-btn:hover { background: var(--e-ink-panel); }

.jc-admin-msg {
  align-self: center; max-width: 80%; text-align: center;
  font-size: 12px; color: var(--e-ink-muted); background: var(--e-ink-paper-tint);
  border: 1px dashed var(--e-ink-rule-soft); border-radius: 0; padding: 6px 12px;
}
.jc-admin-msg-tag { color: var(--e-ink-text); font-weight: 600; margin-right: 6px; }

/* 输入区 */
.jc-composer { border-top: 1px solid var(--e-ink-rule-soft); padding: 12px 14px; background: var(--e-ink-paper); }
.jc-reply-preview {
  margin-bottom: 8px; padding: 8px 10px; border-radius: 0;
  background: var(--e-ink-paper); border: 1px solid var(--e-ink-rule);
}
.jc-reply-head { display: flex; align-items: center; justify-content: space-between; font-size: 11px; color: var(--e-ink-text); }
.jc-reply-x { background: none; border: none; color: var(--e-ink-muted); cursor: pointer; font-size: 14px; }
.jc-reply-text { font-size: 12px; color: var(--e-ink-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.jc-input-row { display: flex; gap: 8px; }
.jc-input {
  flex: 1; padding: 10px 14px; background: var(--e-ink-paper);
  border: 1px solid var(--e-ink-rule); border-radius: 0; color: var(--e-ink-text);
  font-size: 14px; outline: none;
}
.jc-input:focus { border-color: var(--e-ink-text); }
.jc-input:disabled { opacity: 0.5; }
.jc-send {
  padding: 10px 22px; border-radius: 0; cursor: pointer; font-size: 14px;
  background: var(--e-ink-panel); border: 1px solid var(--e-ink-rule); color: var(--e-ink-muted);
}
.jc-send:hover:not(:disabled) { background: var(--e-ink-panel); }
.jc-send:disabled { opacity: 0.4; cursor: not-allowed; }
.jc-hint { font-size: 11px; color: var(--e-ink-muted); margin-top: 8px; }
</style>
