<script setup lang="ts">
/** 一排按鈕的一段：每一顆動作一律寫名稱，一排等寬、放不下時換行；按了一顆送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { ButtonsSection } from '@/types/sections'

import BaseActions from '@/components/base/control/BaseActions.vue'
import ActionButton from '@/components/blocks/ActionButton.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ButtonsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出動作的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseActions :data-key="section.key">
    <ActionButton
      v-for="(action, i) in section.actions"
      :key="action.key ?? i"
      :action="action"
      named
      @send="emit('send', $event)"
    />
  </BaseActions>
</template>
