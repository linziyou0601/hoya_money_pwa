<script setup lang="ts">
/** 期間的切換的一段：上一段、這一段的名稱與下一段排成一列，沒有上一段或下一段時那一顆不畫；按了名稱送出打開挑選的事件，按了上一段或下一段送出它們的事件 */

import type { AppEvent } from '@/types/app'
import type { PeriodSection } from '@/types/sections'

import BasePeriodSwitch from '@/components/base/control/BasePeriodSwitch.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: PeriodSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出上一段、下一段或打開挑選的事件 */
  send: [event: AppEvent]
}>()

/**
 * 按了上一段或下一段：有事件的送出它的事件。
 * @param side 哪一邊
 */
function step(side: 'next' | 'prev'): void {
  const event = props.section.on[side]
  if (event) emit('send', event)
}
</script>

<template>
  <BasePeriodSwitch
    :data-key="section.key"
    :name="section.name"
    :next="Boolean(section.on.next)"
    :prev="Boolean(section.on.prev)"
    @next="step('next')"
    @open="emit('send', section.on.open)"
    @prev="step('prev')"
  />
</template>
