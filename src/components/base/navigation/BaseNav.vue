<script setup lang="ts">
/** 導覽：一排導覽的項目，浮起來的一條膠囊，每一顆等寬。只有圖示的一排每一顆是一顆按鈕寬，名稱與快捷鍵寫在提示，比放它的地方寬時在自己裡面橫向捲動。按了一顆發出 pick */

import { computed } from 'vue'

import type { NavProps } from '@/types/parts'

import BaseNavItem from './BaseNavItem.vue'

/** 屬性 */
const props = defineProps<NavProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了一顆：第幾顆 */
  pick: [index: number]
}>()

/** 每一排都有的樣子：面板的材質、兩端全圓，內距與間距各一行，一顆一欄 */
const BASE =
  'box-border grid min-w-0 grid-flow-col gap-line rounded-pill border border-line bg-surface p-line shadow-panel [backdrop-filter:var(--blur-panel)]'

/** 所在的地方：底下的導覽列裡撐滿那一列，桌機上照內容的寬、可以縮 */
const PLACES =
  '[[data-ui=navbar]>[data-row]>&]:flex-[1_1_0] [[data-ui=navbar][data-desk]>[data-row]>&]:flex-[0_1_auto]'

/** 欄：一般的每一顆等寬；只有圖示的每一顆一顆按鈕寬，放不下時橫向捲動、捲軸不畫 */
const columns = computed(() =>
  props.bare
    ? 'max-w-full auto-cols-[var(--spacing-control)] overflow-x-auto [scrollbar-width:none]'
    : 'auto-cols-[minmax(0,1fr)]',
)
</script>

<template>
  <nav
    :aria-label="name"
    :class="[BASE, columns, PLACES]"
    :data-bare="bare ? '' : undefined"
    data-ui="nav"
  >
    <BaseNavItem
      v-for="(item, i) in items"
      :key="i"
      v-bind="{ ...item, bare }"
      @press="emit('pick', i)"
    />
  </nav>
</template>
