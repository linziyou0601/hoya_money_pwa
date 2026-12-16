<script setup lang="ts">
/** 搜尋清單：零件的搜尋清單，每一個項目畫成清單的列，名稱與說明都比對。打字時有層的項目變成平的清單，不畫樹的層。按了一列送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { ListRowProps, SearchListProps } from '@/types/widgets'

import BasePicker from '@/components/base/list/BasePicker.vue'
import ListRow from '@/components/rows/ListRow.vue'

/** 屬性 */
defineProps<{
  /** 搜尋清單 */
  list: SearchListProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出選取那一列的事件 */
  send: [event: AppEvent]
}>()

/**
 * 一個項目要比對的字：名稱與說明。
 * @param item 一個項目
 * @returns 字
 */
function textOf(item: ListRowProps): string {
  return `${item.name} ${item.note ?? ''}`
}

/**
 * 畫出來的一列：打字時不畫樹的層。
 * @param item 一個項目
 * @param query 打的字
 * @returns 列的屬性
 */
function rowOf(item: ListRowProps, query: string): ListRowProps {
  return query ? { ...item, depth: undefined } : item
}
</script>

<template>
  <BasePicker :hint="list.hint" :items="list.items" :query="list.query" :text-of="textOf">
    <template #item="{ item, query }">
      <!-- 一列：按了送出它的事件 -->
      <ListRow :row="rowOf(item, query)" @send="emit('send', $event)" />
    </template>
  </BasePicker>
</template>
