<script setup lang="ts">
/** 搜尋框：放大鏡、輸入與清除，高是按鈕與輸入框的高，放大鏡和下面每一列的圖示在同一欄。打的字是 v-model:query，組字的時候不送、組完字送一次。有字時右邊一顆清除，按了清掉、游標放回輸入 */

import { useTemplateRef } from 'vue'

import type { SearchBoxProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'

/** 屬性 */
defineProps<Omit<SearchBoxProps, 'query'>>()

/** 打的字 */
const query = defineModel<string>('query', { default: '' })

/** 框：按鈕與輸入框的高、細框、按鈕的底，左邊留一個項目的間距，放大鏡是弱化的字，裡面的輸入得到焦點時整個框畫焦點框 */
const BASE =
  'box-border flex h-control items-center gap-item rounded-control border border-line bg-fill ps-item text-dim focus-within:focus-ring'

/** 打字的地方：佔剩下的寬、撐滿框的高，沒有自己的框與底，提示是最淡的字，瀏覽器自己的清除藏起來 */
const INPUT =
  'm-0 w-0 min-w-0 flex-1 appearance-none self-stretch border-0 bg-transparent p-0 text-body text-text outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:hidden [&::-webkit-search-decoration]:appearance-none'

/** 清除：撐滿框裡的高 */
const CLEAR = 'self-stretch [[data-ui=search]>&]:min-h-0'

/** 打字的地方 */
const field = useTemplateRef<HTMLInputElement>('field')

/**
 * 按了清除：清掉打的字，游標放回輸入。
 */
function clear(): void {
  query.value = ''
  field.value?.focus()
}
</script>

<template>
  <div :class="BASE" data-ui="search">
    <!-- 放大鏡 -->
    <BaseIcon name="ph:magnifying-glass" />
    <!-- 打字的地方 -->
    <input
      ref="field"
      v-model="query"
      :aria-label="hint"
      :class="INPUT"
      data-inner
      :placeholder="hint"
      type="search"
    />
    <!-- 清除：有字時才有 -->
    <BaseButton
      v-show="query"
      :class="CLEAR"
      icon="ph:x"
      icon-only
      inner
      kind="ghost"
      :name="$t('parts.clear')"
      @press="clear"
    />
  </div>
</template>
