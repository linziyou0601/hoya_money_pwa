<script setup lang="ts">
/** K 線與指標：每一根是開、高、低、收，收盤不低於開盤是增加的顏色，其餘是減少的顏色；值域貼著最低價與最高價，刻度在右邊，線和 K 棒同一個值域。最後一根的收盤是一條虛線，接到刻度欄裡的現價標籤。記號是 K 棒上方的標籤與指到最高價的針，自己的買賣是買賣的顏色，和相鄰的標籤疊到時往外推開。成交量畫在主圖最下面、淡色；副圖畫在下面，名稱在左上角，每一條線同一個值域，上下界之間有底、上下界各一條虛線。滑過一根時提示寫出開高低收、每一條線、成交量與副圖每一條線的值 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { KlineProps, LegendItem } from '@/types/parts'

import BaseChartFrame from '@/components/base/chart/BaseChartFrame.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import { useMeasure } from '@/composables/useMeasure'
import { klineOf, pinLiftsOf, pinOf } from '@/utils/parts/chart'
import { amountText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = withDefaults(defineProps<KlineProps>(), { lines: () => [], marks: () => [] })

/** 現價與上下界：最細的虛線，最弱的字的顏色 */
const DASH = 'stroke-faint stroke-(length:--stroke-hair) [stroke-dasharray:var(--dash)]'

/** 每一種 K 棒的顏色：影線是最細的線、實體是一塊 */
const DIRS = { down: 'text-down', up: 'text-up' }

/** 成交量的直條：淡色、上緣圓角，滑過那一根時變亮 */
const VOLUME =
  'absolute bottom-0 min-h-px rounded-t-bar opacity-(--opacity-wash) transition-[filter] [[data-col]:is(:hover,[data-hover])>&]:[filter:var(--filter-lit)]'

/** 成交量的顏色 */
const VOLUME_DIRS = { down: 'bg-down', up: 'bg-up' }

/** 記號：標籤在最高價的上方，下面一根最細的針指到最高價；最高價貼近圖的上緣時在最低價的下方，針在上面。和相鄰的標籤疊到時往外推開 --lift，沒有單位的數，針同時變長 */
const PINS = {
  above:
    'absolute -translate-x-1/2 -translate-y-line pb-[calc(var(--spacing-item)+var(--lift,0)*1px)] after:absolute after:bottom-0 after:left-1/2 after:h-[calc(var(--spacing-item)+var(--lift,0)*1px)] after:border-l-(length:--stroke-hair) after:border-l-faint',
  below:
    'absolute -translate-x-1/2 translate-y-line pt-[calc(var(--spacing-item)+var(--lift,0)*1px)] after:absolute after:top-0 after:left-1/2 after:h-[calc(var(--spacing-item)+var(--lift,0)*1px)] after:border-l-(length:--stroke-hair) after:border-l-faint',
}

/** 上下界之間的底 */
const ZONE = 'absolute inset-x-0 mt-item bg-fill'

/** 語系 */
const { locale, t } = useI18n()

/** 每一個記號往外推開的距離：量每一個標籤扣掉已經推開的距離，放回原處再推一次 */
const lifts = useMeasure(useTemplateRef<HTMLElement>('cols'), (el) =>
  pinLiftsOf(
    [...(el.parentElement?.querySelectorAll<HTMLElement>(':scope > [data-pin]') ?? [])].map(
      (pin) => {
        const box = pin.firstElementChild?.getBoundingClientRect() ?? new DOMRect()
        const below = pin.dataset.below !== undefined
        const back =
          (Number.parseFloat(pin.style.getPropertyValue('--lift')) || 0) * (below ? -1 : 1)
        return {
          below,
          bottom: box.bottom + back,
          left: box.left,
          right: box.right,
          top: box.top + back,
        }
      },
    ),
  ),
)

/** 主圖與副圖的每一塊 */
const chart = computed(() =>
  klineOf(props.candles, props.lines, Boolean(props.volume), props.panel),
)

/** 圖例：每一條線與成交量 */
const legend = computed((): LegendItem[] | undefined => {
  const keys: LegendItem[] = [
    ...props.lines.map(({ hue, name }): LegendItem => ({ hue, mark: 'line', name })),
    ...(props.volume ? [{ mark: 'wash' as const, name: t('parts.chart.volume') }] : []),
  ]
  return keys.length ? keys : undefined
})

/** 繪圖區：主圖的刻度線、刻度與現價的標籤，副圖的名稱與上下界的刻度 */
const plots = computed(() => {
  const { digits, panel, tag, ticks } = chart.value
  const close = props.candles.at(-1)?.c ?? 0
  const main = {
    grid: ticks.map(({ at, value }) => ({ at, zero: value === 0 })),
    kind: 'main' as const,
    y: [
      ...ticks
        .filter(({ shown }) => shown)
        .map(({ at, value }) => ({ at, text: amountText(value, locale.value, digits) })),
      {
        at: tag,
        kind: 'tag' as const,
        text: t('parts.chart.price', { price: amountText(close, locale.value, 2) }),
      },
    ],
  }
  return panel && props.panel
    ? [
        main,
        {
          kind: 'panel' as const,
          name: props.panel.name,
          y: panel.marks.map(({ at, value }) => ({ at, text: amountText(value, locale.value) })),
        },
      ]
    : [main]
})

