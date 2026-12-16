<script setup lang="ts">
/** 期間的切換：上一段、這一段的名稱、下一段，三顆透明的按鈕排成一列。名稱那一顆加粗、數字等寬、太長時省略，按了發出 open，由放它的地方打開那一段的挑選。上一段與下一段發出 prev 與 next，沒有時那一顆不畫 */

import type { PeriodSwitchProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'

/** 屬性 */
withDefaults(defineProps<PeriodSwitchProps>(), { next: true, prev: true })

/** 事件 */
const emit = defineEmits<{
  /** 按了上一段 */
  prev: []
  /** 按了名稱 */
  open: []
  /** 按了下一段 */
  next: []
}>()

/** 一列的樣子：最寬是所在的地方的寬，中線對齊 */
const BASE = 'inline-flex max-w-full items-center'

/** 所在的地方：面板與內容裡在一塊的正中間 */
const PLACES = '[:is([data-ui=panel],[data-body])>&]:justify-self-center'
</script>

<template>
  <div :aria-label="$t('parts.period')" :class="[BASE, PLACES]" data-ui="period" role="group">
    <!-- 上一段 -->
    <BaseButton
      v-if="prev"
      icon="ph:caret-left"
      icon-only
      kind="ghost"
      :name="$t('parts.prev')"
      @press="emit('prev')"
    />
    <!-- 這一段的名稱 -->
    <BaseButton kind="ghost" :name="name" @press="emit('open')" />
    <!-- 下一段 -->
    <BaseButton
      v-if="next"
      icon="ph:caret-right"
      icon-only
      kind="ghost"
      :name="$t('parts.next')"
      @press="emit('next')"
    />
  </div>
</template>
