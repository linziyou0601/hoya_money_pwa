<script setup lang="ts">
/** 圖示：「圖示集:名稱」的一個 SVG，顏色是所在的地方的字的顏色，線條或實心由放它的零件決定 */

import { computed } from 'vue'

import type { IconProps, IconSize } from '@/types/parts'

import { useIcons } from '@/composables/useIcons'

/** 屬性 */
const props = withDefaults(defineProps<IconProps>(), { size: 'icon', variant: 'line' })

/** 每一種大小的邊長 */
const SIZES = {
  face: 'size-face',
  icon: 'size-icon',
  small: 'size-icon-small',
} satisfies Record<IconSize, string>

/** 讀圖示的形狀 */
const shapeOf = useIcons()

/** 這一個圖示的邊長與每一段路徑 */
const shape = computed(() => shapeOf(props.name, props.variant))
</script>

<template>
  <svg
    aria-hidden="true"
    :class="['inline flex-none fill-current align-baseline', SIZES[size]]"
    data-ui="icon"
    :viewBox="shape && `0 0 ${shape.box} ${shape.box}`"
  >
    <path v-for="(path, i) in shape?.paths" :key="i" :d="path.d" :fill-rule="path.fillRule" />
  </svg>
</template>
