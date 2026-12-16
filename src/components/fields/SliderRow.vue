<script setup lang="ts">
/** 滑桿：零件的滑桿，拉動時只更新畫面上的值，放開、按減或加、打完字時送出修改的事件，值由這裡補上 */

import type { AppEvent } from '@/types/app'
import type { SliderSpec } from '@/types/widgets'

import BaseSlider from '@/components/base/control/BaseSlider.vue'

/** 屬性 */
const props = defineProps<{
  /** 滑桿 */
  slider: SliderSpec
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出修改的事件 */
  send: [event: AppEvent]
}>()

/**
 * 定下來的值：送出修改的事件，值由這裡補上。
 * @param value 值
 */
function change(value: number): void {
  emit('send', { ...props.slider.on.change, value })
}
</script>

<template>
  <BaseSlider
    :labels="slider.labels"
    :max="slider.max"
    :min="slider.min"
    :name="slider.name"
    :step="slider.step"
    :ticks="slider.ticks"
    :value="slider.value"
    @change="change"
  />
</template>
