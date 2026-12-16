<script setup lang="ts">
/** 提醒框：放在頁面內容裡的固定說明，等級的圖示、選填的名稱與說明，說明下面可以再放內容；等級的圖示和提示訊息同一個零件，字也同一種，貼平在頁面上，沒有關閉，名稱與說明太長時換行 */

import type { CalloutProps } from '@/types/parts'

import BaseLevelIcon from '@/components/base/icon/BaseLevelIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
withDefaults(defineProps<CalloutProps>(), { level: 'neutral' })

// 說明下面的內容
defineSlots<{
  /** 說明下面的內容 */
  default?: () => unknown
}>()

/** 一塊：和提示訊息同一種細框與面板的底，上下各一行、左右一段的內距，圖示對著第一行 */
const BASE =
  'box-border flex w-full items-start gap-item rounded-control border border-line bg-surface px-section py-line text-text'
</script>

<template>
  <div :class="BASE" :data-level="level" data-ui="callout">
    <!-- 等級的圖示 -->
    <span class="flex flex-none py-line">
      <BaseLevelIcon :icon="icon" :level="level" />
    </span>
    <!-- 名稱、說明與下面的內容 -->
    <div class="grid min-w-0 flex-1 gap-line py-line">
      <BaseText v-if="name" strong
        ><BaseFractions>{{ name }}</BaseFractions></BaseText
      >
      <BaseText v-if="note" as="p" size="note" tone="dim"
        ><BaseFractions>{{ note }}</BaseFractions></BaseText
      >
      <slot />
    </div>
  </div>
</template>
