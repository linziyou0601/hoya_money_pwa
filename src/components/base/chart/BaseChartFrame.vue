<script setup lang="ts">
/** 有橫軸的圖的外框：上面是選填的圖例，下面一排是固定的刻度欄、捲動框與末端的字。捲動框裡每一張繪圖區由上往下疊，下面是橫軸的字，一起橫向捲動；繪圖區的名稱寫在它的左上角，捲動時不動。每一張繪圖區是同名的 slot：main 與 panel。第一次排好時錨點那一段捲到中間，沒有錨點時捲到最右邊；橫軸的字照畫出來的寬決定寫哪幾個 */

import { useTemplateRef } from 'vue'

import type { ChartFrameProps } from '@/types/parts'

import BaseChartColumn from '@/components/base/chart/BaseChartColumn.vue'
import BaseLegend from '@/components/base/chart/BaseLegend.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { useFade } from '@/composables/useFade'
import { useMeasure } from '@/composables/useMeasure'
import { usePin } from '@/composables/usePin'
import { skipsOf } from '@/utils/parts/chart'

/** 屬性 */
const props = defineProps<ChartFrameProps>()

// 放進去的繪圖區
defineSlots<{
  /** 主圖的內容 */
  main?: () => unknown
  /** 副圖的內容 */
  panel?: () => unknown
}>()

/** 小的資訊卡裡：長條圖、折線圖、面積圖與瀑布圖撐滿卡的高 */
const IN_CARD = {
  body: '[[data-ui=card][data-info]:not([data-size=full])>[data-view]>[data-ui=chart]>&]:min-h-0 [[data-ui=card][data-info]:not([data-size=full])>[data-view]>[data-ui=chart]>&]:flex-[1_1_0] [[data-ui=card][data-info]:not([data-size=full])>[data-view]>[data-ui=chart]>&]:[container-type:size]',
  figure:
    '[[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:flex [[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:h-full [[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:min-h-0 [[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:flex-col',
  plot: '[[data-ui=card][data-info]:not([data-size=full])>[data-view]>[data-ui=chart]>[data-body]_&]:h-[calc(100cqh-var(--spacing)*4-var(--spacing-item)*3)]',
}

/** 刻度欄、名稱與末端的字：照自己的寬、不縮，每一張繪圖區一格 */
const SIDE = 'grid flex-none content-start gap-y-item'

/** 繪圖區的名稱：寬是零、疊在捲動框的左邊 */
const NAMES = 'relative z-1 -me-line w-0'

/** 一張繪圖區的名稱：左上角，名稱與數值的加粗 */
const NAME = 'absolute top-0 left-line text-body-strong whitespace-nowrap text-text'

/** 捲動框：佔剩下的寬，捏合交給零件，拖曳中游標是握著的手 */
const SCROLL = 'chart-scroll flex-[1_1_0] data-dragging:cursor-grabbing data-dragging:select-none'

/** 每一種繪圖區的高：主圖四十格、副圖十六格，上下各留一個項目的間距 */
const HEIGHTS = { main: 'h-40', panel: 'h-16' }

/** 繪圖區與刻度欄的一格：高固定，上下留白 */
const BAND = 'relative box-content py-item'

/** 繪圖區的寬：捲動框的寬與每一段最小的寬取大的，再乘上縮放的倍數 */
const PLOT_WIDTH = 'min-w-[calc(max(100cqw,var(--slots)*var(--slot))*var(--zoom,1))]'

/** 刻度線：撐滿繪圖區的留白裡面，最細的線，零那一條是框線的顏色 */
const GRID = {
  layer: 'absolute inset-x-0 inset-y-item',
  line: 'absolute inset-x-0 border-t-(length:--stroke-hair) border-t-fill',
  zero: 'absolute inset-x-0 border-t-(length:--stroke-hair) border-t-line',
}

/** 橫軸的字的位置：第一個靠左、最後一個靠右，其餘的中間對齊那一段的中間 */
const LABELS = {
  first: 'absolute left-0 whitespace-nowrap',
  last: 'absolute right-0 whitespace-nowrap',
  middle: 'absolute left-(--at) -translate-x-1/2 whitespace-nowrap',
}

/** 捲動框 */
const scroll = useTemplateRef<HTMLElement>('scroll')

// 放不下時橫向捲動，還有東西的那一頭淡出
useFade(scroll)

// 第一次排好時錨點那一段捲到中間，沒有錨點時捲到最右邊
usePin(scroll, (el) =>
  props.anchor === undefined
    ? el.scrollWidth
    : (el.scrollWidth * (props.anchor + 0.5)) / props.labels.length - el.clientWidth / 2,
)