/** 每一個記號：在第幾根、在上方或下方、位置 */
const pins = computed(() =>
  props.marks.flatMap((mark) => {
    const bar = props.candles[mark.at]
    return bar
      ? [{ mark, ...pinOf(bar, mark.at, props.candles.length, chart.value.at), label: bar.label }]
      : []
  }),
)

/**
 * 一根的提示：段的名稱、開高低收、每一條線、成交量與副圖的值。
 * @param index 第幾根
 * @returns data-tip 的值
 */
function barTip(index: number): string {
  const c = props.candles[index]
  if (!c) return tipOf([])
  const price = (v: number): string => amountText(v, locale.value, 2)
  const row = (name: string, value: string): string => t('parts.chart.value', { name, value })
  return tipOf([
    c.label,
    t('parts.chart.openHigh', { high: price(c.h), open: price(c.o) }),
    t('parts.chart.lowClose', { close: price(c.c), low: price(c.l) }),
    ...props.lines.flatMap((l) => {
      const v = l.values[index] ?? NaN
      return Number.isFinite(v) ? [row(l.name, price(v))] : []
    }),
    ...(props.volume ? [row(t('parts.chart.volume'), amountText(c.v ?? 0, locale.value))] : []),
    ...(props.panel?.lines ?? []).flatMap((l) => {
      const v = l.values[index] ?? NaN
      return Number.isFinite(v) ? [row(l.name, amountText(v, locale.value, 1))] : []
    }),
  ])
}
</script>

<template>
  <BaseChartFrame
    kind="kline"
    :labels="candles.map((c) => c.label)"
    :legend="legend"
    :plots="plots"
    right
    :title="title"
  >
    <!-- 主圖：K 棒、線、現價、成交量與記號 -->
    <template #main>
      <svg
        aria-hidden="true"
        class="chart-canvas"
        preserveAspectRatio="none"
        :viewBox="`0 0 ${candles.length * 10} 100`"
      >
        <g
          v-for="(body, i) in chart.bodies"
          :key="i"
          :class="DIRS[body.up ? 'up' : 'down']"
          :data-dir="body.up ? 'up' : 'down'"
        >
          <line
            class="stroke-current stroke-(length:--stroke-hair)"
            vector-effect="non-scaling-stroke"
            :x1="body.x"
            :x2="body.x"
            :y1="body.high"
            :y2="body.low"
          />
          <rect
            class="fill-current"
            :height="body.height"
            :width="body.width"
            :x="body.left"
            :y="body.top"
          />
        </g>
        <g v-for="(line, k) in lines" :key="k" :data-hue="line.hue">
          <polyline
            v-for="(points, j) in chart.lines[k]"
            :key="j"
            class="chart-stroke"
            :points="points"
            vector-effect="non-scaling-stroke"
          />
        </g>
        <line
          :class="DASH"
          data-price
          vector-effect="non-scaling-stroke"
          x1="0"
          :x2="candles.length * 10"
          :y1="chart.price"
          :y2="chart.price"
        />
      </svg>
      <div ref="cols" class="chart-slots" data-cols>
        <div v-for="(bar, i) in candles" :key="i" class="chart-slot" data-col :data-tip="barTip(i)">
          <i
            v-if="volume"
            :class="[VOLUME, VOLUME_DIRS[bar.c >= bar.o ? 'up' : 'down']]"
            :data-dir="bar.c >= bar.o ? 'up' : 'down'"
            data-wash
            :style="{
              height: `${chart.volumes[i] ?? 0}%`,
              left: '20%',
              width: '60%',
            }"
          />
        </div>
      </div>
      <span
        v-for="(pin, i) in pins"
        :key="i"
        :class="PINS[pin.below ? 'below' : 'above']"
        :data-below="pin.below ? '' : undefined"
        data-pin
        :data-tip="tipOf([pin.mark.name, pin.label, pin.mark.note])"
        :style="{
          left: `${pin.left}%`,
          [pin.below ? 'top' : 'bottom']: `${pin.place}%`,
          ...(lifts?.[i] ? { '--lift': lifts[i] } : {}),
        }"
      >
        <BaseChip :hue="pin.mark.hue" :name="pin.mark.name" :trade="pin.mark.trade" />
      </span>
    </template>
    <!-- 副圖：上下界之間的底、上下界與線 -->
    <template v-if="chart.panel" #panel>
      <i
        v-if="chart.panel.zone"
        :class="ZONE"
        data-zone
        :style="{ bottom: `${chart.panel.zone.bottom}%`, height: `${chart.panel.zone.height}%` }"
      />
      <svg
        aria-hidden="true"
        class="chart-canvas"
        preserveAspectRatio="none"
        :viewBox="`0 0 ${candles.length * 10} 100`"
      >
        <line
          v-for="(y, j) in chart.panel.bounds"
          :key="j"
          :class="DASH"
          data-bound
          vector-effect="non-scaling-stroke"
          x1="0"
          :x2="candles.length * 10"
          :y1="y"
          :y2="y"
        />
        <g v-for="(line, k) in panel?.lines" :key="k" :data-hue="line.hue">
          <polyline
            v-for="(points, j) in chart.panel.lines[k]"
            :key="j"
            class="chart-stroke"
            :points="points"
            vector-effect="non-scaling-stroke"
          />
        </g>
      </svg>
      <div class="chart-slots" data-cols>
        <div v-for="(_, i) in candles" :key="i" class="chart-slot" data-col :data-tip="barTip(i)" />
      </div>
    </template>
  </BaseChartFrame>
</template>
