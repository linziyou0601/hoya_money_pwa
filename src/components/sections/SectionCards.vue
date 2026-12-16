<script setup lang="ts">
/** 分開的清單的一段：每一列是一張卡，卡和卡之間隔一個項目的間距；按了一列送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { CardsSection } from '@/types/sections'

import BaseCards from '@/components/base/list/BaseCards.vue'
import ListRow from '@/components/rows/ListRow.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: CardsSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseCards :data-key="section.key">
    <ListRow
      v-for="(row, i) in section.rows"
      :key="row.key ?? i"
      :row="row"
      @send="emit('send', $event)"
    />
  </BaseCards>
</template>
