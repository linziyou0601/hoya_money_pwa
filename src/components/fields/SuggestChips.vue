<script setup lang="ts">
/** 建議與快速選擇：一排建議的籤，沒有底、一圈框線，選取的是強調色；放不下時橫向捲動，換行的排成幾行；按了一顆送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { SuggestItem } from '@/types/widgets'

import BaseStrip from '@/components/base/control/BaseStrip.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'

/** 屬性 */
const props = defineProps<{
  /** 每一顆 */
  items: SuggestItem[]
  /** 放不下時換行 */
  wrap?: boolean
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一顆的事件 */
  send: [event: AppEvent]
}>()

/**
 * 按了一顆：有事件的送出它的事件。
 * @param index 第幾顆
 */
function press(index: number): void {
  const event = props.items[index]?.on?.press
  if (event) emit('send', event)
}
</script>

<template>
  <BaseStrip :wrap="wrap">
    <!-- 每一顆：建議的籤，選取的按下 -->
    <BaseChip
      v-for="(item, i) in items"
      :key="item.key ?? item.name"
      :icon="item.icon"
      :name="item.name"
      press
      :pressed="Boolean(item.selected)"
      suggest
      :tail="item.tail"
      @press="press(i)"
    />
  </BaseStrip>
</template>
