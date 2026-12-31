<script setup lang="ts">
/** 月曆：零件的月曆，按一天送出那一天，按上個月、下個月、上一年與下一年送出翻到哪一個月 */

import type { AppEvent } from '@/types/app'
import type { CalendarPickProps } from '@/types/widgets'

import BaseCalendar from '@/components/base/control/BaseCalendar.vue'

/** 屬性 */
const props = defineProps<{
  /** 月曆 */
  calendar: CalendarPickProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一天或翻到哪一個月的事件 */
  send: [event: AppEvent]
}>()

/**
 * 按了一天：送出那一天，日子由這裡補上。
 * @param day 那一天
 */
function pick(day: string): void {
  emit('send', { ...props.calendar.on.pick, value: day })
}
</script>

<template>
  <BaseCalendar
    :marks="calendar.marks"
    :month="calendar.month"
    :picked="calendar.picked"
    :today="calendar.today"
    :week-start="calendar.weekStart"
    :year="calendar.year"
    @next="emit('send', calendar.on.next)"
    @next-year="emit('send', calendar.on.nextYear)"
    @pick="pick"
    @prev="emit('send', calendar.on.prev)"
    @prev-year="emit('send', calendar.on.prevYear)"
  />
</template>
