<script setup lang="ts">
/** 錢的流向：左邊每一項流入，流進中間，再分流到右邊每一項流出；帶子的粗細照金額，流入是流入的顏色、流出是流出的顏色。流入比流出多時右邊多一項結餘，流出比流入多時左邊多一項超支，都是轉移的顏色。照放它的地方的寬畫，字寫在柱的外側，一項至少兩行字高；字先量寬，一邊最多佔三成，太長的名稱省略，提示寫出完整的；SVG 的字照原樣寫，小數不縮小 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { SankeyProps } from '@/types/parts'

import { useMeasure } from '@/composables/useMeasure'
import { fitOf, sankeyOf, sankeySides } from '@/utils/parts/diagram'
import { amountText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<SankeyProps>()

/** SVG 的命名空間 */
const SVG_NS = 'http://www.w3.org/2000/svg'

/** 一邊的字最多佔放它的寬的幾成 */
const MOST = 0.3

/** 一項的字：註記字、字的顏色 */
const TEXT = 'fill-text text-note'

/** 一項的名稱：加粗的註記字 */
const NAME = 'text-note-strong'

/** 每一種帶子與柱的顏色：流入、流出、結餘或超支，中間的合計是字的顏色 */
const PAINTS = {
  in: 'fill-inflow',
  mid: 'fill-text',
  out: 'fill-outflow',
  rest: 'fill-transfer',
}

/** 語系 */
const { locale, t } = useI18n()

/** 放它的寬、一行字的高、柱的寬與兩邊每一項放得下的名稱與字佔的寬 */
const box = useMeasure(useTemplateRef<HTMLElement>('figure'), measure)

/** 兩邊的每一項：流入與超支在左邊，流出與結餘在右邊；寫成字的值沒有給時照值加上千分位 */
const sides = computed(() =>
  sankeySides(
    props.ins,
    props.outs,
    { over: t('parts.chart.over'), rest: t('parts.chart.rest') },
    (value) => amountText(value, locale.value),
  ),
)

/** 版面：量到寬之後才有 */
const layout = computed(() => {
  const b = box.value
  if (!b) return undefined
  const widest = (xs: Array<{ width: number }>): number => Math.max(0, ...xs.map((x) => x.width))
  return sankeyOf(
    { left: widest(b.left), line: b.line, right: widest(b.right), thick: b.thick, width: b.width },
    sides.value.left.map((x) => x.value),
    sides.value.right.map((x) => x.value),
  )
})

/**
 * 量：放它的寬、一行字的高、柱的寬，與兩邊每一項的名稱放進一邊最多的寬之後，名稱與值寬的那一行。
 * @param el 整張圖
 * @returns 量到的，還沒有寬時沒有
 */
function measure(el: HTMLElement):
  | {
      left: Array<{ name: string; width: number }>
      line: number
      right: Array<{ name: string; width: number }>
      thick: number
      width: number
    }
  | undefined {
  const width = el.clientWidth
  const plot = el.querySelector('svg')
  if (!width || !plot) return undefined

  // 一段量字的字：名稱加粗、值一般
  const probe = document.createElementNS(SVG_NS, 'text')
  const name = document.createElementNS(SVG_NS, 'tspan')
  const value = document.createElementNS(SVG_NS, 'tspan')
  probe.setAttribute('class', TEXT)
  name.setAttribute('class', NAME)
  probe.append(name, value)
  plot.append(probe)
  const widthOf = (tspan: SVGTSpanElement, text: string): number => {
    tspan.textContent = text
    return tspan.getComputedTextLength()
  }
  const fitted = (
    xs: Array<{ name: string; text: string }>,
  ): Array<{ name: string; width: number }> =>
    xs.map((x) => {
      const shown = fitOf(x.name, width * MOST, (s) => widthOf(name, s))
      return { name: shown, width: Math.max(widthOf(name, shown), widthOf(value, x.text)) }
    })
  const left = fitted(sides.value.left)
  const right = fitted(sides.value.right)
  probe.remove()

  // 一行字的高與柱的寬
  const bar = el.querySelector('[data-bar]')
  return {
    left,
    line: parseFloat(getComputedStyle(el).lineHeight),
    right,
    thick: bar?.getBoundingClientRect().width || 1,
    width,
  }
}
</script>

