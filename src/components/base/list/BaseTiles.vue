<script setup lang="ts">
/** 一片格子：格子 × n 放在預設的 slot，每一列欄數格、格和格一樣寬，之間一行的間距。照放得下排的一列最多欄數格，一格窄於十四格加左右各一行時少一格 */

import { computed } from 'vue'

import type { TilesProps } from '@/types/parts'

/** 屬性 */
const props = withDefaults(defineProps<TilesProps>(), { columns: 5 })

/** 每一列欄數格 */
const FIXED = 'grid-cols-[repeat(var(--columns),minmax(0,1fr))]'

/** 照放得下排的：一格最窄是十四格加左右各一行，一列最多欄數格 */
const FIT =
  'grid-cols-[repeat(auto-fill,minmax(max(var(--spacing)*14+2*var(--spacing-line),(100%-(var(--columns)-1)*var(--spacing-line))/var(--columns)),1fr))]'

/** 所在的地方給的外距：一段裡往內收一個項目的間距 */
const PLACES = '[[data-ui=group]>&]:mx-item'

/** 一片的 class：欄照每一列欄數格或照放得下排 */
const classes = computed(() => ['grid gap-line', props.fit ? FIT : FIXED, PLACES])
</script>

<template>
  <div
    :class="classes"
    :data-fit="fit ? '' : undefined"
    data-ui="tiles"
    :style="{ '--columns': columns }"
  >
    <slot />
  </div>
</template>
