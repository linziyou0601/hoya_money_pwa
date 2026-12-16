<script setup lang="ts">
/** 導覽的項目：一顆兩端全圓的按鈕，圖示在上、名稱在下。目前的那一顆是強調色的膠囊、圖示實心，有要處理的事時圖示的右上角是紅色的筆數；只有圖示時名稱與快捷鍵寫在提示 */

import { computed } from 'vue'

import type { NavItemProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<NavItemProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了 */
  press: []
}>()

/** 每一顆都有的樣子：膠囊、導覽的名稱的字級、焦點框畫在裡面 */
const BASE =
  'm-0 box-border grid min-h-control cursor-pointer appearance-none content-center justify-items-center rounded-pill border-0 text-tiny focus-visible:focus-ring-inset'

/** 底與字：目前的那一顆是強調色，滑過與按下不換底；其餘的平常沒有底 */
const paint = computed(() =>
  props.current
    ? 'bg-accent text-accent-ink'
    : 'bg-transparent text-text hover:bg-fill-hover active:bg-fill-press',
)

/** 大小：只有圖示時是一顆按鈕，其餘的最小是一顆半按鈕寬、上下是細縫 */
const shape = computed(() =>
  props.bare
    ? 'min-w-0 place-content-center p-0'
    : 'min-w-[calc(var(--spacing-control)*1.5)] px-item py-hair',
)

/** 只有圖示時的提示：名稱與快捷鍵 */
const tip = computed(() =>
  props.bare ? tipOf([props.shortcut ? [props.name, props.shortcut] : props.name]) : undefined,
)
</script>

<template>
  <button
    :aria-current="current ? 'page' : undefined"
    :aria-label="bare ? name : undefined"
    :class="[BASE, paint, shape]"
    data-ui="nav-item"
    :data-tip="tip"
    type="button"
    @click="emit('press')"
  >
    <!-- 圖示與右上角的筆數 -->
    <span class="relative grid" data-icon>
      <BaseIcon :name="icon" :variant="current ? 'fill' : 'line'" />
      <BaseChip v-if="count" count hue="red" :name="String(count)" />
    </span>
    <!-- 名稱：太長時省略 -->
    <span v-if="!bare" class="max-w-full truncate">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
  </button>
</template>
