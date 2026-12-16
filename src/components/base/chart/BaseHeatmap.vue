<script setup lang="ts">
/** 熱度月曆：一週一欄、一天一格，值愈大愈深，大於零的照四分位分四級，零是空格；上面寫月份、左邊隔一天寫星期，下面是由淺到深的圖例。放不下時橫向捲動，一開始捲到最右邊最近的那幾週，還有東西的那一頭淡出 */

import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import type { HeatmapProps } from '@/types/parts'

import { useFade } from '@/composables/useFade'
import { usePin } from '@/composables/usePin'
import { heatmapOf } from '@/utils/parts/diagram'
import { amountText, monthShort, tipOf, weekdayNames } from '@/utils/parts/format'

/** 屬性 */
const props = withDefaults(defineProps<HeatmapProps>(), { weekStart: 1 })

/** 捲動框：佔剩下的寬 */
const SCROLL = 'chart-scroll flex-[1_1_0]'

/** 一格：小的圖示的邊長、長條的圓角 */
const CELL = 'size-icon-small rounded-bar'

/** 每一級的樣子：零只有一圈框線、沒有底，其餘四級是那一個色系或強調色、由淡到深 */
const LEVELS = [
  'shadow-[inset_0_0_0_1px_var(--color-line)]',
  'bg-(--color-hue,var(--color-accent)) opacity-40',
  'bg-(--color-hue,var(--color-accent)) opacity-60',
  'bg-(--color-hue,var(--color-accent)) opacity-80',
  'bg-(--color-hue,var(--color-accent))',
]

/** 語系 */
const { locale, t } = useI18n()

/** 捲動框 */
const scroll = useTemplateRef<HTMLElement>('scroll')

// 放不下時橫向捲動，還有東西的那一頭淡出
useFade(scroll)

// 一開始捲到最右邊
usePin(scroll, (el) => el.scrollWidth)

/** 週數、每一週的月份與每一格 */
const heat = computed(() => heatmapOf(props.from, props.values, props.weekStart))

/** 一週每一天的名稱：照語系最短的寫法 */
const weekdays = computed(() => weekdayNames(locale.value, props.weekStart))
</script>

<template>
  <figure
    :aria-label="title"
    class="chart-figure"
    :data-hue="hue"
    data-kind="heatmap"
    data-ui="chart"
    role="img"
    :style="{ '--weeks': heat.weeks }"
  >
    <!-- 星期與每一週 -->
    <div class="flex items-start gap-line" data-body>
      <!-- 星期：隔一天寫一個 -->
      <div
        class="grid flex-none grid-rows-[repeat(7,var(--spacing-icon-small))] gap-y-hair pt-[calc(var(--spacing)*4+var(--spacing-item))]"
        data-days
      >
        <span
          v-for="(day, i) in weekdays"
          :key="i"
          :class="['flex items-center', i % 2 === 1 && 'invisible']"
          :data-skip="i % 2 === 1 ? '' : undefined"
        >
          {{ day }}
        </span>
      </div>
      <!-- 捲動框：月份與每一格 -->
      <div ref="scroll" :class="SCROLL" data-scroll>
        <div class="relative h-4" data-months>
          <template v-for="(first, w) in heat.months" :key="w">
            <span
              v-if="first"
              class="absolute left-[calc(var(--week)*(var(--spacing-icon-small)+var(--spacing-hair)))] whitespace-nowrap"
              :style="{ '--week': w }"
            >
              {{
                t('parts.chart.month', {
                  month: Number(first.slice(5, 7)),
                  name: monthShort(locale, Number(first.slice(0, 4)), Number(first.slice(5, 7))),
                })
              }}
            </span>
          </template>
        </div>
        <div
          class="grid auto-cols-(--spacing-icon-small) grid-flow-col grid-rows-[repeat(7,var(--spacing-icon-small))] gap-hair"
          data-cells
        >
          <template v-for="(cell, k) in heat.cells" :key="k">
            <i v-if="cell === undefined" :class="[CELL, 'invisible']" data-out />
            <i
              v-else
              :class="[CELL, LEVELS[cell.level]]"
              :data-level="cell.level"
              :data-tip="tipOf([cell.day, amountText(cell.value, locale)])"
            />
          </template>
        </div>
      </div>
    </div>
    <!-- 由淺到深的圖例 -->
    <figcaption class="flex items-center justify-end gap-hair">
      {{ t('parts.chart.less') }}
      <i v-for="(look, level) in LEVELS" :key="level" :class="[CELL, look]" :data-level="level" />
      {{ t('parts.chart.more') }}
    </figcaption>
  </figure>
</template>
