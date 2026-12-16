<script setup lang="ts">
/** 圖示的格子的一段：一格一個只有圖示的按鈕，可以打字篩選；按了一格送出換圖示的事件 */

import type { AppEvent } from '@/types/app'
import type { IconsSection } from '@/types/sections'

import IconGrid from '@/components/pickers/IconGrid.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: IconsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出換圖示的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <IconGrid :data-key="section.key" :grid="section.grid" @send="emit('send', $event)" />
</template>
