<template>
  <div class="login-page">
    <!-- 背景：星云 / 光晕 / 城堡剪影 -->
    <div class="bg-layer" aria-hidden="true">
      <div class="glow glow-a"></div>
      <div class="glow glow-b"></div>
      <div class="glow glow-c"></div>
      <div class="stars"></div>
      <svg class="castle" viewBox="0 0 1400 620" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="castleGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#170d2c" />
            <stop offset="100%" stop-color="#0a0616" />
          </linearGradient>
        </defs>
        <g fill="url(#castleGrad)">
          <path d="M40 620 V330 h34 v-52 l18-46 18 46 v52 h34 V300 h34 V620 Z" />
          <path d="M190 620 V250 h40 v-60 l22-70 22 70 v60 h46 V238 h34 v-70 l26-80 26 80 v70 h40 V250 h44 V620 Z" />
          <path d="M520 620 V300 h32 v-46 l20-64 20 64 v46 h36 v70 h30 V270 l22-70 22 70 v120 h34 V620 Z" />
          <path d="M790 620 V320 h30 v-44 l20-58 20 58 v44 h34 V262 h34 v-64 l22-74 22 74 v64 h40 V320 h30 V620 Z" />
          <path d="M1030 620 V340 h30 v-48 l20-58 20 58 v48 h34 v60 h30 V300 l20-60 20 60 v80 h34 V620 Z" />
          <path d="M1240 620 V360 h30 v-42 l18-50 18 50 v42 h34 V620 Z" />
        </g>
        <g fill="#0a0616" opacity="0.95">
          <path d="M0 620 V560 h1400 v60 Z" />
        </g>
      </svg>
      <div class="fog"></div>
    </div>

    <div class="login-wrap wb-auth">
      <!-- 左侧主视觉 -->
      <section class="hero">
        <div class="hero-emblem">
          <svg viewBox="0 0 80 80" class="emblem-svg">
            <defs>
              <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#f6e7b0" />
                <stop offset="100%" stop-color="#c9a24f" />
              </linearGradient>
            </defs>
            <path d="M40 5 L70 17 V38 C70 56 56 68 40 75 C24 68 10 56 10 38 V17 Z"
              fill="none" stroke="url(#goldGrad)" stroke-width="2.2" />
            <path d="M40 20 l5.2 12.4 13.4 1.3 -10.1 9 3 13.2 -11.5-6.9 -11.5 6.9 3-13.2 -10.1-9 13.4-1.3 Z"
              fill="url(#goldGrad)" />
          </svg>
        </div>
        <h1 class="hero-title">萌学园</h1>
        <div class="hero-latin"><span class="ln"></span>MENG&nbsp;·&nbsp;XUE&nbsp;·&nbsp;YUAN<span class="ln"></span></div>
        <div class="hero-tag">魔法 · 校园 · 冒险</div>
        <div class="hero-sigils">
          <span class="sigil s-purple"></span>
          <span class="sigil s-blue"></span>
          <span class="sigil s-green"></span>
          <span class="sigil s-red"></span>
          <span class="sigil s-cyan"></span>
        </div>
      </section>

      <!-- 右侧登录卡 -->
      <section class="panel-wrap">
        <div class="panel">
          <header class="login-panel-head">
            <h2 class="panel-title">{{ historyMode ? '历史赛季登录' : '选手登录' }}</h2>
            <p v-if="historyMode" class="panel-sub">查看已归档赛季的比赛、聊天与复盘</p>
          </header>

          <div v-if="error" class="alert err" role="alert">{{ error }}</div>
          <div v-if="success" class="alert ok" role="status">{{ success }}</div>

          <form class="form" @submit.prevent="handleLogin">
            <div v-if="historyMode" class="login-input">
              <label for="login-archive">历史赛季</label>
              <div class="field">
                <span class="field-icon">🗂️</span>
                <select id="login-archive" v-model="selectedArchiveId" :disabled="isLoading || isCooldown">
                  <option value="">选择要进入的历史赛季…</option>
                  <option v-for="a in archives" :key="a.id" :value="a.id">
                    {{ a.name }}{{ a.championName ? ' · 冠军 ' + a.championName : '' }}
                  </option>
                </select>
              </div>
              <p v-if="!archivesLoading && !archives.length" class="archive-empty">暂无可登录的历史赛季，请联系管理员先将已结束的赛季归档。</p>
            </div>
            <div class="login-input">
              <label for="login-username">账号 / 用户名</label>
              <div class="field">
                <span class="field-icon">
                  <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2.2-7 5v1h14v-1c0-2.8-3-5-7-5Z"/></svg>
                </span>
                <input id="login-username" v-model="username" placeholder="账号 / 用户名" autocomplete="username" :disabled="isLoading || isCooldown" />
              </div>
            </div>

            <div class="login-input">
              <label for="login-password">密码</label>
              <div class="field">
                <span class="field-icon">
                  <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12 2a4 4 0 0 0-4 4v3H6v13h12V9h-2V6a4 4 0 0 0-4-4Zm-2 7V6a2 2 0 1 1 4 0v3h-4Z"/></svg>
                </span>
                <input id="login-password" :type="showPwd ? 'text' : 'password'" v-model="password" placeholder="登录密码"
                  autocomplete="current-password" :disabled="isLoading || isCooldown" />
                <button type="button" class="eye" @click="showPwd = !showPwd" :aria-label="showPwd ? '隐藏密码' : '显示密码'">
                  <svg v-if="!showPwd" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7Zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/></svg>
                  <svg v-else viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M3 3 21 21l-1.4 1.4L2 4.4 3.3 3ZM12 5c5 0 9 4.5 10 7a13 13 0 0 1-2.6 3.5l-2.2-2.2A5 5 0 0 0 9.8 7.9L7.5 5.6C8.8 5.2 10.3 5 12 5ZM4.6 8.5 6.8 10.7A5 5 0 0 0 13.3 17l1.9 1.9c-1 .3-2.1.4-3.2.4-5 0-9-4.5-10-7 .5-1.3 1.4-2.6 2.6-3.8Z"/></svg>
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
              <span>{{ isLoading ? '登录中…' : isCooldown ? `请等待 ${cooldownLeft}s` : historyMode ? '进入历史赛季' : '进入萌学园' }}</span>
              <span class="arrow">→</span>
            </button>
          </form>

          <button type="button" class="admin-btn" @click="goAdminLogin">
            <span class="admin-shield">🛡️</span>
            <span>管理员登录入口</span>
            <span class="chev">›</span>
          </button>

          <button v-if="!historyMode" type="button" class="admin-btn history-btn" @click="switchToHistory">
            <span class="admin-shield">🗂️</span>
            <span>历史赛季选手登录</span>
            <span class="chev">›</span>
          </button>
          <button v-else type="button" class="admin-btn" @click="switchToCurrent">
            <span class="chev left">‹</span>
            <span>返回当前赛季登录</span>
          </button>

          <div class="footer">© 萌学园 · 真人秀模拟系统</div>
        </div>
      </section>
    </div>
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
  } catch (e: any) {
    if (historyMode.value) error.value = e?.message || '加载历史赛季失败'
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
      error.value = err.message || '登录失败，请稍后重试'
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

<style scoped>
* { box-sizing: border-box; }

.login-page {
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
  overflow: hidden;
  color: #ece7fb;
  background:
    radial-gradient(1200px 620px at 72% 18%, rgba(96, 58, 160, 0.55) 0%, transparent 60%),
    radial-gradient(900px 520px at 18% 82%, rgba(64, 38, 128, 0.5) 0%, transparent 62%),
    linear-gradient(160deg, #1a0e31 0%, #271943 46%, #120a22 100%);
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif;
}

/* ===== 背景 ===== */
.bg-layer { position: absolute; inset: 0; pointer-events: none; }
.glow { position: absolute; border-radius: 50%; filter: blur(60px); }
.glow-a { width: 520px; height: 520px; top: -120px; right: 8%; background: radial-gradient(circle, rgba(150, 110, 255, 0.55), transparent 65%); }
.glow-b { width: 480px; height: 480px; bottom: -160px; left: 6%; background: radial-gradient(circle, rgba(90, 140, 255, 0.35), transparent 65%); }
.glow-c { width: 360px; height: 360px; top: 40%; left: 42%; background: radial-gradient(circle, rgba(190, 120, 255, 0.22), transparent 70%); }

.stars {
  position: absolute; inset: 0; opacity: 0.7;
  background-image:
    radial-gradient(1.5px 1.5px at 12% 22%, #fff 99%, transparent),
    radial-gradient(1.5px 1.5px at 28% 68%, #e9dcff 99%, transparent),
    radial-gradient(1px 1px at 46% 12%, #fff 99%, transparent),
    radial-gradient(1.5px 1.5px at 63% 44%, #fff 99%, transparent),
    radial-gradient(1px 1px at 78% 18%, #dcd0ff 99%, transparent),
    radial-gradient(1.5px 1.5px at 88% 62%, #fff 99%, transparent),
    radial-gradient(1px 1px at 36% 38%, #fff 99%, transparent),
    radial-gradient(1px 1px at 71% 78%, #fff 99%, transparent);
  animation: twinkle 6s ease-in-out infinite alternate;
}
@keyframes twinkle { from { opacity: 0.35; } to { opacity: 0.85; } }

.castle { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: 62%; opacity: 0.95; }
.fog {
  position: absolute; left: 0; right: 0; bottom: 0; height: 34%;
  background: linear-gradient(to top, rgba(10, 6, 22, 0.95), rgba(20, 12, 40, 0.55) 45%, transparent);
}

/* ===== 布局 ===== */
.login-wrap {
  position: relative; z-index: 2;
  width: 100%; max-width: 1120px;
  display: flex; align-items: center; justify-content: space-between; gap: 48px;
}

/* ===== 左侧主视觉 ===== */
.hero { flex: 1; min-width: 0; padding-left: 8px; }
.hero-emblem { margin-bottom: 10px; }
.emblem-svg { width: 68px; height: 68px; filter: drop-shadow(0 0 14px rgba(220, 190, 120, 0.5)); }
.hero-title {
  margin: 6px 0 10px;
  font-family: 'Cinzel', 'Trajan Pro', Georgia, 'Times New Roman', serif;
  font-size: clamp(44px, 6.4vw, 86px);
  line-height: 1.02;
  letter-spacing: 1px;
  background: linear-gradient(180deg, #f4ecd6 0%, #e6c988 45%, #b98a3e 100%);
  -webkit-background-clip: text; background-clip: text;
  -webkit-text-fill-color: transparent;
  text-shadow: 0 2px 30px rgba(240, 210, 150, 0.15);
}
.hero-latin {
  display: flex; align-items: center; gap: 12px;
  font-family: 'Cinzel', Georgia, serif;
  letter-spacing: 6px; font-size: 15px; color: #d9c8a6;
}
.hero-latin .ln { flex: 0 0 60px; height: 1px; background: linear-gradient(90deg, transparent, #d9c8a655, transparent); }
.hero-tag { margin-top: 14px; font-size: 15px; letter-spacing: 8px; color: #cbbfe6; }
.hero-sigils { display: flex; gap: 14px; margin-top: 26px; }
.sigil {
  width: 30px; height: 30px; transform: rotate(45deg); border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  box-shadow: 0 0 18px currentColor, inset 0 0 10px rgba(255, 255, 255, 0.35);
  animation: floaty 4s ease-in-out infinite;
}
.sigil:nth-child(1) { color: #a06bff; background: radial-gradient(circle at 30% 30%, #d9c4ff, #7b3fe4); }
.sigil:nth-child(2) { color: #4aa8ff; background: radial-gradient(circle at 30% 30%, #bfe0ff, #2f7de0); animation-delay: .3s; }
.sigil:nth-child(3) { color: #47e08a; background: radial-gradient(circle at 30% 30%, #c4ffdf, #22b266); animation-delay: .6s; }
.sigil:nth-child(4) { color: #ff6b8a; background: radial-gradient(circle at 30% 30%, #ffd0da, #e2385e); animation-delay: .9s; }
.sigil:nth-child(5) { color: #38d6e0; background: radial-gradient(circle at 30% 30%, #c6fbff, #1aa2ad); animation-delay: 1.2s; }
@keyframes floaty { 0%, 100% { transform: rotate(45deg) translateY(0); } 50% { transform: rotate(45deg) translateY(-6px); } }

/* ===== 右侧登录卡 ===== */
.panel-wrap { flex: 0 0 auto; width: 420px; max-width: 100%; }
.panel {
  position: relative;
  padding: 34px 34px 26px;
  border-radius: 20px;
  background: linear-gradient(165deg, rgba(74, 50, 120, 0.55), rgba(28, 16, 54, 0.82));
  border: 1px solid rgba(200, 175, 255, 0.35);
  box-shadow:
    inset 0 0 0 1px rgba(140, 110, 220, 0.18),
    inset 0 0 60px rgba(120, 80, 220, 0.12),
    0 30px 90px rgba(0, 0, 0, 0.55),
    0 0 80px rgba(120, 80, 255, 0.22);
  backdrop-filter: blur(18px);
}
.corner { position: absolute; width: 16px; height: 16px; border: 2px solid #d9c07a; opacity: 0.8; }
.corner.tl { top: 10px; left: 10px; border-right: none; border-bottom: none; border-top-left-radius: 6px; }
.corner.tr { top: 10px; right: 10px; border-left: none; border-bottom: none; border-top-right-radius: 6px; }
.corner.bl { bottom: 10px; left: 10px; border-right: none; border-top: none; border-bottom-left-radius: 6px; }
.corner.br { bottom: 10px; right: 10px; border-left: none; border-top: none; border-bottom-right-radius: 6px; }

.panel-crest { display: flex; justify-content: center; margin-bottom: 8px; }
.crest-svg { width: 62px; height: 62px; filter: drop-shadow(0 0 16px rgba(220, 190, 120, 0.45)); }
.panel-title {
  margin: 4px 0 8px; text-align: center;
  font-family: 'Cinzel', Georgia, serif;
  font-size: 24px; font-weight: 700; color: #f2ecff;
  text-shadow: 0 2px 20px rgba(160, 120, 255, 0.4);
}
.panel-sub {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  margin-bottom: 22px; font-size: 13px; letter-spacing: 3px; color: #b7a9dd;
}
.panel-sub .ln { width: 42px; height: 1px; background: linear-gradient(90deg, transparent, #a98fd8, transparent); }

.alert { margin-bottom: 14px; padding: 10px 14px; border-radius: 10px; font-size: 13px; }
.alert.err { color: #ffb3c0; background: rgba(255, 80, 110, 0.12); border: 1px solid rgba(255, 80, 110, 0.35); }
.alert.ok { color: #9df0c0; background: rgba(60, 220, 140, 0.12); border: 1px solid rgba(60, 220, 140, 0.35); }

.form { display: flex; flex-direction: column; gap: 14px; }
.field {
  display: flex; align-items: center; gap: 10px;
  height: 54px; padding: 0 16px; border-radius: 12px;
  background: rgba(16, 10, 34, 0.6);
  border: 1px solid rgba(160, 130, 220, 0.35);
  transition: border-color 0.2s, box-shadow 0.2s;
}
.field:focus-within { border-color: #b39bff; box-shadow: 0 0 0 3px rgba(140, 110, 255, 0.2); }
.field-icon { display: inline-flex; color: #a99bd0; }
.field input {
  flex: 1; min-width: 0; background: transparent; border: none; outline: none;
  color: #f1edff; font-size: 15px;
}
.field select {
  flex: 1; min-width: 0; background: transparent; border: none; outline: none;
  color: #f1edff; font-size: 14px; font-family: inherit;
}
.field select option { background: #1b1130; color: #ece7fb; }
.archive-empty {
  margin: 8px 2px 0; font-size: 12px; line-height: 1.5; color: #c9a9ff;
}
.field input::placeholder { color: #8f83b8; }
.eye { display: inline-flex; background: none; border: none; color: #a99bd0; cursor: pointer; padding: 4px; }
.eye:hover { color: #d7c8ff; }

.row-between { display: flex; align-items: center; justify-content: space-between; margin-top: 2px; }
.remember { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: #b7a9dd; cursor: pointer; user-select: none; }
.remember input { width: 15px; height: 15px; accent-color: #9a7bff; cursor: pointer; }

.submit {
  margin-top: 6px; height: 56px; width: 100%;
  display: flex; align-items: center; justify-content: center; gap: 10px;
  border: none; border-radius: 14px; cursor: pointer;
  font-size: 16px; font-weight: 700; color: #fff;
  background: linear-gradient(135deg, #a06bff 0%, #7b5cff 52%, #5b6bff 100%);
  box-shadow: 0 12px 34px rgba(120, 90, 255, 0.5), inset 0 0 22px rgba(255, 255, 255, 0.14);
  transition: transform 0.15s, box-shadow 0.2s, opacity 0.2s;
}
.submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 18px 44px rgba(120, 90, 255, 0.62), inset 0 0 22px rgba(255, 255, 255, 0.18); }
.submit:active:not(:disabled) { transform: translateY(0); }
.submit:disabled { opacity: 0.6; cursor: not-allowed; }
.submit .arrow { font-size: 18px; }

.divider { display: flex; align-items: center; justify-content: center; gap: 14px; margin: 20px 0 16px; color: #c8b489; }
.divider::before, .divider::after { content: ''; width: 90px; height: 1px; background: linear-gradient(90deg, transparent, rgba(200, 180, 137, 0.6), transparent); }
.divider span { font-size: 13px; }

.admin-btn {
  width: 100%; height: 52px; display: flex; align-items: center; justify-content: center; gap: 10px;
  background: rgba(20, 12, 40, 0.45); color: #e7def8;
  border: 1px solid rgba(200, 175, 255, 0.45); border-radius: 12px;
  font-size: 15px; cursor: pointer; transition: all 0.2s;
}
.form + .admin-btn { margin-top: 16px; }
.admin-btn + .admin-btn { margin-top: 10px; }
.history-btn { border-color: rgba(230, 201, 136, 0.45); }
.history-btn:hover { border-color: #e6c988; }
.admin-btn:hover { border-color: #d9c07a; color: #fff; background: rgba(217, 192, 122, 0.12); }
.admin-shield { font-size: 15px; }
.admin-btn .chev { margin-left: auto; padding-right: 6px; color: #b7a9dd; }

.footer { margin-top: 20px; text-align: center; font-size: 11px; letter-spacing: 1px; color: #8f83b8; }

/* ===== 响应式 ===== */
@media (max-width: 960px) {
  .login-wrap { flex-direction: column; justify-content: center; gap: 26px; max-width: 460px; }
  .hero { text-align: center; padding-left: 0; }
  .hero-emblem { display: flex; justify-content: center; }
  .hero-latin, .hero-tag { justify-content: center; }
  .hero-sigils { justify-content: center; }
  .hero-title { font-size: clamp(40px, 10vw, 62px); }
  .panel-wrap { width: 100%; }
  .castle { height: 42%; opacity: 0.6; }
}
@media (max-width: 480px) {
  .login-page { padding: 18px 14px; align-items: flex-start; }
  .login-wrap { gap: 18px; margin-top: 18px; }
  .hero-title { font-size: 40px; }
  .hero-tag { letter-spacing: 5px; font-size: 13px; }
  .hero-sigils { gap: 10px; margin-top: 16px; }
  .sigil { width: 24px; height: 24px; }
  .panel { padding: 24px 20px 20px; border-radius: 16px; }
  .panel-title { font-size: 20px; }
  .field { height: 50px; }
  .submit { height: 52px; }
}
</style>
