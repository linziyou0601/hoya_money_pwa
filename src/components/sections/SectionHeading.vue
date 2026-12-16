<script setup lang="ts">
/** 小標的一段：名稱在左，有動作時靠右一顆按鈕，按了送出動作的事件 */

import type { AppEvent } from '@/types/app'
import type { HeadingSection } from '@/types/sections'

import BaseHeading from '@/components/base/list/BaseHeading.vue'
import ActionButton from '@/components/blocks/ActionButton.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: HeadingSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出動作的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseHeading :data-key="section.key" :name="section.name">
    <ActionButton v-if="section.action" :action="section.action" @send="emit('send', $event)" />
  </BaseHeading>
</template>
