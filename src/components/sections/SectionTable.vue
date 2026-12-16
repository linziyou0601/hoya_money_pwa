<script setup lang="ts">
/** 結果的表的一段：鏡頭的結果畫成表；按了欄名送出排序的事件，按了一列送出那一列的事件 */

import type { AppEvent } from '@/types/app'
import type { TableSection } from '@/types/sections'

import ResultTable from '@/components/results/ResultTable.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: TableSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出排序或一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <ResultTable :data-key="section.key" :table="section.table" @send="emit('send', $event)" />
</template>
