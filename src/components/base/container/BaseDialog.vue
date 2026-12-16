<script setup lang="ts">
/** 視窗：疊在畫面上的一塊，面板的材質，最寬是視窗最寬的寬，最高是所在的地方的高。由上到下是標題列、head 的 slot 裡釘住的幾段、預設的 slot 裡的內容、actions 的 slot 裡最下面一排等寬的動作，標題列是圖示、名稱、tools 的 slot 裡只有圖示的動作與關閉。內容放不下時在內容裡捲動。畫在所在的地方的那一層，暗幕與焦點由放它的地方管。按了關閉發出 close */

import { useI18n } from 'vue-i18n'

import type { DialogProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
defineProps<DialogProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了關閉 */
  close: []
}>()

/** 插槽 */
const slots = defineSlots<{
  /** 內容 × n */
  default?: () => unknown
  /** 標題列的動作 × n，排在關閉的左邊 */
  tools?: () => unknown
  /** 釘住的幾段 */
  head?: () => unknown
  /** 最下面一排動作 × n */
  actions?: () => unknown
}>()

/** 三列：標題列、內容、動作，內容佔剩下的高，最寬是視窗最寬的寬，最高是所在的地方的高 */
const BASE = 'grid max-h-full w-full max-w-pane grid-cols-[minmax(0,1fr)]'

/** 標題列：一顆按鈕高，下緣一條框線，左邊是面板的內距 */
const HEADER =
  'flex min-h-control items-center gap-item border-b border-line py-item ps-panel pe-item'

/** 內容：面板的內距，每一段直排，放不下時捲動 */
const BODY =
  'grid min-h-0 auto-rows-max grid-cols-[minmax(0,1fr)] content-start gap-section overflow-y-auto overscroll-contain p-panel [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]'

/** 語系 */
const { t } = useI18n()
</script>

<template>
  <dialog
    :aria-label="name"
    aria-modal="true"
    :class="[
      'panel-material rounded-panel border',
      BASE,
      slots.head
        ? 'grid-rows-[auto_auto_minmax(0,1fr)_auto]'
        : 'grid-rows-[auto_minmax(0,1fr)_auto]',
    ]"
    data-ui="dialog"
    open
  >
    <!-- 標題列：圖示、名稱、標題列的動作與關閉 -->
    <header :class="HEADER">
      <BaseIcon v-if="icon" class="text-dim" :name="icon" />
      <h2 class="m-0 min-w-0 flex-1 truncate text-body-strong">
        <BaseFractions>{{ name }}</BaseFractions>
      </h2>
      <slot name="tools" />
      <BaseButton
        icon="ph:x"
        icon-only
        kind="ghost"
        :name="t('common.close')"
        @press="emit('close')"
      />
    </header>
    <!-- 釘住的幾段：留在捲動的範圍外面 -->
    <div
      v-if="slots.head"
      class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-section px-panel pt-panel"
      data-head
    >
      <slot name="head" />
    </div>
    <!-- 內容：放不下時在這裡捲動 -->
    <div :class="BODY" data-body>
      <slot />
    </div>
    <!-- 最下面一排動作：每一顆等寬、撐滿 -->
    <footer v-if="slots.actions" class="flex gap-item px-panel pt-item pb-panel *:flex-[1_1_0]">
      <slot name="actions" />
    </footer>
  </dialog>
</template>
