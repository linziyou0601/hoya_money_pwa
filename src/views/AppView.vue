<script setup lang="ts">
/** 應用程式那一頁：撐滿螢幕的應用程式。圖示、場景與本裝置存的那一筆都讀好之後，照選的語系與螢幕的種類打開，挑圖示用的資料一起交進設定；畫面交給撐滿螢幕的應用程式，事件交給應用程式的 store；整個應用程式的語言照畫面的選擇的語系，換了語系與回到這一頁時換成它；打開之後登記給瀏覽器裡的 AI 代理的工具，離開這一頁時取消 */

import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import AppScreen from '@/components/pages/AppScreen.vue'
import { iconIndex, loadIcons } from '@/composables/useIcons'
import { useScene } from '@/composables/useScene'
import { useScreenSize } from '@/composables/useScreenSize'
import { pickLocale } from '@/locales'
import { configOf, namesOf } from '@/services/appConfig'
import { loadDevice } from '@/services/deviceStore'
import { registerTools } from '@/services/webmcp'
import { useAppStore } from '@/stores/app'

/** 取消給 AI 代理的工具的登記 */
const tools = new AbortController()

/** 應用程式的狀態 */
const store = useAppStore()

/** 螢幕的種類 */
const size = useScreenSize()

/** 語系 */
const { locale } = useI18n()

// 圖示、場景與本裝置存的那一筆都讀好才打開，場景讀不出來時也打開，島嶼那一層由它自己寫畫不出來；已經打開過時接著用；打開之後登記工具，工具讀現在的畫面、經 store 送出事件
onMounted(async () => {
  const [record] = await Promise.all([loadDevice(), loadIcons(), useScene().catch(() => undefined)])
  if (!store.state)
    store.open(record, configOf(pickLocale([locale.value]), size.value, iconIndex()))
  registerTools({ send: store.send, view: () => store.view }, tools.signal)
})

// 整個應用程式的語言照畫面的選擇的語系：和現在的不同時換成它，設定裡照語系寫的名稱重寫；回到這一頁時也照它
watch(
  () => store.view?.look.locale,
  (next) => {
    if (!next || next === locale.value) return
    locale.value = next
    store.localize(namesOf())
  },
  { immediate: true },
)

// 離開這一頁時取消工具的登記
onBeforeUnmount(() => tools.abort())
</script>

<template>
  <div class="h-dvh overflow-hidden">
    <AppScreen v-if="store.view" live :size="size" :view="store.view" @send="store.send" />
  </div>
</template>
