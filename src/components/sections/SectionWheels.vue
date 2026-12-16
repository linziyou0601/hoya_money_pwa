<script setup lang="ts">
/** 一排滾輪的一段：有名稱時放在一欄裡，名稱、說明與問題寫在欄上；捲動停下時送出停在的那一格的事件 */

import type { AppEvent } from '@/types/app'
import type { WheelsSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import TimeWheels from '@/components/pickers/TimeWheels.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: WheelsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出停在的那一格的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <!-- 放在一欄裡的滾輪 -->
  <BaseField
    v-if="section.name"
    :data-key="section.key"
    :name="section.label ?? section.name"
    :note="section.note"
    :problem="section.problem"
  >
    <TimeWheels :wheels="section" @send="emit('send', $event)" />
  </BaseField>
  <!-- 只有滾輪 -->
  <TimeWheels v-else :data-key="section.key" :wheels="section" @send="emit('send', $event)" />
</template>
