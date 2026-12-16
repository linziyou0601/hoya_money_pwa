<script setup lang="ts">
/** 月曆的一段：一個月的每一天；按了一天送出那一天的事件，按了上個月與下個月送出翻到哪一個月的事件 */

import type { AppEvent } from '@/types/app'
import type { CalendarSection } from '@/types/sections'

import MonthPicker from '@/components/pickers/MonthPicker.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: CalendarSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一天或翻到哪一個月的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <MonthPicker :calendar="section.calendar" :data-key="section.key" @send="emit('send', $event)" />
</template>
