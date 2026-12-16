<script setup lang="ts">
/** 收合列：一段的標題列，整列是一顆按鈕：箭頭、加粗的名稱、筆數的標籤、total 的 slot 靠右的合計，展開時合計下面一行淡色的「合計」。按了發出 update:open，收合時箭頭轉向右邊。底下的列的 depth 是 1 */

import { computed, useSlots } from 'vue'
import { useI18n } from 'vue-i18n'

import type { FoldProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = withDefaults(defineProps<FoldProps>(), { open: true })

/** 事件 */
const emit = defineEmits<{
  /** 按了：收合或展開之後的樣子 */
  'update:open': [open: boolean]
}>()

/** 收合列的樣子：整列一顆按鈕，滑過與按下換底，焦點框畫在列的裡面 */
const BASE =
  'm-0 box-border flex min-h-control w-full cursor-pointer appearance-none items-center gap-item rounded-control border-0 bg-transparent px-item text-start text-body-strong text-text hover:bg-fill-hover active:bg-fill-press focus-visible:focus-ring-inset'

/** 箭頭：弱化，佔的寬和列左邊那一格相同，名稱因此和列的名稱對齊 */
const ARROW =
  'ms-0 me-[calc(var(--spacing-control)-var(--spacing-icon))] text-dim transition-[rotate]'

/** 所在的地方給的外距：面板與一頁的內容裡往外推一個項目的間距 */
const PLACES = '[:is([data-ui=panel],[data-body])>&]:-mx-item'

/** 放進去的零件 */
const slots = useSlots()

/** 語系 */
const { t } = useI18n()

/** 箭頭的 class：收合時轉向右邊 */
const arrowClass = computed(() => [ARROW, !props.open && '-rotate-90'])

/**
 * 收合列的 class：展開時合計下面有一行，上下一個項目的內距。
 * @returns 每一個 class
 */
function classes(): string[] {
  return [BASE, slots.total && props.open ? 'py-item' : 'py-0', PLACES]
}
</script>

<template>
  <button
    :aria-expanded="open"
    :class="classes()"
    data-ui="fold"
    type="button"
    @click="emit('update:open', !open)"
  >
    <!-- 箭頭：收合時轉向右邊 -->
    <BaseIcon :class="arrowClass" name="ph:caret-down" />
    <!-- 名稱：太長時省略 -->
    <span class="min-w-0 truncate">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
    <!-- 筆數 -->
    <BaseChip v-if="count !== undefined" count :name="String(count)" />
    <!-- 靠右的合計，展開時下面一行寫合計 -->
    <span
      v-if="$slots.total"
      class="ms-auto grid justify-items-end text-body-strong whitespace-nowrap"
      data-total
    >
      <slot name="total" />
      <small v-if="open" class="text-note text-dim" data-sum>{{ t('parts.sum') }}</small>
    </span>
  </button>
</template>
