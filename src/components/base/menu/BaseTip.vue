<script setup lang="ts">
/** 提示：滑過或點一下時出現在旁邊的幾行字。第一行是名稱，其餘是弱化的字，一行可以接一個鍵帽，太長時換行，字照原樣寫出。浮著的那一個由 useTips 放在根裡、平常收起，左上角照量好的位置 */

import type { TipProps } from '@/types/parts'

import BaseKey from '@/components/base/label/BaseKey.vue'

/** 屬性 */
defineProps<TipProps>()

/** 每一個提示都有的樣子：面板的材質、按鈕的圓角、弱化的註記字，最寬是提示最寬的寬 */
const BASE =
  'box-border grid min-w-0 max-w-tip gap-line rounded-control border border-line bg-surface px-section py-item text-note text-dim shadow-panel [backdrop-filter:var(--blur-panel)]'

/** 浮著的：放在頂層、照內容的寬，左上角在畫面上的 --tip-x、--tip-y，不接游標，收起時不畫 */
const FLOAT =
  'pointer-events-none fixed top-[calc(var(--tip-y)*1px)] right-auto bottom-auto left-[calc(var(--tip-x)*1px)] m-0 w-max overflow-visible [&:not(:popover-open)]:hidden'

/** 每一行：字與鍵帽分在兩頭，第一行是加粗的字 */
const LINE = 'flex items-center justify-between gap-item'
</script>

<template>
  <div
    :class="[BASE, float ? FLOAT : 'relative']"
    :data-float="float ? '' : undefined"
    data-ui="tip"
    :popover="float ? 'manual' : undefined"
    role="tooltip"
  >
    <span
      v-for="(line, i) in lines"
      :key="i"
      :class="[LINE, i === 0 && 'text-note-strong text-text']"
    >
      <template v-if="typeof line === 'string'">{{ line }}</template>
      <template v-else
        >{{ line[0] }}<BaseKey>{{ line[1] }}</BaseKey></template
      >
    </span>
  </div>
</template>
