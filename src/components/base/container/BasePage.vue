<script setup lang="ts">
/** 整頁：手機上整頁的表單或往下一層的頁面，面板的材質。由上到下是 bar 的 slot 裡的標題列、head 的 slot 裡釘住的幾段、預設的 slot 裡的內容、foot 的 slot 裡最下面固定的一排、actions 的 slot 裡最下面一排動作。內容在自己裡面捲動，每一段直排 */

import type { PageProps } from '@/types/parts'

import BaseActions from '@/components/base/control/BaseActions.vue'

/** 屬性 */
defineProps<PageProps>()

/** 插槽 */
const slots = defineSlots<{
  /** 內容 × n */
  default?: () => unknown
  /** 標題列 */
  bar?: () => unknown
  /** 釘住的幾段 */
  head?: () => unknown
  /** 最下面固定的一排 */
  foot?: () => unknown
  /** 最下面一排動作 × n */
  actions?: () => unknown
}>()

/** 內容：佔剩下的高、在自己裡面捲動，左右是面板的內距，每一段直排 */
const BODY =
  'grid min-h-0 min-w-0 flex-[1_1_auto] auto-rows-max grid-cols-[minmax(0,1fr)] content-start gap-section overflow-y-auto overscroll-contain px-panel pt-section pb-panel [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]'
</script>

<template>
  <section
    :aria-label="name"
    class="panel-material flex max-h-full flex-col rounded-panel border pt-item [[data-ui=screen]>[data-open]>&]:h-full"
    data-ui="page"
  >
    <!-- 標題列 -->
    <slot name="bar" />
    <!-- 釘住的幾段：留在捲動的範圍外面 -->
    <div
      v-if="slots.head"
      class="mx-panel grid min-w-0 flex-none grid-cols-[minmax(0,1fr)] gap-section pt-section"
      data-head
    >
      <slot name="head" />
    </div>
    <!-- 內容：在自己裡面捲動 -->
    <div :class="BODY" data-body>
      <slot />
    </div>
    <!-- 最下面固定的一排：留在原位，內容在它上面捲動，左右是面板的內距 -->
    <div
      v-if="slots.foot"
      class="mx-panel grid min-w-0 flex-none grid-cols-[minmax(0,1fr)] gap-item pb-item"
      data-foot
    >
      <slot name="foot" />
    </div>
    <!-- 最下面一排動作 -->
    <BaseActions v-if="slots.actions">
      <slot name="actions" />
    </BaseActions>
  </section>
</template>
