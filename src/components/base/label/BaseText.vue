<script setup lang="ts">
/** 字：元件與區塊裡的每一段字。字級、加粗、語氣、色系、數字等寬、太長時省略與小標的字距各是一個屬性，裡面的圖示和字同一個顏色 */

import { computed } from 'vue'

import type { TextProps, TextSize, TextTone } from '@/types/parts'

import BaseFractions from './BaseFractions.vue'

/** 屬性 */
const props = withDefaults(defineProps<TextProps>(), { as: 'span', size: 'body' })

/** 每一種字級：一般的與加粗的；標題、大的數字與網站的大標題只有加粗的一種 */
const SIZES: Record<Exclude<TextSize, 'inherit'>, [string, string]> = {
  body: ['text-body', 'text-body-strong'],
  display: ['text-display', 'text-display'],
  figure: ['text-figure', 'text-figure'],
  micro: ['text-micro', 'text-micro-strong'],
  note: ['text-note', 'text-note-strong'],
  title: ['text-title', 'text-title'],
}

/** 每一種語氣的顏色 */
const TONES: Record<TextTone, string> = {
  critical: 'text-critical',
  dim: 'text-dim',
  down: 'text-down',
  faint: 'text-faint',
  up: 'text-up',
}

/** 字級、語氣與開關的 class：沒有語氣、有色系時是那個色系的顏色 */
const classes = computed(() => [
  'm-0 min-w-0',
  props.size !== 'inherit' && SIZES[props.size][props.strong ? 1 : 0],
  props.tone ? TONES[props.tone] : props.hue && 'text-(--color-hue)',
  props.numeric && 'tabular-nums',
  props.clip && 'block truncate',
  props.caption && 'tracking-caption',
])
</script>

<template>
  <component
    :is="as"
    :class="classes"
    :data-hue="hue"
    :data-size="size === 'inherit' ? undefined : size"
    data-ui="text"
  >
    <BaseFractions><slot /></BaseFractions>
  </component>
</template>