/** 橫軸的每一個字寫不寫：照畫出來的寬 */
const skips = useMeasure(useTemplateRef<HTMLElement>('axis'), (el) =>
  skipsOf(
    el.clientWidth,
    [...el.children].map((s) => {
      const { left, right, width } = s.getBoundingClientRect()
      return { left, right, width }
    }),
  ),
)

/**
 * 一張繪圖區或它那一格刻度欄的 class：高照種類，小的資訊卡裡撐滿卡的高。
 * @param kind 主圖或副圖
 * @returns 每一個 class
 */
function bandClass(kind: 'main' | 'panel'): Array<string | false> {
  return [BAND, HEIGHTS[kind], props.kind !== 'kline' && IN_CARD.plot]
}

/**
 * 橫軸的一個字的 class：位置照順序，不寫的看不見。
 * @param index 第幾段
 * @returns 每一個 class
 */
function labelClass(index: number): Array<string | false> {
  const at =
    index === props.labels.length - 1 ? 'last' : index === 0 ? 'first' : ('middle' as const)
  return [LABELS[at], Boolean(skips.value?.[index]) && 'invisible']
}
</script>

<template>
  <figure
    :aria-label="title"
    :class="[
      'chart-figure',
      kind === 'kline' ? '[--slot:calc(var(--spacing)*2)]' : '[--slot:var(--spacing-icon)]',
      kind !== 'kline' && IN_CARD.figure,
    ]"
    :data-kind="kind"
    :data-stacked="stacked ? '' : undefined"
    data-ui="chart"
    role="img"
    :style="{ '--slots': labels.length }"
  >
    <!-- 圖例 -->
    <BaseLegend v-if="legend" :items="legend" />
    <!-- 刻度欄、名稱、捲動框與末端的字 -->
    <div :class="['flex items-start gap-line', kind !== 'kline' && IN_CARD.body]" data-body>
      <!-- 刻度欄：在捲動框的左邊 -->
      <div v-if="!right" :class="SIDE" data-axes>
        <div
          v-for="plot in plots"
          :key="plot.kind"
          :class="bandClass(plot.kind)"
          :data-axis="plot.kind"
        >
          <BaseChartColumn :marks="plot.y" />
        </div>
      </div>
      <!-- 繪圖區的名稱 -->
      <div v-if="plots.some((p) => p.name)" :class="[SIDE, NAMES]" data-names>
        <div
          v-for="plot in plots"
          :key="plot.kind"
          :class="bandClass(plot.kind)"
          :data-axis="plot.kind"
        >
          <b v-if="plot.name" :class="NAME">
            <BaseFractions>{{ plot.name }}</BaseFractions>
          </b>
        </div>
      </div>
      <!-- 捲動框：每一張繪圖區與橫軸的字 -->
      <div ref="scroll" :class="SCROLL" data-scroll>
        <div
          v-for="plot in plots"
          :key="plot.kind"
          :class="[bandClass(plot.kind), PLOT_WIDTH]"
          :data-plot="plot.kind"
        >
          <div v-if="plot.grid" :class="GRID.layer" data-grid>
            <i
              v-for="(tick, i) in plot.grid"
              :key="i"
              :class="tick.zero ? GRID.zero : GRID.line"
              :data-zero="tick.zero ? '' : undefined"
              :style="{ bottom: `${tick.at}%` }"
            />
          </div>
          <slot :name="plot.kind" />
        </div>
        <div ref="axis" class="relative h-4 tabular-nums" data-x>
          <span
            v-for="(label, i) in labels"
            :key="i"
            :class="labelClass(i)"
            :data-skip="skips?.[i] ? '' : undefined"
            :style="{ '--at': `${((i + 0.5) / labels.length) * 100}%` }"
          >
            <BaseFractions>{{ label }}</BaseFractions>
          </span>
        </div>
      </div>
      <!-- 刻度欄：在捲動框的右邊 -->
      <div v-if="right" :class="SIDE" data-axes>
        <div
          v-for="plot in plots"
          :key="plot.kind"
          :class="bandClass(plot.kind)"
          :data-axis="plot.kind"
        >
          <BaseChartColumn after :marks="plot.y" />
        </div>
      </div>
      <!-- 末端的字 -->
      <div v-if="plots.some((p) => p.end)" :class="SIDE" data-ends>
        <div
          v-for="plot in plots"
          :key="plot.kind"
          :class="bandClass(plot.kind)"
          :data-axis="plot.kind"
        >
          <BaseChartColumn v-if="plot.end" after :marks="plot.end" />
        </div>
      </div>
    </div>
  </figure>
</template>
