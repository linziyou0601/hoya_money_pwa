<script setup lang="ts">
/** 瀑布圖：由期初開始，每一步接著上一步的結果長，增加往上是增加的顏色、減少往下是減少的顏色；合計的那一步由零長起，是強調色。每一根上面寫它的值，變動帶正負號，是金額；滑過一步時提示寫出它的值與走到哪裡 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { WaterfallProps } from '@/types/parts'

import BaseChartFrame from '@/components/base/chart/BaseChartFrame.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { moneyPlotOf, waterfallOf } from '@/utils/parts/chart'
import { amountText, moneyOf, shortText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<WaterfallProps>()

/** 一根：最矮一個像素，上緣圓角，滑過那一步時變亮 */
const BAR =
  'absolute min-h-px rounded-t-bar transition-[filter] [[data-col]:is(:hover,[data-hover])>&]:[filter:var(--filter-lit)]'

/** 每一種顏色：增加、減少與合計 */
const PAINTS = { down: 'bg-down', total: 'bg-accent', up: 'bg-up' }

/** 一根上面的值：置中，加粗的最小的字，弱化，數字等寬 */
const VALUE =
  'absolute inset-x-0 mb-line text-center text-micro-strong whitespace-nowrap text-dim tabular-nums'

/** 語系 */
const { locale, t } = useI18n()

/** 刻度與每一根的位置 */
const chart = computed(() => waterfallOf(props.steps))

/** 繪圖區：刻度線與刻度欄的字，字是金額 */
const plots = computed(() => {
  const { at, ticks } = chart.value
  return [moneyPlotOf(ticks, at, locale.value)]
})

/**
 * 一步的顏色：合計的是強調色，其餘照增減。
 * @param index 第幾步
 * @returns 那一種
 */
function paintOf(index: number): keyof typeof PAINTS {
  const step = props.steps[index]
  return step?.total ? 'total' : (step?.value ?? 0) < 0 ? 'down' : 'up'
}

/**
 * 一根上面的值：變動帶正負號，合計不帶。
 * @param index 第幾步
 * @returns 簡短的數字
 */
function valueAt(index: number): string {
  const step = props.steps[index]
  const value = step?.value ?? 0
  return shortText(value, locale.value, !step?.total)
}

/**
 * 一步的提示：名稱、值，變動的另外寫走到哪裡。
 * @param index 第幾步
 * @returns data-tip 的值
 */
function stepTip(index: number): string {
  const step = props.steps[index]
  const reach = chart.value.bars[index]?.reach ?? 0
  return tipOf([
    step?.name,
    amountText(step?.value ?? 0, locale.value),
    step?.total ? undefined : t('parts.chart.reach', { value: amountText(reach, locale.value) }),
  ])
}
</script>

<template>
  <BaseChartFrame kind="waterfall" :labels="steps.map((s) => s.name)" :plots="plots" :title="title">
    <template #main>
      <div class="chart-slots" data-cols>
        <div
          v-for="(bar, i) in chart.bars"
          :key="i"
          class="chart-slot"
          data-col
          :data-tip="stepTip(i)"
        >
          <i
            :class="[BAR, PAINTS[paintOf(i)]]"
            :data-dir="paintOf(i) === 'total' ? undefined : paintOf(i)"
            :style="{
              bottom: `${bar.bottom}%`,
              height: `${bar.height}%`,
              left: '20%',
              width: '60%',
            }"
          />
          <span :class="VALUE" data-value :style="{ bottom: `${bar.top}%` }">
            <BaseFractions>{{ moneyOf(valueAt(i)) }}</BaseFractions>
          </span>
        </div>
      </div>
    </template>
  </BaseChartFrame>
</template>
