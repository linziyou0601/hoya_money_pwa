<script setup lang="ts">
/** 怎麼算的推導圖：零件的推導圖，按了一個節點送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { FlowProps } from '@/types/parts'

import BaseFlow from '@/components/base/chart/BaseFlow.vue'

/** 屬性 */
defineProps<{
  /** 推導圖 */
  flow: FlowProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出節點的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseFlow v-bind="flow" @press="emit('send', $event)" />
</template>
