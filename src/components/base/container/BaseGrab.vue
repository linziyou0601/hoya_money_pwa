<script setup lang="ts">
/** 把手：貼著面板或視窗邊緣的一顆按鈕，沒有底，中間一條膠囊，滑過時膠囊是弱化的字的顏色。預設的是橫的，上下拖換高度或按一下展開與收起，有 open 時帶 aria-expanded；side 是 end 的是視窗右緣調寬度的，直的，感應範圍一顆按鈕寬、兩顆按鈕高，游標是左右的箭頭，膠囊在感應範圍的右半、離視窗右緣一小格，面板實心的底、一圈線與面板的陰影，放在島上也看得見，拖曳中帶 data-dragging、膠囊是強調色。位置由放它的地方決定，按下、移動、放開與按鍵的事件由放它的地方接 */

import type { GrabProps } from '@/types/parts'

import { tipOf } from '@/utils/parts/format'

/** 屬性：沒有給 open 時保持沒有值，把手不帶 aria-expanded */
withDefaults(defineProps<GrabProps>(), { open: undefined })

/** 橫的把手：透明的底，中間一條短的膠囊，滑過時膠囊是弱化的字的顏色，焦點框畫在裡面 */
const ACROSS =
  'm-0 grid h-[calc(var(--spacing-control)-var(--spacing-line)*2)] w-[calc(var(--spacing-control)*2)] flex-none cursor-grab touch-none appearance-none place-items-center self-center border-0 bg-transparent p-0 before:h-line before:w-control before:rounded-pill before:bg-line hover:before:bg-dim focus-visible:rounded-control focus-visible:focus-ring-inset'

/** 右緣的把手：感應範圍一顆按鈕寬、兩顆按鈕高，膠囊靠右，面板實心的底、一圈線與面板的陰影，拖曳中是強調色 */
const END =
  'box-border grid h-[calc(var(--spacing-control)*2)] w-control cursor-ew-resize touch-none appearance-none items-center justify-items-end border-0 bg-transparent p-0 pe-[calc(var(--spacing-control)/2-var(--spacing-item))] before:h-control before:w-line before:rounded-pill before:bg-surface-solid before:shadow-[0_0_0_1px_var(--color-line),var(--shadow-panel)] hover:before:bg-dim focus-visible:rounded-control focus-visible:focus-ring-inset data-dragging:before:bg-accent'
</script>

<template>
  <button
    :aria-expanded="open"
    :aria-label="name"
    :class="side === 'end' ? END : ACROSS"
    data-grab
    data-inner
    :data-side="side"
    :data-tip="tipOf([name])"
    type="button"
  />
</template>
