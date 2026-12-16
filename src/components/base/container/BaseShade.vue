<script setup lang="ts">
/** 浮著的導覽或頁首後面的一層底：面板的底由貼著的那一邊往另一邊漸淡、模糊也一起漸弱，看得出導覽浮在上面又不搶眼。預設貼著下緣、由下往上整段淡出；上緣的遮住捲上去的內容，由上往下撐滿，到最後一段才淡出；位置與高由放它的地方決定 */

import type { ShadeProps } from '@/types/parts'

/** 屬性 */
defineProps<ShadeProps>()

/** 每一層都有的樣子：後面的場景模糊，手勢穿過它 */
const BASE = 'pointer-events-none [backdrop-filter:var(--blur-panel)]'

/** 每一邊的漸淡：面板的底與遮罩由貼著的那一邊往另一邊淡出；下緣的整段淡出，上緣的撐滿到最後一個面板的內距才淡出 */
const FADES = {
  bottom:
    'bg-[linear-gradient(to_top,var(--color-surface),transparent)] [mask-image:linear-gradient(to_top,black,transparent)]',
  top: 'bg-[linear-gradient(to_bottom,var(--color-surface)_calc(100%-var(--spacing-panel)),transparent)] [mask-image:linear-gradient(to_bottom,black_calc(100%-var(--spacing-panel)),transparent)]',
}
</script>

<template>
  <div aria-hidden="true" :class="[BASE, FADES[edge ?? 'bottom']]" data-ui="shade" />
</template>
