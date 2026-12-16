<script setup lang="ts">
/** 一排籤：預設的 slot 是籤或小按鈕 × n，一列照自己的寬靠左排。不換行的放不下時橫向捲動、還有東西的那一頭淡出，第一次量得到寬時選取的那一顆捲進看得到的範圍；換行的放不下時排成幾行 */

import { computed, useTemplateRef } from 'vue'

import type { StripProps } from '@/types/parts'

import { useFade } from '@/composables/useFade'

/** 屬性 */
const props = defineProps<StripProps>()

/** 一排的樣子：靠左，每一樣照自己的寬、不縮，之間一個項目的間距 */
const BASE = 'flex min-w-0 justify-start gap-item *:flex-none'

/** 不換行的：橫向捲動、捲軸不畫，還有東西的那一頭淡出 */
const SCROLL = 'overflow-x-auto [scrollbar-width:none] fade-x'

// 放不下時橫向捲動：還有東西的那一頭淡出，第一次量得到寬時選取的那一顆捲進看得到的範圍
useFade(useTemplateRef<HTMLElement>('strip'))

/** 排法：換行的排成幾行，其餘捲動 */
const layout = computed(() => (props.wrap ? 'flex-wrap overflow-visible' : SCROLL))
</script>

<template>
  <div ref="strip" :class="[BASE, layout]" :data-wrap="wrap ? '' : undefined" data-ui="strip">
    <slot />
  </div>
</template>
