<script setup lang="ts">
/** 一排可以按的籤的一段：放不下時橫向捲動；按了一顆送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { ChipsSection } from '@/types/sections'

import SuggestChips from '@/components/fields/SuggestChips.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ChipsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一顆的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <SuggestChips :data-key="section.key" :items="section.items" @send="emit('send', $event)" />
</template>
