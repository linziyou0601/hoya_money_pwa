<script setup lang="ts">
/** 分開的清單：列 × n 放在預設的 slot，每一列是一張卡，卡和卡之間是相關的項目之間的間距，沒有列時不顯示 */

/** 所在的地方給的外距：一段裡往內收一個項目的間距，一樣東西的詳細裡往外推一個項目的間距 */
const PLACES = '[[data-ui=group]>&]:mx-item [[data-ui=detail]>&]:-mx-item'
</script>

<template>
  <div
    :class="['grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item empty:hidden', PLACES]"
    data-cards
    data-ui="list"
  >
    <slot />
  </div>
</template>
