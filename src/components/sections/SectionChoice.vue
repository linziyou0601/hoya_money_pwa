<script setup lang="ts">
/** 一排選項的一段：表單的一欄，名稱、說明與問題寫在欄上，選項照個數與名稱的長短排；按了一個選項送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { ChoiceSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import ChoiceSwitch from '@/components/fields/ChoiceSwitch.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ChoiceSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出選項的事件 */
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
    <ChoiceSwitch
      :columns="section.columns"
      :equal="section.equal"
      :multi="section.multi"
      :name="section.label ?? section.name"
      :options="section.options"
      @send="emit('send', $event)"
    />
  </BaseField>
</template>
