<script setup lang="ts">
/** 一排滾輪：一欄一個零件的滾輪，滾輪之間是分隔的字，選了的那一格捲到正中間。捲動停下時送出停在的那一格的事件 */

import type { AppEvent } from '@/types/app'
import type { WheelColumn, WheelsSpec } from '@/types/widgets'

import BaseWheel from '@/components/base/control/BaseWheel.vue'
import BaseWheels from '@/components/base/control/BaseWheels.vue'

/** 屬性 */
defineProps<{
  /** 一排滾輪 */
  wheels: WheelsSpec
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出停在的那一格的事件 */
  send: [event: AppEvent]
}>()

/**
 * 選了的那一格的鍵。
 * @param column 一欄
 * @returns 鍵，沒有選時是沒有
 */
function pickedOf(column: WheelColumn): string | undefined {
  return column.options.find((option) => option.selected)?.key
}

/**
 * 停在一格：有事件的送出它的事件。
 * @param column 一欄
 * @param key 那一格的鍵
 */
function pick(column: WheelColumn, key: string): void {
  const event = column.options.find((option) => option.key === key)?.on?.press
  if (event) emit('send', event)
}
</script>

<template>
  <BaseWheels :joint="wheels.joint">
    <!-- 每一欄一個滾輪 -->
    <BaseWheel
      v-for="column in wheels.columns"
      :key="column.name"
      :name="column.name"
      :options="column.options"
      :picked="pickedOf(column)"
      @pick="pick(column, $event)"
    />
  </BaseWheels>
</template>
