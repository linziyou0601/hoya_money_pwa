<script setup lang="ts">
/** 清單的一段：每一列畫成清單的列，放在設定的卡裡時列排成一張卡；按了一列送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { ListSection } from '@/types/sections'

import BaseList from '@/components/base/list/BaseList.vue'
import BaseSettings from '@/components/base/list/BaseSettings.vue'
import ListRow from '@/components/rows/ListRow.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ListSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <!-- 放在設定的卡裡的清單 -->
  <BaseSettings v-if="section.card" :data-key="section.key">
    <ListRow
      v-for="(row, i) in section.rows"
      :key="row.key ?? i"
      :row="row"
      @send="emit('send', $event)"
    />
  </BaseSettings>
  <!-- 一般的清單 -->
  <BaseList v-else :data-key="section.key">
    <ListRow
      v-for="(row, i) in section.rows"
      :key="row.key ?? i"
      :row="row"
      @send="emit('send', $event)"
    />
  </BaseList>
</template>
