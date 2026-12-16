<script setup lang="ts">
/** 搜尋清單的一段：每一個項目畫成清單的列，名稱與說明都比對；按了一列送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { SearchSection } from '@/types/sections'

import SearchList from '@/components/pickers/SearchList.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: SearchSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出選取那一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <SearchList :data-key="section.key" :list="section.list" @send="emit('send', $event)" />
</template>
