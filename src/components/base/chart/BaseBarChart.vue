<script setup lang="ts">
/** 長條圖：每一段一組直條，以零為基線上下長；堆疊時每一段一根，數列一層一層疊，正的往上、負的往下，層和層之間一道縫。照正負的數列，正的是增加的顏色、負的是減少的顏色。今天那一段有底，第一次排好時捲到今天；滑過一段時那一段有底、直條變亮，提示寫出每一個數列的值；數列多於一個時上面有圖例 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { BarsProps, LegendItem } from '@/types/parts'

import BaseChartFrame from '@/components/base/chart/BaseChartFrame.vue'
import { barsOf, moneyPlotOf, segmentTip } from '@/utils/parts/chart'

/** 屬性 */
const props = defineProps<BarsProps>()

/** 一根直條：最矮一個像素，滑過那一段時變亮 */
const BAR =
  'absolute min-h-px transition-[filter] [[data-col]:is(:hover,[data-hover])>&]:[filter:var(--filter-lit)]'

/** 直條的圓角：往上長的上緣圓角，往下長的下緣圓角 */
const ROUNDS = { down: 'rounded-b-bar', up: 'rounded-t-bar' }

/** 堆疊時層和層之間一道線的粗細的縫：往上的那一層上緣、往下的那一層下緣透明 */
const GAPS = {
  down: 'bg-clip-padding border-b-(length:--stroke-line) border-b-transparent',
  up: 'bg-clip-padding border-t-(length:--stroke-line) border-t-transparent',
}

/** 語系 */
const { locale, t } = useI18n()

/** 刻度與每一段每一根的位置 */
const chart = computed(() => barsOf(props.series, props.labels.length, Boolean(props.stacked)))

/** 圖例：數列多於一個時，每一個數列一個方塊 */
const legend = computed((): LegendItem[] | undefined =>
  props.series.length > 1
    ? props.series.map(({ hue, name }) => ({ hue, mark: 'bar', name }))
    : undefined,
)

/** 繪圖區：刻度線與刻度欄的字，字是金額 */
const plots = computed(() => {
  const { at, ticks } = chart.value
  return [moneyPlotOf(ticks, at, locale.value)]
})

/**
 * 一段的提示：段的名稱與每一個數列的值。
 * @param index 第幾段
 * @returns data-tip 的值
 */
function tipAt(index: number): string {
  return segmentTip(props.labels[index], props.series, index, locale.value, (name, value) =>
    t('parts.chart.value', { name, value }),
  )
}

/**
 * 一根直條的 class：圓角、顏色與堆疊的縫。
 * @param index 第幾個數列
 * @param value 值
 * @returns 每一個 class
 */
function barClass(index: number, value: number): Array<string | false> {
  const side = value < 0 ? 'down' : 'up'
  const paint = props.series[index]?.signed
    ? side === 'down'
      ? 'bg-down'
      : 'bg-up'
    : 'bg-(--color-hue,var(--color-accent))'
  return [BAR, ROUNDS[side], paint, Boolean(props.stacked) && GAPS[side]]
}
</script>

<template>
  <BaseChartFrame
    :anchor="today"
    kind="bars"
    :labels="labels"
    :legend="legend"
    :plots="plots"
    :stacked="stacked"
    :title="title"
  >
    <template #main>
      <div class="chart-slots" data-cols>
        <div
          v-for="(col, i) in chart.cols"
          :key="i"
          :class="i === today ? 'chart-slot-today' : 'chart-slot'"
          data-col
          :data-tip="tipAt(i)"
          :data-today="i === today ? '' : undefined"
        >
          <i
            v-for="bar in col"
            :key="bar.index"
            :class="barClass(bar.index, bar.value)"
            :data-below="bar.value < 0 ? '' : undefined"
            :data-dir="series[bar.index]?.signed ? (bar.value < 0 ? 'down' : 'up') : undefined"
            :data-hue="series[bar.index]?.hue"
            :style="{
              bottom: `${bar.bottom}%`,
              height: `${bar.height}%`,
              left: `${bar.left}%`,
              width: `${bar.width}%`,
            }"
          />
        </div>
      </div>
    </template>
  </BaseChartFrame>
</template>
