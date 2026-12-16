<script setup lang="ts">
/** 推導圖的一段：怎麼算的推導圖；按了一個節點送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { FlowSection } from '@/types/sections'

import HowFlow from '@/components/flows/HowFlow.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: FlowSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出節點的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <HowFlow :data-key="section.key" :flow="section.flow" @send="emit('send', $event)" />
</template>
