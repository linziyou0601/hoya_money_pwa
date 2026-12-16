<script setup lang="ts">
/** 徽章的挑選的一段：有問題時放在一欄裡，問題寫在欄下；按了一顆按鈕或一格送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { BadgeSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import BadgePicker from '@/components/pickers/BadgePicker.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: BadgeSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出換掉那一部分的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <!-- 帶著問題的一欄 -->
  <BaseField v-if="section.problem" :data-key="section.key" :problem="section.problem">
    <BadgePicker :picker="section.picker" @send="emit('send', $event)" />
  </BaseField>
  <!-- 只有挑選 -->
  <BadgePicker
    v-else
    :data-key="section.key"
    :picker="section.picker"
    @send="emit('send', $event)"
  />
</template>
