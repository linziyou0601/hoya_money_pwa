<script setup lang="ts">
/** 設定的一列：左邊加粗的名稱與一行弱化的說明，右邊是預設的 slot 裡的按鈕或輸入框，不縮、靠右，兩邊放不下時換到下一行。給了現在的值時整列是一顆按鈕，右邊是 face 的 slot、現在的值與弱化的往右的箭頭，按了發出 press */

import type { SettingProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
defineProps<SettingProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了整列 */
  press: []
}>()

// 插槽
defineSlots<{
  /** 右邊的按鈕或輸入框 */
  default?: () => unknown
  /** 現在的值前面的樣子 */
  face?: () => unknown
}>()

/** 一列：至少一顆按鈕高，上下一個項目的間距、左右一段的內距，兩邊放不下時換行；右邊的東西不縮、靠右 */
const BASE =
  'm-0 box-border flex min-h-control min-w-0 flex-wrap items-center justify-between gap-x-section gap-y-line px-section py-item [&>:not([data-label])]:flex-none [&>:not([data-label])]:ms-auto'

/** 設定的卡裡：第一列與最後一列照卡的圓角 */
const IN_SETTINGS =
  '[[data-ui=settings]>&:first-child]:rounded-t-[inherit] [[data-ui=settings]>&:last-child]:rounded-b-[inherit]'

/** 設定的卡裡放控制的那一種：和前一列之間一條框線 */
const DIVIDED = '[[data-ui=settings]>*+&]:border-t [[data-ui=settings]>*+&]:border-t-line'

/** 整列是一顆按鈕：沒有框與底，滑過、按下換底，焦點框畫在列的裡面；名稱與值放不下一行時值換行 */
const PRESS =
  'w-full cursor-pointer appearance-none gap-y-hair rounded-none border-0 bg-transparent text-start text-inherit [font:inherit] hover:bg-fill-hover active:bg-fill-press focus-visible:focus-ring-inset'
</script>

<template>
  <component
    :is="value === undefined ? 'div' : 'button'"
    :class="[BASE, IN_SETTINGS, value === undefined ? DIVIDED : PRESS]"
    :data-faint="faint ? '' : undefined"
    data-ui="setting"
    :type="value === undefined ? undefined : 'button'"
    @click="value !== undefined && emit('press')"
  >
    <!-- 名稱與說明：名稱那一邊至少留三十二格，說明放不下時換行 -->
    <span class="grid min-w-0 flex-[1_1_calc(var(--spacing)*32)] gap-hair" data-label>
      <b class="text-body">
        <BaseFractions>{{ name }}</BaseFractions>
      </b>
      <small v-if="note" class="text-note text-dim">
        <BaseFractions>{{ note }}</BaseFractions>
      </small>
    </span>
    <!-- 現在的值：樣子、值與往右的箭頭，一整行也放不下時省略 -->
    <span
      v-if="value !== undefined"
      class="ms-auto flex max-w-full min-w-0 flex-[0_1_auto] items-center gap-line text-body"
      data-value
    >
      <span v-if="$slots.face" class="flex flex-none">
        <slot name="face" />
      </span>
      <span :class="['min-w-0 truncate', faint && 'text-faint']">
        <BaseFractions>{{ value }}</BaseFractions>
      </span>
      <BaseIcon class="flex-none text-dim" name="ph:caret-right" />
    </span>
    <!-- 按鈕或輸入框 -->
    <slot v-else />
  </component>
</template>
