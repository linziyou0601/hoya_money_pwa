<script setup lang="ts">
/** 小標：一段上面不能收合的那一行，名稱在左、太長時省略，靠右的數字或動作放在預設的 slot。一般的是加粗的本文字、至少一顆按鈕高；淡的是弱化的註記字，高照字 */

import type { HeadingProps } from '@/types/parts'

import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
defineProps<HeadingProps>()

/** 所在的地方給的外距：一段裡的小標左右往內收一個項目的間距 */
const PLACES = '[[data-ui=group]>&]:mx-item'
</script>

<template>
  <div
    :class="[
      'flex min-w-0 gap-item',
      quiet ? 'min-h-0 items-baseline text-note text-dim' : 'min-h-control items-center',
      PLACES,
    ]"
    :data-quiet="quiet ? '' : undefined"
    data-ui="heading"
  >
    <!-- 名稱：撐滿左邊，太長時省略 -->
    <BaseText
      :as="quiet ? 'span' : 'h4'"
      class="flex-[1_1_0]"
      clip
      :size="quiet ? 'note' : 'body'"
      :strong="!quiet"
    >
      {{ name }}
    </BaseText>
    <!-- 靠右的數字或動作 -->
    <slot />
  </div>
</template>
