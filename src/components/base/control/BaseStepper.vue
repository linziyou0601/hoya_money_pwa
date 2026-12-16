<script setup lang="ts">
/** 加減：減、現在的值、加排成一列，值在正中間、加粗、數字等寬，走不到的那一頭停用。按了減發出 less，按了加發出 more */

import type { StepperProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
defineProps<StepperProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了減 */
  less: []
  /** 按了加 */
  more: []
}>()

/** 設定的一列裡：中間的值照字的寬，有最小的寬 */
const IN_SETTING =
  '[[data-ui=setting]>[data-ui=stepper]>&]:flex-none [[data-ui=setting]>[data-ui=stepper]>&]:min-w-[calc(var(--spacing)*16)]'
</script>

<template>
  <div class="flex items-center gap-item" data-ui="stepper">
    <!-- 減 -->
    <BaseButton
      :disabled="less.disabled"
      icon="ph:minus"
      icon-only
      :name="less.name"
      @press="emit('less')"
    />
    <!-- 現在的值：佔剩下的寬、置中 -->
    <BaseText :class="['flex-1 text-center', IN_SETTING]" numeric strong>{{ value }}</BaseText>
    <!-- 加 -->
    <BaseButton
      :disabled="more.disabled"
      icon="ph:plus"
      icon-only
      :name="more.name"
      @press="emit('more')"
    />
  </div>
</template>
