<script setup lang="ts">
/** 色點：燈號的等級各有一個顏色與一個形狀，顏色之外靠形狀分辨。其餘的是那個色系的顏色，沒有色系時弱化 */

import { computed } from 'vue'

import type { Level } from '@/types/lens'
import type { DotProps } from '@/types/parts'

/** 屬性 */
const props = defineProps<DotProps>()

/** 每一個等級的顏色與形狀：良好是圓，注意是轉成菱形的方塊，嚴重是三角形，危急是小圓角的方塊，沒有等級是空心的圓 */
const LEVELS: Record<Level, string> = {
  critical: 'rounded-swatch bg-critical',
  good: 'rounded-pill bg-good',
  neutral: 'rounded-pill bg-transparent shadow-[inset_0_0_0_var(--ring)_var(--color-neutral)]',
  serious: 'bg-serious [clip-path:polygon(50%_0,100%_100%,0_100%)]',
  warning: 'scale-86 rotate-45 bg-warning',
}

/** 所在的地方給的外距：表格的列名前面的色點和名稱隔一段 */
const PLACES = '[[data-ui=table]_tbody_th_&]:me-item'

/** 形狀與顏色的 class */
const classes = computed(() => [
  'inline-block size-dot flex-none',
  props.level ? LEVELS[props.level] : 'rounded-pill bg-[var(--color-hue,var(--color-dim))]',
  PLACES,
])
</script>

<template>
  <i :class="classes" :data-hue="hue" :data-level="level" data-ui="dot" />
</template>
