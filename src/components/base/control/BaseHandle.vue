<script setup lang="ts">
/** 拖曳的把手：放在一列的一頭的一顆只有圖示的按鈕，圖示是最弱的字。按住時發出 drag，由放它的地方拖曳排序，鍵盤的焦點在上面時按上下鍵發出 move */

import { computed } from 'vue'

import type { HandleProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<HandleProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按住，開始拖曳 */
  drag: [event: PointerEvent]
  /** 按上下鍵：往上是 -1，往下是 1 */
  move: [step: -1 | 1]
}>()

/** 把手的樣子：透明的正方形，滑過與按住換底、字換成弱化的，按住時是握住的游標，手指按住拖時不捲動頁面，焦點框畫在外面 */
const BASE =
  'm-0 box-border inline-grid min-h-control min-w-control cursor-grab touch-none appearance-none place-items-center rounded-control border-0 bg-transparent p-0 text-faint hover:bg-fill-hover hover:text-dim active:cursor-grabbing active:bg-fill-press active:text-dim focus-visible:focus-ring'

/** 所在的地方：清單的列裡疊在撐滿整列的透明按鈕上面 */
const PLACES = '[[data-ui=row]>[data-hit]~&]:relative [[data-ui=row]>[data-hit]~&]:z-1'

/** 提示：名稱 */
const tip = computed(() => tipOf([props.name]))
</script>

<template>
  <button
    :aria-label="name"
    :class="[BASE, PLACES]"
    data-ui="handle"
    :data-tip="tip"
    type="button"
    @keydown.down.prevent="emit('move', 1)"
    @keydown.up.prevent="emit('move', -1)"
    @pointerdown="emit('drag', $event)"
  >
    <BaseIcon name="ph:dots-six-vertical" />
  </button>
</template>
