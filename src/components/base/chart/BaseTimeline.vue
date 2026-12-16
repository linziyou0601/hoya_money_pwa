<script setup lang="ts">
/** 時間軸：一條刻度線，每一天一根短刻度，每個月的 1 號與 5 的倍數寫日子，今天一根強調色的線。流出的在刻度線上方、流入的在下方，每一件是一艘船與名稱；同一側靠太近的往外排一列，最多三列，排不下的只畫船身、名稱寫在提示。每一艘船往刻度線一條點線的引線，預設是最弱的字的顏色，可以改成那一件事的色系或不畫。第一次排好時今天捲到中間 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { TimelineLines, TimelineProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { useFade } from '@/composables/useFade'
import { usePin } from '@/composables/usePin'
import { dayAt, timelineOf } from '@/utils/parts/diagram'
import { amountText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = withDefaults(defineProps<TimelineProps>(), { lines: 'faint' })

/** 捲動框：拖曳中游標是握著的手 */
const SCROLL = 'chart-scroll data-dragging:cursor-grabbing data-dragging:select-none'

/** 繪圖區：一列的高是圖示的邊長，刻度線上方先留一列給今天、下方先留一列給日子；一天最少一個段落之間的間距寬，乘上縮放的倍數，左右各留面板的內距 */
const PLOT =
  'relative mx-panel box-content h-[calc((var(--above)+var(--below)+2)*var(--spacing-icon))] min-w-[calc(max(100cqw-2*var(--spacing-panel),var(--days)*var(--spacing-section))*var(--zoom,1))] py-item [--mid:calc((var(--above)+1)*var(--spacing-icon))]'

/** 一艘船與名稱：上方的往上數列、下方的往下數，名稱寫在右邊，太靠右緣時寫在左邊；滑過時變亮 */
const EVENT =
  'absolute flex h-icon items-center gap-line transition-[filter] hover:[filter:var(--filter-lit)] data-hover:[filter:var(--filter-lit)]'

/** 每一側與每一邊的位置 */
const PLACES = {
  above: 'top-[calc(var(--mid)-(var(--lane)+2)*var(--spacing-icon))]',
  below: 'top-[calc(var(--mid)+(var(--lane)+1)*var(--spacing-icon))]',
  flip: 'flex-row-reverse translate-x-[calc(-100%+var(--spacing-icon-small)/2)]',
  right: 'translate-x-[calc(var(--spacing-icon-small)/-2)]',
}

/** 引線：由船往刻度線一條最細的點線，長到刻度線 */
const LEAD =
  'before:absolute before:h-[calc((var(--lane)+1.5)*var(--spacing-icon))] before:border-l-(length:--stroke-hair) before:border-dotted'

/** 引線在哪一邊與往哪一側長 */
const LEAD_PLACES = {
  above: 'before:top-1/2',
  below: 'before:bottom-1/2',
  flip: 'before:right-[calc(var(--spacing-icon-small)/2)]',
  right: 'before:left-[calc(var(--spacing-icon-small)/2)]',
}

/** 每一種引線的顏色，不畫的沒有 */
const LEAD_PAINTS: Record<TimelineLines, string> = {
  faint: 'before:border-l-faint',
  hue: 'before:border-l-[color:var(--color-hue,var(--color-accent))]',
  none: '',
}

/** 語系 */
const { locale } = useI18n()

/** 捲動框 */
const scroll = useTemplateRef<HTMLElement>('scroll')

// 放不下時橫向捲動，還有東西的那一頭淡出
useFade(scroll)

// 有今天時，第一次排好時今天捲到中間
usePin(scroll, (el) =>
  props.today
    ? (el.scrollWidth * dayAt(props.from, props.to, props.today)) / 100 - el.clientWidth / 2
    : undefined,
)

/** 天數、上下兩側用到的列數、寫日子的那幾天與每一件事 */
const line = computed(() => timelineOf(props.from, props.to, props.events))

/**
 * 一艘船的 class：側、名稱寫在哪一邊與引線。
 * @param ship 一艘船
 * @param ship.side 在刻度線的上方或下方
 * @param ship.flip 名稱寫在左邊
 * @returns 每一個 class
 */
function shipClass(ship: { flip: boolean; side: 'above' | 'below' }): string[] {
  const edge = ship.flip ? 'flip' : 'right'
  const lead =
    props.lines === 'none'
      ? []
      : [LEAD, LEAD_PLACES[ship.side], LEAD_PLACES[edge], LEAD_PAINTS[props.lines]]
  return [EVENT, PLACES[ship.side], PLACES[edge], ...lead]
}
</script>

<template>
  <figure
    :aria-label="title"
    class="chart-figure"
    data-kind="timeline"
    :data-lines="lines"
    data-ui="chart"
    role="img"
    :style="{ '--above': line.above, '--below': line.below, '--days': line.days }"
  >
    <div ref="scroll" :class="SCROLL" data-scroll>
      <div :class="PLOT" data-plot>
        <!-- 刻度線 -->
        <i
          class="absolute inset-x-0 top-(--mid) border-t-(length:--stroke-hair) border-t-line"
          data-base
        />
        <!-- 每一天一根短刻度 -->
        <i
          v-for="i in line.days"
          :key="`tick${i}`"
          class="absolute top-[calc(var(--mid)-var(--spacing-line))] h-[calc(var(--spacing-line)*2)] border-l-(length:--stroke-hair) border-l-faint"
          data-tick
          :style="{ left: `${((i - 0.5) / line.days) * 100}%` }"
        />
        <!-- 寫日子的那幾天 -->
        <span
          v-for="date in line.dates"
          :key="`date${date.at}`"
          class="absolute top-[calc(var(--mid)+var(--spacing-line))] -translate-x-1/2 whitespace-nowrap tabular-nums"
          data-date
          :style="{ left: `${date.at}%` }"
        >
          {{ date.day === 1 ? `${date.month}/1` : date.day }}
        </span>
        <!-- 今天 -->
        <i
          v-if="today"
          class="absolute top-[calc(var(--mid)-var(--spacing-icon))] h-[calc(var(--spacing-icon)+var(--spacing-line))] -translate-x-1/2 border-l-(length:--stroke-line) border-l-accent"
          data-today
          :style="{ left: `${dayAt(from, to, today)}%` }"
        />
        <!-- 每一件事 -->
        <div
          v-for="(ship, i) in line.ships"
          :key="`ship${i}`"
          :class="shipClass(ship)"
          data-event
          :data-flip="ship.flip ? '' : undefined"
          :data-hue="ship.hue"
          :data-side="ship.side"
          :data-tip="
            tipOf([
              ship.name,
              ship.day,
              typeof ship.value === 'number' ? amountText(ship.value, locale) : ship.note,
            ])
          "
          :style="{ '--lane': Math.max(0, ship.lane), left: `${ship.at}%` }"
        >
          <i
            class="h-[calc(var(--spacing-icon-small)/2)] w-icon-small flex-none bg-(--color-hue,var(--color-accent)) [clip-path:polygon(0_0,100%_0,78%_100%,22%_100%)]"
          />
          <span v-if="ship.lane >= 0" class="whitespace-nowrap">
            <BaseFractions>{{ ship.name }}</BaseFractions>
          </span>
        </div>
      </div>
    </div>
  </figure>
</template>
