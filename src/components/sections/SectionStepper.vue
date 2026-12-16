<script setup lang="ts">
/** 加減的一段：表單的一欄，名稱、說明與問題寫在欄上，減、現在的值與加排成一列；按了減或加送出自己的事件 */

import type { AppEvent } from '@/types/app'
import type { StepperSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import StepRow from '@/components/fields/StepRow.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: StepperSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出減或加的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseField
    :data-key="section.key"
    :name="section.label ?? section.name"
    :note="section.note"
    :problem="section.problem"
  >
    <StepRow :step="section" @send="emit('send', $event)" />
  </BaseField>
</template>
