<script setup lang="ts">
/** 圖示的格子：零件的搜尋清單，一格一個只有圖示的按鈕，圖示畫成實心的，選取的那一格有底。分段時一段一段往下捲，打字時連標籤一起篩選。按了一格送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { IconGridProps, IconItem } from '@/types/widgets'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BasePicker from '@/components/base/list/BasePicker.vue'

/** 屬性 */
defineProps<{
  /** 圖示的格子 */
  grid: IconGridProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出換圖示的事件 */
  send: [event: AppEvent]
}>()

/**
 * 一格要比對的字：名稱與標籤。
 * @param item 一格
 * @returns 字
 */
function textOf(item: IconItem): string {
  return `${item.name} ${[item.tags ?? ''].flat().join(' ')}`
}
</script>

<template>
  <BasePicker
    grid
    :groups="grid.groups"
    :hint="grid.hint"
    :items="grid.items"
    :query="grid.query"
    :text-of="textOf"
  >
    <template #item="{ item }">
      <!-- 一格：只有圖示的按鈕，實心的圖示，選取的按下 -->
      <BaseButton
        :icon="item.icon"
        icon-only
        :name="item.name"
        :pressed="Boolean(item.selected)"
        solid
        @press="emit('send', item.on.press)"
      />
    </template>
  </BasePicker>
</template>
