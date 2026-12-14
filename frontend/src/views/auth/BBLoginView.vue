<template>
  <div class="login-page">
    <main class="wb-auth">
      <div class="auth-brand"><BBIcon name="camera" /> <span>萌学园</span></div>

      <header class="login-panel-head">
        <h1 class="panel-title">{{ historyMode ? '历史赛季登录' : '选手登录' }}</h1>
        <p v-if="historyMode" class="panel-sub">查看已归档赛季的比赛、聊天与复盘</p>
      </header>

      <div v-if="error" class="alert err" role="alert">{{ error }}</div>
      <div v-if="success" class="alert ok" role="status">{{ success }}</div>

      <form class="form" @submit.prevent="handleLogin">
        <div v-if="historyMode" class="login-input">
          <label for="login-archive">历史赛季</label>
          <div class="field">
            <BBIcon class="field-icon" name="archive" />
            <select id="login-archive" v-model="selectedArchiveId" :disabled="isLoading || isCooldown">
              <option value="">选择要进入的历史赛季…</option>
              <option v-for="a in archives" :key="a.id" :value="a.id">
                {{ a.name }}{{ a.championName ? ' · 冠军 ' + a.championName : '' }}
              </option>
            </select>
          </div>
          <p v-if="!archivesLoading && !error && !archives.length" class="archive-empty">暂无可登录的历史赛季，请联系管理员先将已结束的赛季归档。</p>
        </div>
        <div class="login-input">
          <label for="login-username">用户名</label>
          <div class="field">
            <BBIcon class="field-icon" name="user" />
            <input id="login-username" v-model="username" autocomplete="username" :disabled="isLoading || isCooldown" />
          </div>
        </div>

        <div class="login-input">
          <label for="login-password">密码</label>
          <div class="field">
            <BBIcon class="field-icon" name="lock" />
            <input id="login-password" :type="showPwd ? 'text' : 'password'" v-model="password"
              autocomplete="current-password" :disabled="isLoading || isCooldown" />
            <button type="button" class="eye" @click="showPwd = !showPwd" :aria-label="showPwd ? '隐藏密码' : '显示密码'">
              <BBIcon :name="showPwd ? 'eye-off' : 'eye'" />
            </button>
          </div>
        </div>

        <div class="row-between">
          <label class="remember">
            <input type="checkbox" v-model="rememberMe" />
            <span>记住我</span>
          </label>
        </div>

        <button type="submit" class="submit" :disabled="isLoading || isCooldown">
          <span>{{ isLoading ? '登录中…' : isCooldown ? `请等待 ${cooldownLeft}s` : historyMode ? '进入历史赛季' : '登录' }}</span>
          <BBIcon class="auth-end-icon" name="arrow" />
        </button>
      </form>

      <button type="button" class="admin-btn" @click="goAdminLogin">
        <BBIcon name="shield" />
        <span>管理员登录</span>
        <BBIcon class="auth-end-icon" name="chevron" />
      </button>

      <button v-if="!historyMode" type="button" class="admin-btn history-btn" @click="switchToHistory">
        <BBIcon name="archive" />
        <span>历史赛季选手登录</span>
        <BBIcon class="auth-end-icon" name="chevron" />
      </button>
      <button v-else type="button" class="admin-btn" @click="switchToCurrent">
        <BBIcon class="auth-back-icon" name="chevron" />
        <span>返回当前赛季登录</span>
      </button>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useBbAuthStore } from '../../stores/bbAuthStore'
import { useRouter, useRoute } from 'vue-router'
import { bbGetHistoryArchivesPublic, type BBArchiveSummary } from '../../services/bbArchiveApi'

const authStore = useBbAuthStore()
const router = useRouter()
const route = useRoute()

const SAVED_KEY = 'bigbrother_saved_player'
const SAVED_HISTORY_KEY = 'bigbrother_saved_history_player'
const COOLDOWN_KEY = 'bigbrother_login_cooldown_until'
const COOLDOWN_MS = 5000

const historyMode = ref(false)
const archives = ref<BBArchiveSummary[]>([])
const archivesLoading = ref(false)
const selectedArchiveId = ref('')

const username = ref('')
const password = ref('')
const rememberMe = ref(true)
const showPwd = ref(false)
const isLoading = ref(false)
const error = ref('')
const success = ref('')
const cooldownLeft = ref(0)
const isCooldown = computed(() => cooldownLeft.value > 0)

let cooldownUntil = 0
let cooldownTimer: number | undefined

function updateCooldown() {
  cooldownLeft.value = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
  if (cooldownLeft.value === 0) {
    cooldownUntil = 0
    if (cooldownTimer) { window.clearInterval(cooldownTimer); cooldownTimer = undefined }
    try { localStorage.removeItem(COOLDOWN_KEY) } catch {}
  } else if (error.value.startsWith('密码错误')) {
    error.value = `密码错误，请 ${cooldownLeft.value} 秒后再试`
  }
}

