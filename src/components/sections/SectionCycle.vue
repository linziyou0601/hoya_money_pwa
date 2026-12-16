<script setup lang="ts">
/** 週期的挑選的一段：有問題時放在一欄裡，問題寫在欄下；按了一個可以按的送出按了之後的週期 */

import type { AppEvent } from '@/types/app'
import type { CycleSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import CyclePicker from '@/components/pickers/CyclePicker.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: CycleSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出按了之後的週期 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <!-- 帶著問題的一欄 -->
  <BaseField v-if="section.problem" :data-key="section.key" :problem="section.problem">
    <CyclePicker :cycle="section.cycle" @send="emit('send', $event)" />
  </BaseField>
  <!-- 只有挑選 -->
  <CyclePicker v-else :cycle="section.cycle" :data-key="section.key" @send="emit('send', $event)" />
</template>
