<script setup lang="ts">
/** 清單：列 × n 放在預設的 slot，列和列緊接著，沒有列時不顯示 */

/** 所在的地方給的外距：面板與一頁的內容裡往外推一個項目的間距，和一樣東西的詳細裡相同 */
const PLACES = '[:is([data-ui=panel],[data-body])>&]:-mx-item [[data-ui=detail]>&]:-mx-item'
</script>

<template>
  <div :class="['grid min-w-0 grid-cols-[minmax(0,1fr)] empty:hidden', PLACES]" data-ui="list">
    <slot />
  </div>
</template>
