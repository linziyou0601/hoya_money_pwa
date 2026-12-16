<script setup lang="ts">
/** 月份的回放：零件的月份的回放，按了播放或暫停送出那一個事件，按了一格送出看那一個月的事件；放上畫面之後把正在看的那一格捲到一排的正中間 */

import type { AppEvent } from '@/types/app'
import type { ReplayProps } from '@/types/widgets'

import BaseMonths from '@/components/base/control/BaseMonths.vue'
import { useCenter } from '@/composables/useCenter'

/** 屬性 */
const props = defineProps<{
  /** 這一排 */
  replay: ReplayProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出播放、暫停或看那一個月的事件 */
  send: [event: AppEvent]
}>()

/** 一排第一次量得到寬時，正在看的那一格捲到正中間 */
const center = useCenter('[data-strip]')

/**
 * 按了一格：送出看那一個月的事件。
 * @param key 那一個月的鍵
 */
function pick(key: string): void {
  const month = props.replay.months.find((one) => one.key === key)
  if (month) emit('send', month.on.press)
}
</script>

<template>
  <BaseMonths
    :ref="center"
    :label="replay.label"
    :months="replay.months"
    :name="replay.name"
    :playing="replay.playing"
    @pick="pick"
    @play="emit('send', replay.on.play)"
  />
</template>
