<script setup lang="ts">
/** 折線圖：每一個數列一條線，缺值的地方斷開，點在段的中間，值域由最小的值到最大的值。最後一點是空心的現在，右邊寫它的值；滑過一段時那一段有底，點出現、放大，提示寫出每一個數列的值；線多於一條時上面有圖例 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { LegendItem, LineProps } from '@/types/parts'

import BaseChartFrame from '@/components/base/chart/BaseChartFrame.vue'
import { domainOf, moneyPlotOf, plotPointsOf, segmentTip, seriesEndsOf } from '@/utils/parts/chart'
import { shortText } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<LineProps>()

/** 末端的字之間最小的間隔，0 到 100 */
const END_GAP = 10

/** 一點：在段的中間，滑過那一段時放大 */
const POINT =
  'absolute left-1/2 -translate-x-1/2 translate-y-1/2 rounded-pill transition-[scale] [[data-col]:is(:hover,[data-hover])>&]:scale-(--scale-grow)'

/** 每一種點：平常看不見、滑過那一段時出現；最後一點一直看得見，空心，這一種表面的底與那一條線的顏色的邊 */
const POINTS = {
  now: 'size-dot border-(length:--stroke-line) border-[color:var(--color-hue,var(--color-accent))] bg-surface-solid',
  plain:
    'size-[calc(var(--spacing-dot)/2)] bg-(--color-hue,var(--color-accent)) opacity-0 [[data-col]:is(:hover,[data-hover])>&]:opacity-100',
}

/** 語系 */
const { locale, t } = useI18n()

/** 值域：由最小的值到最大的值 */
const domain = computed(() =>
  domainOf(
    props.series.flatMap((s) => s.values),
    false,
  ),
)

/** 每一條線最後一個有值的段，沒有值時是 -1 */
const lasts = computed(() => props.series.map((s) => s.values.findLastIndex(Number.isFinite)))

/** 圖例：線多於一條時，每一條一小段線 */
const legend = computed((): LegendItem[] | undefined =>
  props.series.length > 1
    ? props.series.map(({ hue, name }) => ({ hue, mark: 'line', name }))
    : undefined,
)

/** 繪圖區：刻度線、刻度欄的字，與每一條線最後一點的值，靠得太近的推開 */
const plots = computed(() => {
  const { at, ticks } = domain.value
  const ends = props.series.flatMap((s, k) => {
    const value = s.values[lasts.value[k] ?? -1]
    return value === undefined
      ? []
      : [{ at: at(value), hue: s.hue, kind: 'end' as const, text: shortText(value, locale.value) }]
  })
  return [{ ...moneyPlotOf(ticks, at, locale.value), end: seriesEndsOf(ends, END_GAP) }]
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
 * 一段裡每一條線的點：有值的才有。
 * @param index 第幾段
 * @returns 每一點的數列、位置與最後一點的標記
 */
function pointsAt(index: number): Array<{ at: number; k: number; now: boolean }> {
  return props.series.flatMap((s, k) => {
    const v = s.values[index] ?? NaN
    return Number.isFinite(v) ? [{ at: domain.value.at(v), k, now: index === lasts.value[k] }] : []
  })
}
</script>

<template>
  <BaseChartFrame
    :anchor="today"
    kind="line"
    :labels="labels"
    :legend="legend"
    :plots="plots"
    :title="title"
  >
    <template #main>
      <svg
        aria-hidden="true"
        class="chart-canvas"
        preserveAspectRatio="none"
        :viewBox="`0 0 ${labels.length * 10} 100`"
      >
        <g v-for="(s, k) in series" :key="k" :data-hue="s.hue">
          <polyline
            v-for="(points, j) in plotPointsOf(s.values, domain.at)"
            :key="j"
            class="chart-stroke"
            :points="points"
            vector-effect="non-scaling-stroke"
          />
        </g>
      </svg>
      <div class="chart-slots" data-cols>
        <div
          v-for="(label, i) in labels"
          :key="i"
          :class="i === today ? 'chart-slot-today' : 'chart-slot'"
          data-col
          :data-tip="tipAt(i)"
          :data-today="i === today ? '' : undefined"
        >
          <b
            v-for="point in pointsAt(i)"
            :key="point.k"
            :class="[POINT, point.now ? POINTS.now : POINTS.plain]"
            :data-hue="series[point.k]?.hue"
            :data-now="point.now ? '' : undefined"
            :style="{ bottom: `${point.at}%` }"
          />
        </div>
      </div>
    </template>
  </BaseChartFrame>
</template>
