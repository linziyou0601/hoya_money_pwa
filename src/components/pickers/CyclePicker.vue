<script setup lang="ts">
/** 週期的挑選：由上到下是頻率、每幾個一次的加減、星期幾、幾月、幾號、遇到週末怎麼辦，最下面一句弱化的字寫成結果，星期幾、幾月與幾號排成格子。每一個可以按的送出按了之後的週期 */

import type { AppEvent } from '@/types/app'
import type { ChoiceOption, CycleEvery, CyclePickerProps, StepProps } from '@/types/widgets'

import BaseText from '@/components/base/label/BaseText.vue'
import ChoiceSwitch from '@/components/fields/ChoiceSwitch.vue'
import StepRow from '@/components/fields/StepRow.vue'

/** 屬性 */
defineProps<{
  /** 週期的挑選 */
  cycle: CyclePickerProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出按了之後的週期 */
  send: [event: AppEvent]
}>()

/**
 * 標上選了的那一個。
 * @param options 選項
 * @param key 選了的鍵
 * @returns 選項，選了的那一個選取
 */
function picked(options: ChoiceOption[], key: string): ChoiceOption[] {
  return options.map((option) => ({ ...option, selected: option.key === key }))
}

/**
 * 每幾個一次的加減。
 * @param every 每幾個一次
 * @returns 加減的屬性
 */
function stepOf(every: CycleEvery): StepProps {
  return { less: every.less, more: every.more, value: every.text }
}
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item" data-ui="cycle">
    <!-- 頻率 -->
    <ChoiceSwitch
      :options="picked(cycle.freqs.options, cycle.freqs.picked)"
      @send="emit('send', $event)"
    />
    <!-- 每幾個一次 -->
    <StepRow v-if="cycle.every" :step="stepOf(cycle.every)" @send="emit('send', $event)" />
    <!-- 星期幾：可以複選 -->
    <ChoiceSwitch
      v-if="cycle.weekdays"
      :columns="7"
      :options="cycle.weekdays"
      @send="emit('send', $event)"
    />
    <!-- 幾月 -->
    <ChoiceSwitch
      v-if="cycle.months"
      :columns="6"
      :options="cycle.months"
      @send="emit('send', $event)"
    />
    <!-- 幾號與月底 -->
    <ChoiceSwitch
      v-if="cycle.monthdays"
      :columns="7"
      :options="cycle.monthdays"
      @send="emit('send', $event)"
    />
    <!-- 遇到週末怎麼辦 -->
    <ChoiceSwitch
      v-if="cycle.weekend"
      :options="picked(cycle.weekend.options, cycle.weekend.picked)"
      @send="emit('send', $event)"
    />
    <!-- 寫成字的週期 -->
    <BaseText as="p" size="note" tone="dim">{{ cycle.text }}</BaseText>
  </div>
</template>
