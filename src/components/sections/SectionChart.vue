<script setup lang="ts">
/** 每一段的圖的一段：長條圖或折線圖，只畫、沒有事件 */

import type { ChartSection } from '@/types/sections'

import ResultPlot from '@/components/results/ResultPlot.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ChartSection
}>()
</script>

<template>
  <ResultPlot :data-key="section.key" :plot="section.chart" />
</template>
