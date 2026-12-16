<script setup lang="ts">
/** 搜尋那一頁最上面的一格：放大鏡、輸入與清除；打字時送出打的字，按了清除送出空的字；帶著 data-first，打開這一頁時游標放進來 */

import type { AppEvent } from '@/types/app'
import type { FindSection } from '@/types/sections'

import BaseSearch from '@/components/base/control/BaseSearch.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: FindSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出打字的事件 */
  send: [event: AppEvent]
}>()

/**
 * 打字或清除：送出打的字，打的字由這裡補上。
 * @param value 打的字，清除時是空的
 */
function type(value: string): void {
  emit('send', { ...props.section.on.change, value })
}
</script>

<template>
  <BaseSearch
    data-first
    :data-key="section.key"
    :hint="section.hint"
    :query="section.value"
    @update:query="type"
  />
</template>
