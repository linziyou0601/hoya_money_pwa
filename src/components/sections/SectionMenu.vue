<script setup lang="ts">
/** 選單的一段：一排動作，一項一列，項目之間可以有分隔線；按了一項送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { MenuSection } from '@/types/sections'

import BaseMenu from '@/components/base/menu/BaseMenu.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: MenuSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一項的事件 */
  send: [event: AppEvent]
}>()

/**
 * 選了一項：送出它的事件。
 * @param index 在項目裡的第幾個，分隔線也算
 */
function pick(index: number): void {
  const item = props.section.items[index]
  if (item && item !== '-') emit('send', item.on.press)
}
</script>

<template>
  <BaseMenu :data-key="section.key" :items="section.items" :name="section.name" @pick="pick" />
</template>