<template>
  <figure
    ref="figure"
    :aria-label="name"
    class="relative m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item text-note text-dim"
    data-kind="sankey"
    data-ui="chart"
  >
    <!-- 帶子、柱與字 -->
    <svg
      :aria-label="name"
      class="block h-auto w-full overflow-visible"
      role="img"
      :viewBox="layout ? `0 0 ${box?.width} ${layout.height}` : undefined"
    >
      <template v-if="layout && box">
        <path
          v-for="(at, i) in layout.ins"
          :key="`path-in${i}`"
          :class="['opacity-(--opacity-wash)', PAINTS[sides.left[i]?.kind ?? 'in']]"
          :d="at.path"
          :data-kind="sides.left[i]?.kind"
        />
        <path
          v-for="(at, i) in layout.outs"
          :key="`path-out${i}`"
          :class="['opacity-(--opacity-wash)', PAINTS[sides.right[i]?.kind ?? 'out']]"
          :d="at.path"
          :data-kind="sides.right[i]?.kind"
        />
        <rect
          v-for="(at, i) in layout.ins"
          :key="`rect-in${i}`"
          :class="PAINTS[sides.left[i]?.kind ?? 'in']"
          :data-kind="sides.left[i]?.kind"
          :height="at.t"
          :width="box.thick"
          :x="at.x"
          :y="at.y"
        />
        <rect
          v-for="(at, i) in layout.outs"
          :key="`rect-out${i}`"
          :class="PAINTS[sides.right[i]?.kind ?? 'out']"
          :data-kind="sides.right[i]?.kind"
          :height="at.t"
          :width="box.thick"
          :x="at.x"
          :y="at.y"
        />
        <rect
          :class="PAINTS.mid"
          data-kind="mid"
          :height="layout.mid.height"
          :width="box.thick"
          :x="layout.mid.x"
          :y="layout.mid.y"
        />
        <text
          v-for="(at, i) in layout.ins"
          :key="`text-in${i}`"
          :class="TEXT"
          :data-tip="tipOf([`${sides.left[i]?.name} ${sides.left[i]?.text}`])"
          dominant-baseline="central"
          text-anchor="end"
        >
          <tspan :class="NAME" data-name :x="at.text.x" :y="at.text.y - box.line / 2">
            {{ box.left[i]?.name }}
          </tspan>
          <tspan :x="at.text.x" :y="at.text.y + box.line / 2">{{ sides.left[i]?.text }}</tspan>
        </text>
        <text
          :class="TEXT"
          :data-tip="tipOf([middle])"
          dominant-baseline="central"
          text-anchor="middle"
        >
          <tspan :class="NAME" data-name :x="layout.head.x" :y="layout.head.y - box.line / 2">
            {{ middle }}
          </tspan>
          <tspan :x="layout.head.x" :y="layout.head.y + box.line / 2" />
        </text>
        <text
          v-for="(at, i) in layout.outs"
          :key="`text-out${i}`"
          :class="TEXT"
          :data-tip="tipOf([`${sides.right[i]?.name} ${sides.right[i]?.text}`])"
          dominant-baseline="central"
          text-anchor="start"
        >
          <tspan :class="NAME" data-name :x="at.text.x" :y="at.text.y - box.line / 2">
            {{ box.right[i]?.name }}
          </tspan>
          <tspan :x="at.text.x" :y="at.text.y + box.line / 2">{{ sides.right[i]?.text }}</tspan>
        </text>
      </template>
    </svg>
    <!-- 量柱的寬的量尺：長條的粗細，看不見 -->
    <i class="invisible absolute h-0 w-bar" data-bar />
  </figure>
</template>