function startCooldown() {
  cooldownUntil = Date.now() + COOLDOWN_MS
  try { localStorage.setItem(COOLDOWN_KEY, String(cooldownUntil)) } catch {}
  updateCooldown()
  if (!cooldownTimer) cooldownTimer = window.setInterval(updateCooldown, 200)
}

function restoreCooldown() {
  try {
    const until = Number(localStorage.getItem(COOLDOWN_KEY) || 0)
    if (until > Date.now()) {
      cooldownUntil = until
      updateCooldown()
      cooldownTimer = window.setInterval(updateCooldown, 200)
    } else {
      localStorage.removeItem(COOLDOWN_KEY)
    }
  } catch {}
}

function savedKey() {
  return historyMode.value ? SAVED_HISTORY_KEY : SAVED_KEY
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(savedKey())
    if (!raw) return null
    return JSON.parse(raw) as { username: string; password: string; remember: boolean; archiveId?: string }
  } catch { return null }
}

function applySaved() {
  const saved = loadSaved()
  if (!saved) {
    if (historyMode.value) selectedArchiveId.value = ''
    return
  }
  username.value = saved.username || ''
  rememberMe.value = saved.remember !== false
  password.value = saved.password || ''
  if (historyMode.value && saved.archiveId) selectedArchiveId.value = saved.archiveId
}

function saveSaved() {
  try {
    if (rememberMe.value && username.value.trim()) {
      localStorage.setItem(savedKey(), JSON.stringify({
        username: username.value.trim(),
        password: password.value,
        remember: true,
        archiveId: historyMode.value ? selectedArchiveId.value : ''
      }))
    } else {
      localStorage.removeItem(savedKey())
    }
  } catch {}
}

function switchToHistory() {
  historyMode.value = true
  error.value = ''
  success.value = ''
  applySaved()
  if (!archives.value.length) loadArchives()
}

function switchToCurrent() {
  historyMode.value = false
  error.value = ''
  success.value = ''
  applySaved()
}

async function loadArchives() {
  archivesLoading.value = true
  try {
    archives.value = await bbGetHistoryArchivesPublic()
    if (historyMode.value) {
      if (selectedArchiveId.value && !archives.value.some(a => a.id === selectedArchiveId.value)) {
        selectedArchiveId.value = ''
      }
      if (!selectedArchiveId.value && archives.value.length) selectedArchiveId.value = archives.value[0].id
    }
  } catch {
    if (historyMode.value) error.value = '无法加载历史赛季，请稍后重试'
  } finally {
    archivesLoading.value = false
  }
}

function goAdminLogin() {
  router.push('/games/bigbrother/admin/login')
}

async function handleLogin() {
  if (isCooldown.value) {
    error.value = `密码错误，请 ${cooldownLeft.value} 秒后再试`
    success.value = ''
    return
  }
  if (historyMode.value && !selectedArchiveId.value) {
    error.value = '请选择要进入的历史赛季'
    success.value = ''
    return
  }
  if (!username.value.trim() || !password.value) {
    error.value = '请输入账号和密码'
    success.value = ''
    return
  }
  isLoading.value = true
  error.value = ''
  success.value = ''
  try {
    if (historyMode.value) {
      const result = await authStore.historyLogin(selectedArchiveId.value, username.value.trim(), password.value)
      if (!result.user?.historyMode) {
        error.value = '历史赛季登录失败'
        return
      }
      saveSaved()
      success.value = '登录成功，正在进入历史赛季...'
      await new Promise((resolve) => setTimeout(resolve, 400))
      await router.replace(`/games/bigbrother/archive/${selectedArchiveId.value}/home`)
      return
    }

    const result = await authStore.loginUser(username.value.trim(), password.value)
    if (!result.user || result.user.role !== 'houseguest') {
      error.value = '请使用选手账号登录（管理员请走管理员入口）'
      return
    }
    saveSaved()
    success.value = '登录成功，正在进入...'
    await new Promise((resolve) => setTimeout(resolve, 400))
    await router.replace((route.query.redirect as string) || '/games/bigbrother/player/home')
  } catch (err: any) {
    if (err?.status === 401) {
      startCooldown()
      error.value = `密码错误，请 ${cooldownLeft.value} 秒后再试`
    } else {
      error.value = err instanceof TypeError ? '无法连接，请稍后重试' : err.message || '登录失败，请稍后重试'
    }
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  restoreCooldown()
  loadArchives()
  applySaved()
})

onBeforeUnmount(() => {
  if (cooldownTimer) window.clearInterval(cooldownTimer)
})
</script>
