<script setup lang="ts">
/** 加減：零件的加減，減與加各按了送出自己的事件，沒有事件的不送 */

import type { AppEvent } from '@/types/app'
import type { StepProps } from '@/types/widgets'

import BaseStepper from '@/components/base/control/BaseStepper.vue'

/** 屬性 */
const props = defineProps<{
  /** 加減 */
  step: StepProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出減或加的事件 */
  send: [event: AppEvent]
}>()

/**
 * 按了減或加：有事件的送出它的事件。
 * @param side 哪一邊
 */
function press(side: 'less' | 'more'): void {
  const event = props.step[side].on?.press
  if (event) emit('send', event)
}
</script>

<template>
  <BaseStepper
    :less="step.less"
    :more="step.more"
    :value="step.value"
    @less="press('less')"
    @more="press('more')"
  />
</template>
