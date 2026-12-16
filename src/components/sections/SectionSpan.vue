<script setup lang="ts">
/** 期間的挑選的一段：一排建議的期間與自訂，自訂時多一排起與訖的按鈕；按了一顆送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { SpanSection } from '@/types/sections'

import SpanPicker from '@/components/pickers/SpanPicker.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: SpanSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一段期間或開月曆的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <SpanPicker :data-key="section.key" :picker="section.picker" @send="emit('send', $event)" />
</template>
