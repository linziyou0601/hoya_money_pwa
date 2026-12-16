<script setup lang="ts">
/** 一張圖：照種類交給零件的那一種圖，每一段的圖、視角的每一種圖、價格怎麼來的與單位的 K 線都用它；圖只畫，沒有事件 */

import type { PlotSpec } from '@/types/widgets'

import BaseAreaChart from '@/components/base/chart/BaseAreaChart.vue'
import BaseBarChart from '@/components/base/chart/BaseBarChart.vue'
import BaseChain from '@/components/base/chart/BaseChain.vue'
import BaseHeatmap from '@/components/base/chart/BaseHeatmap.vue'
import BaseKline from '@/components/base/chart/BaseKline.vue'
import BaseLineChart from '@/components/base/chart/BaseLineChart.vue'
import BasePeriods from '@/components/base/chart/BasePeriods.vue'
import BasePie from '@/components/base/chart/BasePie.vue'
import BaseProgress from '@/components/base/chart/BaseProgress.vue'
import BaseRanking from '@/components/base/chart/BaseRanking.vue'
import BaseRuler from '@/components/base/chart/BaseRuler.vue'
import BaseSankey from '@/components/base/chart/BaseSankey.vue'
import BaseSegments from '@/components/base/chart/BaseSegments.vue'
import BaseSpark from '@/components/base/chart/BaseSpark.vue'
import BaseWaterfall from '@/components/base/chart/BaseWaterfall.vue'

/** 屬性 */
defineProps<{
  /** 這一張圖 */
  plot: PlotSpec
}>()

/**
 * 交給零件的屬性：種類只用來挑零件，其餘的每一個欄位交給零件。
 * @param spec 一張圖
 * @returns 種類以外的每一個欄位
 */
function bare<T extends PlotSpec>(spec: T): Omit<T, 'kind'> {
  const copy = { ...spec }
  Reflect.deleteProperty(copy, 'kind')
  return copy
}
</script>

<template>
  <!-- 照種類的那一種圖 -->
  <BaseBarChart v-if="plot.kind === 'bars'" v-bind="bare(plot)" />
  <BaseLineChart v-else-if="plot.kind === 'line'" v-bind="bare(plot)" />
  <BaseAreaChart v-else-if="plot.kind === 'area'" v-bind="bare(plot)" />
  <BasePeriods v-else-if="plot.kind === 'periods'" v-bind="bare(plot)" />
  <BaseWaterfall v-else-if="plot.kind === 'waterfall'" v-bind="bare(plot)" />
  <BasePie v-else-if="plot.kind === 'pie'" v-bind="bare(plot)" />
  <BaseRanking v-else-if="plot.kind === 'ranking'" v-bind="bare(plot)" />
  <BaseRuler v-else-if="plot.kind === 'ruler'" v-bind="bare(plot)" />
  <BaseSegments v-else-if="plot.kind === 'segments'" v-bind="bare(plot)" />
  <BaseHeatmap v-else-if="plot.kind === 'heatmap'" v-bind="bare(plot)" />
  <BaseSpark v-else-if="plot.kind === 'spark'" v-bind="bare(plot)" />
  <BaseProgress v-else-if="plot.kind === 'progress'" v-bind="bare(plot)" />
  <BaseKline v-else-if="plot.kind === 'kline'" v-bind="bare(plot)" />
  <BaseSankey v-else-if="plot.kind === 'sankey'" v-bind="bare(plot)" />
  <BaseChain v-else v-bind="bare(plot)" />
</template>
