<script setup lang="ts">
/** 面積圖：數列一層一層疊起來，正的往上疊、負的往下疊，零是基線；每一層是那一個色系的淡填，上緣一條細線。帶淨值時多一條每一段的合計的線，每一段一個點，最後一點是空心的現在，右邊寫它的值。滑過一段時提示寫出每一個數列的值；數列與淨值合起來多於一樣時上面有圖例 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { AreaProps, LegendItem } from '@/types/parts'

import BaseChartFrame from '@/components/base/chart/BaseChartFrame.vue'
import { areaOf, moneyPlotOf, plotPointsOf, segmentTip, seriesEndsOf } from '@/utils/parts/chart'
import { shortText } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<AreaProps>()

/** 末端的字之間最小的間隔，0 到 100 */
const END_GAP = 10

/** 一層的淡填：那一個色系或強調色 */
const FILL = 'fill-(--color-hue,var(--color-accent)) stroke-none [fill-opacity:var(--opacity-wash)]'

/** 一層的上緣：細一級的線，那一個色系或強調色，圓角 */
const EDGE =
  'fill-none stroke-(color:--color-hue,var(--color-accent)) stroke-(length:--stroke-thin) [stroke-linecap:round] [stroke-linejoin:round]'

/** 淨值的線：線的粗細，字的顏色，圓角 */
const NET_LINE =
  'fill-none stroke-text stroke-(length:--stroke-line) [stroke-linecap:round] [stroke-linejoin:round]'

/** 淨值的點：在段的中間，字的顏色，一直看得見，滑過那一段時放大；最後一點空心，這一種表面的底與字的顏色的邊 */
const POINTS = {
  now: 'absolute left-1/2 size-dot -translate-x-1/2 translate-y-1/2 rounded-pill border-(length:--stroke-line) border-text bg-surface-solid transition-[scale] [[data-col]:is(:hover,[data-hover])>&]:scale-(--scale-grow)',
  plain:
    'absolute left-1/2 size-[calc(var(--spacing-dot)/2)] -translate-x-1/2 translate-y-1/2 rounded-pill bg-text transition-[scale] [[data-col]:is(:hover,[data-hover])>&]:scale-(--scale-grow)',
}

/** 語系 */
const { locale, t } = useI18n()

/** 刻度、每一層與每一段的合計 */
const chart = computed(() => areaOf(props.series, props.labels.length, Boolean(props.net)))

/** 圖例：每一個數列一個方塊，帶淨值時多一小段線，多於一樣時才有 */
const legend = computed((): LegendItem[] | undefined => {
  const keys: LegendItem[] = [
    ...props.series.map(({ hue, name }): LegendItem => ({ hue, mark: 'bar', name })),
    ...(props.net ? [{ mark: 'line' as const, name: t('parts.chart.net') }] : []),
  ]
  return keys.length > 1 ? keys : undefined
})

/** 繪圖區：刻度線、刻度欄的字，帶淨值時右邊寫最後一段的合計 */
const plots = computed(() => {
  const { at, sums, ticks } = chart.value
  const last = sums.at(-1) ?? 0
  return [
    {
      ...(props.net && {
        end: seriesEndsOf(
          [{ at: at(last), kind: 'end' as const, text: shortText(last, locale.value) }],
          END_GAP,
        ),
      }),
      ...moneyPlotOf(ticks, at, locale.value),
    },
  ]
})

/**
 * 一段的提示：段的名稱、每一個數列的值，帶淨值時多一行淨值。
 * @param index 第幾段
 * @returns data-tip 的值
 */
function tipAt(index: number): string {
  const net = props.net
    ? [{ name: t('parts.chart.net'), value: chart.value.sums[index] ?? NaN }]
    : []
  return segmentTip(
    props.labels[index],
    props.series,
    index,
    locale.value,
    (name, value) => t('parts.chart.value', { name, value }),
    net,
  )
}
</script>

<template>
  <BaseChartFrame kind="area" :labels="labels" :legend="legend" :plots="plots" :title="title">
    <template #main>
      <svg
        aria-hidden="true"
        class="chart-canvas"
        preserveAspectRatio="none"
        :viewBox="`0 0 ${labels.length * 10} 100`"
      >
        <g v-for="(layer, k) in chart.layers" :key="k" :data-hue="series[k]?.hue">
          <polygon :class="FILL" :points="layer.fill" />
          <polyline
            :class="EDGE"
            data-edge
            :points="layer.edge"
            vector-effect="non-scaling-stroke"
          />
        </g>
        <g v-if="net" data-net>
          <polyline
            v-for="(points, j) in plotPointsOf(chart.sums, chart.at)"
            :key="j"
            :class="NET_LINE"
            :points="points"
            vector-effect="non-scaling-stroke"
          />
        </g>
      </svg>
      <div class="chart-slots" data-cols>
        <div v-for="(label, i) in labels" :key="i" class="chart-slot" data-col :data-tip="tipAt(i)">
          <b
            v-if="net"
            :class="i === labels.length - 1 ? POINTS.now : POINTS.plain"
            data-net
            :data-now="i === labels.length - 1 ? '' : undefined"
            :style="{ bottom: `${chart.at(chart.sums[i] ?? 0)}%` }"
          />
        </div>
      </div>
    </template>
  </BaseChartFrame>
</template>
