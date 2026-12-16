<script setup lang="ts">
/** 圖例：一排記號與名稱，放不下時換行，名稱太長時省略。記號是一小段線、虛線、方塊，或增加與減少的顏色；名稱後面可以接一個值 */

import type { LegendMark, LegendProps } from '@/types/parts'

import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
defineProps<LegendProps>()

/** 每一種記號：大小、形狀與顏色，沒有色系時是強調色 */
const MARKS: Record<LegendMark, string> = {
  bar: 'size-dot rounded-key bg-(--color-hue,var(--color-accent))',
  dash: 'h-0 w-icon-small border-t-(length:--stroke-line) border-dashed border-t-[color:var(--color-hue,var(--color-accent))]',
  down: 'size-dot rounded-key bg-down',
  line: 'h-(--stroke-line) w-icon-small rounded-pill bg-(--color-hue,var(--color-accent))',
  up: 'size-dot rounded-key bg-up',
  wash: 'size-dot rounded-key bg-dim opacity-(--opacity-wash)',
}

/** 小的資訊卡裡圖上面的圖例：一排不換行，放不下時橫向捲動、捲軸不畫，每一項照自己的寬 */
const IN_CARD = {
  item: '[[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart]>[data-ui=legend]>&]:flex-none',
  list: '[[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart]>&]:flex-nowrap [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart]>&]:overflow-x-auto [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart]>&]:[scrollbar-width:none] [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart]>&]:whitespace-nowrap',
}
</script>

<template>
  <ul
    :class="[
      'm-0 flex list-none flex-wrap gap-x-section gap-y-line p-0 text-micro text-dim',
      IN_CARD.list,
    ]"
    data-ui="legend"
  >
    <li
      v-for="item in items"
      :key="item.name"
      :class="['inline-flex min-w-0 items-center gap-line', IN_CARD.item]"
      :data-hue="item.hue"
    >
      <i :class="['flex-none', MARKS[item.mark ?? 'bar']]" :data-mark="item.mark ?? 'bar'" />
      <span class="min-w-0 truncate">
        <BaseFractions>{{ item.name }}</BaseFractions>
      </span>
      <BaseAmount v-if="item.amount" v-bind="item.amount" />
      <small v-else-if="item.value" class="text-micro text-dim tabular-nums">
        <BaseFractions>{{ item.value }}</BaseFractions>
      </small>
    </li>
  </ul>
</template>
