<script setup lang="ts">
/** 提示訊息：做完一件事之後畫面下方出現一下的一塊，等級的圖示與一句說明，按關閉送出收起的事件 */

import type { AppEvent } from '@/types/app'
import type { ToastView } from '@/types/page'

import BaseToast from '@/components/base/menu/BaseToast.vue'

/** 屬性 */
defineProps<{
  /** 這一則 */
  toast: ToastView
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出收起的事件 */
  send: [event: AppEvent]
}>()

/** 螢幕裡：在導覽上面置中，最上面一層，兩邊留一個面板的間距 */
const PLACES =
  '[[data-ui=screen]>[data-hud]>&]:pointer-events-auto [[data-ui=screen]>[data-hud]>&]:absolute [[data-ui=screen]>[data-hud]>&]:inset-x-0 [[data-ui=screen]>[data-hud]>&]:bottom-[calc(var(--spacing-control)*2+var(--spacing-panel)*2)] [[data-ui=screen]>[data-hud]>&]:z-6 [[data-ui=screen]>[data-hud]>&]:mx-auto [[data-ui=screen]>[data-hud]>&]:min-h-0 [[data-ui=screen]>[data-hud]>&]:w-[calc(100%-var(--spacing-panel)*2)] [[data-ui=screen]>[data-hud]>&]:min-w-0'
</script>

<template>
  <BaseToast
    :class="PLACES"
    :level="toast.level"
    :name="toast.name"
    @close="emit('send', { type: 'toast' })"
  />
</template>
