<script setup lang="ts">
/** 開關的一段：表單的一欄，名稱、說明與問題寫在欄上，開關在下；按了送出換開關的事件，開或關由這裡補上 */

import type { AppEvent } from '@/types/app'
import type { ToggleSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import BaseToggle from '@/components/base/control/BaseToggle.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: ToggleSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出換開關的事件 */
  send: [event: AppEvent]
}>()

/**
 * 換了開關：送出修改的事件，開或關由這裡補上。
 * @param value 換成開或關
 */
function change(value: boolean): void {
  emit('send', { ...props.section.on.change, value })
}
</script>

<template>
  <BaseField
    :data-key="section.key"
    :name="section.label ?? section.name"
    :note="section.note"
    :problem="section.problem"
  >
    <BaseToggle :name="section.name" :on="section.value" @update:on="change" />
  </BaseField>
</template>
