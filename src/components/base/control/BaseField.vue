<script setup lang="ts">
/** 一欄：表單與設定的一欄，和輸入框同一種排法。由上到下是名稱、預設的 slot 的內容、一句最小的弱化的說明或危急的顏色的問題，之間一行的間距。沒有名稱的只有內容與問題 */

import type { FieldProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
defineProps<FieldProps>()

/** 一欄的樣子：撐滿所在的地方的一欄，之間一行的間距 */
const BASE = 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-line'

/** 所在的地方：設定的卡裡上下一個項目、左右一段的內距，和上一列之間一條框線 */
const PLACES =
  '[[data-ui=settings]>&]:px-section [[data-ui=settings]>&]:py-item [[data-ui=settings]>*+&]:border-t [[data-ui=settings]>*+&]:border-t-line'
</script>

<template>
  <div :class="[BASE, PLACES]" :data-problem="problem ? '' : undefined" data-ui="field">
    <!-- 名稱 -->
    <span v-if="name" class="text-body" data-label>
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
    <!-- 內容 -->
    <slot />
    <!-- 問題或說明：問題取代說明 -->
    <BaseText v-if="problem" as="p" size="micro" tone="critical">{{ problem }}</BaseText>
    <BaseText v-else-if="note" as="p" size="micro" tone="dim">{{ note }}</BaseText>
  </div>
</template>
