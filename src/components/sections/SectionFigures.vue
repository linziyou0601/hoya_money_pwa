<script setup lang="ts">
/** 數字卡的一段：幾張數字卡並排；按了一張送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { FiguresSection } from '@/types/sections'

import NumberCards from '@/components/cards/NumberCards.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: FiguresSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一張的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <NumberCards :cards="section.cards" :data-key="section.key" @send="emit('send', $event)" />
</template>
