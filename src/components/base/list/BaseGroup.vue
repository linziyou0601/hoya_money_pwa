<script setup lang="ts">
/** 一段：收合列或小標加它下面的清單放在預設的 slot，之間一行的間距。表單裡的一段下面是 [data-fields] 的幾欄，欄和欄隔一個段落的間距 */

/** 一段裡的幾欄：和表單相同，欄和欄隔一個段落的間距，左右往內收一個項目的間距 */
const FIELDS =
  '[&>[data-fields]]:mx-item [&>[data-fields]]:grid [&>[data-fields]]:min-w-0 [&>[data-fields]]:grid-cols-[minmax(0,1fr)] [&>[data-fields]]:gap-section'

/** 剛出現的一塊：由 0 長到自己的高並淡入，長的時候裁掉超出的 */
const ENTERING = '[&>[data-entering]]:animate-grow-in [&>[data-entering]]:overflow-clip'

/** 所在的地方給的外距：面板與一頁的內容裡往外推一個項目的間距 */
const PLACES = '[:is([data-ui=panel],[data-body])>&]:-mx-item'
</script>

<template>
  <div
    :class="['grid min-w-0 grid-cols-[minmax(0,1fr)] gap-line', FIELDS, ENTERING, PLACES]"
    data-ui="group"
  >
    <slot />
  </div>
</template>
