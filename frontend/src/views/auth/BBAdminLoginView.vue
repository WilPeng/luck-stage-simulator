<template>
  <div class="login-page">
    <main class="wb-auth">
      <div class="auth-brand"><BBIcon name="camera" /> <span>萌学园</span></div>

      <header class="login-panel-head">
        <h1 class="panel-title">管理员登录</h1>
      </header>

      <div v-if="error" class="alert err" role="alert">{{ error }}</div>
      <div v-if="success" class="alert ok" role="status">{{ success }}</div>

      <form class="form" @submit.prevent="handleLogin">
        <div class="login-input">
          <label for="login-username">管理员账号</label>
          <div class="field">
            <BBIcon class="field-icon" name="user" />
            <input id="login-username" v-model="username" autocomplete="username" :disabled="isLoading" />
          </div>
        </div>

        <div class="login-input">
          <label for="login-password">密码</label>
          <div class="field">
            <BBIcon class="field-icon" name="lock" />
            <input id="login-password" :type="showPwd ? 'text' : 'password'" v-model="password"
              autocomplete="current-password" :disabled="isLoading" />
            <button type="button" class="eye" @click="showPwd = !showPwd" :aria-label="showPwd ? '隐藏密码' : '显示密码'">
              <BBIcon :name="showPwd ? 'eye-off' : 'eye'" />
            </button>
          </div>
        </div>

        <div class="remember-row">
          <label class="remember"><input type="checkbox" v-model="rememberAccount" /><span>记住账号</span></label>
          <label class="remember"><input type="checkbox" v-model="rememberPassword" /><span>记住密码</span></label>
        </div>

        <button type="submit" class="submit" :disabled="isLoading">
          <span>{{ isLoading ? '登录中…' : '登录' }}</span>
          <BBIcon class="auth-end-icon" name="arrow" />
        </button>
      </form>

      <button type="button" class="admin-btn" @click="goPlayerLogin">
        <BBIcon class="auth-back-icon" name="chevron" />
        <span>返回选手登录</span>
      </button>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useBbAuthStore } from '../../stores/bbAuthStore'
import { useRouter, useRoute } from 'vue-router'

const authStore = useBbAuthStore()
const router = useRouter()
const route = useRoute()

const SAVED_KEY = 'bigbrother_saved_admin'

const username = ref('')
const password = ref('')
const rememberAccount = ref(true)
const rememberPassword = ref(false)
const showPwd = ref(false)
const isLoading = ref(false)
const error = ref('')
const success = ref('')

function goPlayerLogin() {
  router.push('/games/bigbrother/login')
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVED_KEY)
    if (!raw) return null
    return JSON.parse(raw) as { username: string; password: string; rememberPassword: boolean }
  } catch { return null }
}

function saveSaved() {
  try {
    if (rememberAccount.value && username.value.trim()) {
      localStorage.setItem(SAVED_KEY, JSON.stringify({
        username: username.value.trim(),
        password: rememberPassword.value ? password.value : '',
        rememberPassword: rememberPassword.value
      }))
    } else {
      localStorage.removeItem(SAVED_KEY)
    }
  } catch {}
}

async function handleLogin() {
  if (!username.value.trim() || !password.value) {
    error.value = '请输入账号和密码'
    success.value = ''
    return
  }
  isLoading.value = true
  error.value = ''
  success.value = ''
  try {
    const result = await authStore.adminLogin(username.value.trim(), password.value)
    if (!result.user || result.user.role !== 'admin') {
      error.value = '该账号不是管理员'
      return
    }
    saveSaved()
    success.value = '登录成功，正在进入...'
    await new Promise((resolve) => setTimeout(resolve, 400))
    await router.replace((route.query.redirect as string) || '/games/bigbrother/admin/dashboard')
  } catch (err: any) {
    error.value = err instanceof TypeError ? '无法连接，请稍后重试' : err.message || '登录失败，请稍后重试'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  const saved = loadSaved()
  if (!saved) return
  username.value = saved.username || ''
  rememberPassword.value = !!saved.rememberPassword
  if (saved.rememberPassword && saved.password) {
    password.value = saved.password
  }
})
</script>
