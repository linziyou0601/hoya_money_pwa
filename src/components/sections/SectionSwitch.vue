<script setup lang="ts">
/** 換一種看法的切換鈕的一段：和表單的一排選項相同的畫法，不放進欄裡；按了一個選項送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { SwitchSection } from '@/types/sections'

import ChoiceSwitch from '@/components/fields/ChoiceSwitch.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: SwitchSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出選項的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <ChoiceSwitch
    :data-key="section.key"
    :name="section.name"
    :options="section.options"
    @send="emit('send', $event)"
  />
</template>
