<script setup lang="ts">
/** 一樣東西的詳細的一段：它在島上的樣子、名稱、大的數字與幾列；按了一列送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { DetailSection } from '@/types/sections'

import DetailCard from '@/components/cards/DetailCard.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: DetailSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <DetailCard :card="section.card" :data-key="section.key" @send="emit('send', $event)" />
</template>
