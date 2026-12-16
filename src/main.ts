/** 應用程式的入口：建立 Vue 的應用程式，裝上 Pinia、路由與語系，語系照本裝置那一筆選的或瀏覽器的偏好，讀好之後放進頁面的 #app；建置出來的版本在部署設定給了評估 ID 時開始流量分析 */

import { createPinia } from 'pinia'
import { createApp } from 'vue'

import './assets/main.css'
import App from './App.vue'
import { i18n, pickLocale } from './locales'
import router from './router'
import { startAnalytics } from './services/analytics'
import { loadLocale } from './services/localeChoice'

/** Vue 的應用程式 */
const app = createApp(App)

// 語系：本裝置那一筆選的，沒有時照瀏覽器偏好的語言；讀好才放進頁面，第一個畫面用的是那一種語言
i18n.global.locale.value = (await loadLocale()) ?? pickLocale(navigator.languages)

// 流量分析：建置出來的版本在部署設定給了評估 ID 時才送，開發與測試時不送；先於路由，第一頁也送
if (import.meta.env.PROD) startAnalytics(router)

// 裝上狀態、路由與語系
app.use(createPinia())
app.use(router)
app.use(i18n)

// 放進頁面
app.mount('#app')
