<script setup lang="ts">
/** 滑桿：一個範圍裡的值。減、一條有刻度的滑桿、加、可以打字的值排成一列，刻度的字寫在滑桿下面，填到值的那一段是強調色，走不到的那一頭停用。值是 v-model:value，拉動時隨之更新，放開、按減或加、打完字時發出 change */

import { computed } from 'vue'

import type { SliderProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseInput from '@/components/base/control/BaseInput.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = withDefaults(defineProps<Omit<SliderProps, 'value'>>(), {
  labels: () => [],
  max: 1,
  min: 0,
  step: 0.1,
})

/** 事件 */
const emit = defineEmits<{
  /** 定下來的值：放開、按減或加、打完字 */
  change: [value: number]
}>()

/** 值 */
const value = defineModel<number>('value', { required: true })

/** 一列的格子：第一列是減、滑桿、加與打字的值，中線對齊，滑桿佔剩下的寬；第二列是滑桿下面的刻度 */
const BASE =
  'grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_calc(var(--spacing)*16)] items-center gap-x-line'

/** 滑桿：一顆按鈕高、按得到；軌道一行的間距高、兩端全圓，填到值的那一段是強調色；把手是半顆按鈕高的圓、面板的陰影，焦點框畫在把手外面 */
const RANGE =
  'col-2 row-1 m-0 h-control w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:size-[calc(var(--spacing-control)/2)] [&::-moz-range-thumb]:rounded-pill [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-text [&::-moz-range-thumb]:shadow-panel [&::-moz-range-track]:h-line [&::-moz-range-track]:rounded-pill [&::-moz-range-track]:bg-[linear-gradient(to_right,var(--color-accent)_calc(var(--value)*100%),var(--color-fill)_0)] [&::-webkit-slider-runnable-track]:h-line [&::-webkit-slider-runnable-track]:rounded-pill [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-accent)_calc(var(--value)*100%),var(--color-fill)_0)] [&::-webkit-slider-thumb]:mt-[calc((var(--spacing-line)-var(--spacing-control)/2)/2)] [&::-webkit-slider-thumb]:size-[calc(var(--spacing-control)/2)] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-pill [&::-webkit-slider-thumb]:bg-text [&::-webkit-slider-thumb]:shadow-panel focus-visible:[&::-webkit-slider-thumb]:focus-ring'

/** 刻度：左右和把手的中心走得到的範圍對齊，最小的弱化的字 */
const TICKS =
  'relative col-2 row-2 mx-[calc(var(--spacing-control)/4)] h-[calc(var(--spacing-line)+1lh)] text-micro text-dim'

/** 一格一條短線：一行的間距高、最弱的字的顏色 */
const TICK = 'absolute top-0 left-[calc(var(--at)*100%)] h-line w-px bg-faint'

/** 刻度的字：照位置置中，數字等寬 */
const LABEL =
  'absolute bottom-0 left-[calc(var(--at)*100%)] -translate-x-1/2 [font:inherit] tabular-nums'

/** 填到哪裡：0 到 1 */
const at = computed(() => (value.value - props.min) / (props.max - props.min))

/** 刻度的段數：給了段數時照它，其餘一格一段 */
const steps = computed(() => props.ticks ?? Math.round((props.max - props.min) / props.step))

/** 少一格與多一格的值：照一格對齊，收回範圍裡 */
const stepped = computed(() => {
  const { max, min, step } = props
  const fit = (next: number): number =>
    Math.round(Math.min(max, Math.max(min, Math.round(next / step) * step)) * 1e6) / 1e6
  return { less: fit(value.value - step), more: fit(value.value + step) }
})

/** 定下來的值：寫進值，發出 change */
const settled = computed({
  get: () => value.value,
  set: (next: number) => {
    value.value = next
    emit('change', next)
  },
})

/** 打字的值：是數字時收回範圍裡定下來，其餘不定 */
const typed = computed({
  get: () => String(value.value),
  set: (text: string) => {
    const next = Number(text)
    if (text.trim() !== '' && Number.isFinite(next))
      settled.value = Math.min(props.max, Math.max(props.min, next))
  },
})
</script>

<template>
  <div :class="BASE" data-ui="slider">
    <!-- 減 -->
    <BaseButton
      :disabled="value <= min"
      icon="ph:minus"
      icon-only
      :name="$t('parts.less')"
      @press="settled = stepped.less"
    />
    <!-- 滑桿與刻度：滑桿在第一列，刻度在它下面 -->
    <span class="contents" data-track>
      <input
        v-model.number="value"
        :aria-label="name"
        :class="RANGE"
        :max="max"
        :min="min"
        :step="step"
        :style="{ '--value': at }"
        type="range"
        @change="settled = value"
      />
      <span aria-hidden="true" :class="TICKS" data-ticks>
        <i v-for="k in steps + 1" :key="k" :class="TICK" :style="{ '--at': (k - 1) / steps }" />
        <small
          v-for="label in labels"
          :key="label"
          :class="LABEL"
          :style="{ '--at': (label - min) / (max - min) }"
        >
          <BaseFractions>{{ label }}</BaseFractions>
        </small>
      </span>
    </span>
    <!-- 加 -->
    <BaseButton
      :disabled="value >= max"
      icon="ph:plus"
      icon-only
      :name="$t('parts.more')"
      @press="settled = stepped.more"
    />
    <!-- 打字的值 -->
    <BaseInput hide-name :name="name" number :value="typed" @change="typed = $event" />
  </div>
</template>
