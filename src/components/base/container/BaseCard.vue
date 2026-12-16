<script setup lang="ts">
/** 一張卡：按鈕的底的一塊，裡面放什麼、怎麼排由放它的地方決定。可以按的是一顆按鈕，選取是選取的列的底；色系的淡底、達成的黃框與柔光、淡掉、底窗各是一個屬性 */

import { computed } from 'vue'

import type { CardProps } from '@/types/parts'

/** 屬性 */
const props = defineProps<CardProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了 */
  press: []
}>()

/** 每一張都有的樣子 */
const BASE =
  'm-0 box-border min-w-0 appearance-none border-0 text-body text-text [text-align:inherit]'

/** 達成：細的黃框加外面一圈柔光，裡面有底窗時畫在底窗上 */
const DONE = 'not-has-[>[data-well]]:glow-frame [&>[data-well]]:glow-frame'

/** 底：選取的是選取的列的底，再來是底窗、色系、按鈕的底；可以按的滑過與按下換底 */
const back = computed(() => {
  const { hue, press, selected, well } = props
  if (press && selected) return 'bg-picked'
  const still = well ? 'bg-surface-solid' : hue ? 'bg-(--color-hue-picked)' : 'bg-fill'
  return press ? [still, 'hover:bg-fill-hover active:bg-fill-press'] : still
})

/** 圓角、底窗的框線、達成、淡掉 */
const marks = computed(() => [
  props.round === 'panel' ? 'rounded-panel' : 'rounded-control',
  props.well && !props.done && 'shadow-[inset_0_0_0_1px_var(--color-line)]',
  props.done && DONE,
  props.away && '[&>*]:opacity-(--opacity-away) [&>*]:grayscale',
  props.press && 'pressable',
])
</script>

<template>
  <component
    :is="press ? 'button' : 'div'"
    :aria-pressed="press && selected ? 'true' : undefined"
    :class="[BASE, back, marks]"
    :data-away="away ? '' : undefined"
    :data-done="done ? '' : undefined"
    :data-hue="hue"
    :data-round="round"
    data-ui="card"
    :data-well="well ? '' : undefined"
    :type="press ? 'button' : undefined"
    @click="press && emit('press')"
  >
    <slot />
  </component>
</template>
