<template>
  <div class="app-container" data-theme="light">
    <ConfigProvider>
      <div>
        <router-view />
      </div>
    </ConfigProvider>
  </div>
</template>

<script setup lang="ts">
import { ConfigProvider } from 'tdesign-vue-next'
</script>

<style>
/* 全局基础样式 */
*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
}

#app {
  width: 100%;
  height: 100%;
}

/* 滚动条美化 */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--e-ink-panel);
  border-radius: 0;
}
::-webkit-scrollbar-thumb:hover {
  background: var(--e-ink-panel);
}

a {
  text-decoration: none;
  color: inherit;
}
</style>
