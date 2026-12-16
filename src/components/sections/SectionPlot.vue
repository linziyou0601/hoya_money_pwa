<script setup lang="ts">
/** 視角的一張圖的一段：面積、圓餅、排行、分段條、熱度月曆、小走勢與進度環，只畫、沒有事件 */

import type { PlotSection } from '@/types/sections'

import ResultPlot from '@/components/results/ResultPlot.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: PlotSection
}>()
</script>

<template>
  <ResultPlot :data-key="section.key" :plot="section.plot" />
</template>
