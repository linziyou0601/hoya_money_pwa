<script setup lang="ts">
/** 記帳單的表頭的一段：總金額、日期與時間的小籤、備註與用過的備註；按了總金額、小籤或打了備註各送出自己的事件 */

import type { AppEvent } from '@/types/app'
import type { EntryHeadSection } from '@/types/sections'

import EntryHead from '@/components/sheet/EntryHead.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: EntryHeadSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出開數字鍵盤、彈出挑選或修改備註的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <EntryHead :data-key="section.key" :head="section.head" @send="emit('send', $event)" />
</template>
