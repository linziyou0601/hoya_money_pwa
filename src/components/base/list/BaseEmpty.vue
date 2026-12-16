<script setup lang="ts">
/** 空的狀態：清單沒有東西時放在清單的位置，整塊置中：最淡的大圖示、一句加粗的名稱、一句弱化的說明，能做什麼時 action 的 slot 放一顆按鈕 */

import type { EmptyProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
defineProps<EmptyProps>()

/** 動作的按鈕：和上面的說明多隔一行 */
const ACTION = '[&>[data-ui=button]]:mt-line'

/** 所在的地方給的外距：一段裡往內收一個項目的間距 */
const PLACES = '[[data-ui=group]>&]:mx-item'
</script>

<template>
  <div
    :class="['box-border grid justify-items-center gap-item p-panel text-center', ACTION, PLACES]"
    data-ui="empty"
  >
    <!-- 大圖示 -->
    <BaseIcon v-if="icon" class="text-faint" :name="icon" size="face" />
    <!-- 名稱 -->
    <p class="m-0 text-body-strong">
      <BaseFractions>{{ name }}</BaseFractions>
    </p>
    <!-- 說明 -->
    <small v-if="note" class="text-note text-dim">
      <BaseFractions>{{ note }}</BaseFractions>
    </small>
    <!-- 動作 -->
    <slot name="action" />
  </div>
</template>
