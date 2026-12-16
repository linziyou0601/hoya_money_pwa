<script setup lang="ts">
/** 算式的函式：算式裡的一個函式是一塊它的色系的淡底，最前面是函式的圖示與名稱，接著每一個參數一格，放在預設的 slot，放不下時換行，函式和它的參數看得出是一組 */

import type { CallProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
defineProps<CallProps>()

/** 每一個函式都有的樣子：色系的淡底、按鈕的圓角，上下細縫、左右一行的內距，格和格之間細縫 */
const BASE =
  'inline-flex flex-wrap items-center gap-hair rounded-control bg-(--color-hue-picked) px-line py-hair'

/** 函式的圖示與名稱：色系的字、加粗的註記字，和第一格多隔一條細縫 */
const NAME =
  'inline-flex items-center gap-hair pe-hair text-note-strong text-[color:var(--color-hue)]'
</script>

<template>
  <span :class="BASE" data-hue="violet" data-ui="call">
    <!-- 函式的圖示與名稱 -->
    <span :class="NAME" data-fn>
      <BaseIcon name="ph:function" variant="fill" />
      <span>
        <BaseFractions>{{ name }}</BaseFractions>
      </span>
    </span>
    <!-- 每一個參數一格 -->
    <slot />
  </span>
</template>
