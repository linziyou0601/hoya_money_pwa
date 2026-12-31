<script setup lang="ts">
/** 月曆：一個月的格子。上面是上一年、上個月、年月、下個月、下一年，下面七欄，第一列是星期幾、其餘每一天一顆按鈕，一週由指定的那一天開始。別的月份的日子最淡，今天的字是強調色、加粗，選取的那一天的底是強調色，有交易的日子下面一個點。按一天發出 pick，按上個月、下個月、上一年與下一年發出 prev、next、prevYear、nextYear */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { CalendarDay, CalendarProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { monthGrid, monthShort, weekdayNames } from '@/utils/parts/format'

/** 屬性 */
const props = withDefaults(defineProps<CalendarProps>(), { marks: () => [], weekStart: 0 })

/** 事件 */
const emit = defineEmits<{
  /** 按了一天：那一天 */
  pick: [day: string]
  /** 按了上個月 */
  prev: []
  /** 按了下個月 */
  next: []
  /** 按了上一年 */
  prevYear: []
  /** 按了下一年 */
  nextYear: []
}>()

/** 放在面板或內容裡時：上一年與下一年的透明按鈕往外推，箭頭和內容的左右緣對齊 */
const PUSH = {
  next: '[:is([data-ui=panel],[data-body])_&]:me-[calc((var(--spacing-icon)-var(--spacing-control))/2)]',
  prev: '[:is([data-ui=panel],[data-body])_&]:ms-[calc((var(--spacing-icon)-var(--spacing-control))/2)]',
}

/** 每一天都有的樣子：一顆按鈕高、按鈕的圓角，數字置中、等寬，焦點框畫在外面 */
const DAY =
  'relative m-0 box-border grid min-h-control cursor-pointer appearance-none place-items-center rounded-control border-0 p-0 tabular-nums focus-visible:focus-ring'

/** 有交易的日子：下面一個字的顏色的點 */
const MARK = 'after:absolute after:bottom-hair after:size-line after:rounded-pill after:bg-current'

/** 語系 */
const { locale, t } = useI18n()

/** 每一天，一週一列攤平 */
const days = computed(() => monthGrid(props.year, props.month, props.weekStart).flat())

/** 一週每一天的名稱：照語系最短的寫法 */
const weekdays = computed(() => weekdayNames(locale.value, props.weekStart))

/** 年月：代進年、月與語系的月份簡稱 */
const title = computed(() =>
  t('parts.calendar.month', {
    month: props.month,
    name: monthShort(locale.value, props.year, props.month),
    year: props.year,
  }),
)

/**
 * 一天的樣子：底、字的顏色與字級各一個 class。選取的底是強調色、字是強調色上的字，今天的字是強調色、加粗，別的月份的字最淡。
 * @param cell 那一天
 * @returns class
 */
function dayClass(cell: CalendarDay): string[] {
  const picked = cell.day === props.picked
  const today = cell.day === props.today
  return [
    DAY,
    picked ? 'bg-accent' : 'bg-transparent hover:bg-fill-hover',
    picked
      ? 'text-accent-ink'
      : today
        ? 'text-(color:--tone-sky)'
        : cell.inside
          ? 'text-text'
          : 'text-faint',
    today ? 'text-note-strong' : 'text-note',
    props.marks.includes(cell.day) ? MARK : '',
  ]
}
</script>

<template>
  <div class="grid min-w-0 gap-item" data-ui="calendar">
    <!-- 上一年、上個月、年月、下個月、下一年 -->
    <header class="flex items-center gap-item text-body-strong tabular-nums">
      <!-- 上一年 -->
      <BaseButton
        :class="PUSH.prev"
        icon="ph:caret-double-left"
        icon-only
        kind="ghost"
        :name="$t('parts.calendar.prevYear')"
        @press="emit('prevYear')"
      />
      <!-- 上個月 -->
      <BaseButton
        icon="ph:caret-left"
        icon-only
        kind="ghost"
        :name="$t('parts.calendar.prev')"
        @press="emit('prev')"
      />
      <!-- 年月 -->
      <b class="flex-1 text-center [font:inherit]">
        <BaseFractions>{{ title }}</BaseFractions>
      </b>
      <!-- 下個月 -->
      <BaseButton
        icon="ph:caret-right"
        icon-only
        kind="ghost"
        :name="$t('parts.calendar.next')"
        @press="emit('next')"
      />
      <!-- 下一年 -->
      <BaseButton
        :class="PUSH.next"
        icon="ph:caret-double-right"
        icon-only
        kind="ghost"
        :name="$t('parts.calendar.nextYear')"
        @press="emit('nextYear')"
      />
    </header>
    <!-- 七欄：星期幾與每一天 -->
    <div class="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-hair" data-grid>
      <!-- 星期幾 -->
      <span
        v-for="(name, i) in weekdays"
        :key="`w${i}`"
        class="text-center text-micro text-dim"
        data-week
      >
        <BaseFractions>{{ name }}</BaseFractions>
      </span>
      <!-- 每一天 -->
      <button
        v-for="cell in days"
        :key="cell.day"
        :aria-current="cell.day === today ? 'date' : undefined"
        :aria-label="cell.day"
        :aria-pressed="cell.day === picked ? 'true' : undefined"
        :class="dayClass(cell)"
        :data-day="cell.day"
        :data-mark="marks.includes(cell.day) ? '' : undefined"
        :data-out="cell.inside ? undefined : ''"
        type="button"
        @click="emit('pick', cell.day)"
      >
        {{ Number(cell.day.slice(8)) }}
      </button>
    </div>
  </div>
</template>
