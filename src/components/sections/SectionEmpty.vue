<script setup lang="ts">
/** 空的狀態的一段：最淡的大圖示、名稱與說明，有唯一能做的那一顆時放在下面，一律寫名稱 */

import type { AppEvent } from '@/types/app'
import type { EmptySection } from '@/types/sections'

import BaseEmpty from '@/components/base/list/BaseEmpty.vue'
import ActionButton from '@/components/blocks/ActionButton.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: EmptySection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一顆的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseEmpty :data-key="section.key" :icon="section.icon" :name="section.name" :note="section.note">
    <template v-if="section.action" #action>
      <ActionButton :action="section.action" named @send="emit('send', $event)" />
    </template>
  </BaseEmpty>
</template>
