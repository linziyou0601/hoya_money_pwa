<script setup lang="ts">
/** 設定的卡：一段裡的設定或清單的列 × n 放在預設的 slot，按鈕的底、面板的圓角。列和列之間的框線與第一列、最後一列的圓角由每一列照所在的地方畫 */

/** 所在的地方給的外距：一段裡往內收一個項目的間距 */
const PLACES = '[[data-ui=group]>&]:mx-item'
</script>

<template>
  <div
    :class="['grid min-w-0 grid-cols-[minmax(0,1fr)] rounded-panel bg-fill', PLACES]"
    data-ui="settings"
  >
    <slot />
  </div>
</template>
