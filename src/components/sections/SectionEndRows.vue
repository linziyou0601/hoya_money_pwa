<script setup lang="ts">
/** 從與到的一段：設定的卡裡一端一列，選了科目的那一端下面是數字與幣別；按了一列或一格送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { EndRowsSection } from '@/types/sections'

import EndRows from '@/components/sheet/EndRows.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: EndRowsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一列或那一格的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <EndRows :data-key="section.key" :rows="section.rows" @send="emit('send', $event)" />
</template>
