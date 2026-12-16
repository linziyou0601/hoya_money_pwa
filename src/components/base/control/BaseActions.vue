<script setup lang="ts">
/** 一排按鈕：預設的 slot 是按鈕 × n，一排等寬，用在表單最下面的動作，一排放不下每一顆的字時換行 */

/** 一排的樣子：由左到右、放不下時換行，按鈕之間一個項目的間距 */
const BASE = 'flex min-w-0 flex-wrap gap-item'

/** 所在的地方：整頁的最下面不縮，左右與下面是面板的內距 */
const PLACES =
  '[[data-ui=page]>&]:mx-panel [[data-ui=page]>&]:flex-none [[data-ui=page]>&]:pb-panel'
</script>

<template>
  <div :class="[BASE, PLACES]" data-ui="actions">
    <slot />
  </div>
</template>
