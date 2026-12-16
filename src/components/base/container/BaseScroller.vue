<script setup lang="ts">
/** 捲動的容器：預設的 slot 裡的內容放在最高是幾行按鈕與輸入框的高的一塊，放不下時直向捲動，上下還有東西的那一頭淡出。鍵盤的焦點可以停在上面捲動 */

import { useTemplateRef } from 'vue'

import type { ScrollerProps } from '@/types/parts'

import { useFade } from '@/composables/useFade'

/** 屬性 */
withDefaults(defineProps<ScrollerProps>(), { rows: 6 })

/** 一塊的樣子：最高是幾行按鈕與輸入框的高，放不下時直向捲動，捲軸細，還有東西的那一頭淡出 */
const BASE =
  'max-h-[calc(var(--rows)*var(--spacing-control))] min-w-0 overflow-y-auto [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin] fade-y'

/** 焦點：鍵盤的焦點框畫在外面，圓角是按鈕的 */
const FOCUS = 'outline-none focus-visible:rounded-control focus-visible:focus-ring'

// 放不下時直向捲動：還有東西的那一頭淡出
useFade(useTemplateRef<HTMLElement>('scroller'), 'y')
</script>

<template>
  <div
    ref="scroller"
    :aria-label="name"
    :class="[BASE, FOCUS]"
    data-ui="scroller"
    role="region"
    :style="{ '--rows': rows }"
    tabindex="0"
  >
    <slot />
  </div>
</template>
