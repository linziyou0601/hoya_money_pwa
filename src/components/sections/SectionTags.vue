<script setup lang="ts">
/** 標籤的挑選的一段：有名稱時放在一欄裡，名稱、說明與問題寫在欄上；打字送出關鍵字，按 Enter 送出加上打的那一個，按了選了的標籤送出少了它的每一個 */

import type { AppEvent } from '@/types/app'
import type { TagsSection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import TagPicker from '@/components/pickers/TagPicker.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: TagsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出關鍵字或選了之後的每一個標籤 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <!-- 放在一欄裡的標籤挑選 -->
  <BaseField
    v-if="section.name"
    :data-key="section.key"
    :name="section.label ?? section.name"
    :note="section.note"
    :problem="section.problem"
  >
    <TagPicker :picker="section.tags" @send="emit('send', $event)" />
  </BaseField>
  <!-- 只有挑選 -->
  <TagPicker v-else :data-key="section.key" :picker="section.tags" @send="emit('send', $event)" />
</template>
