<script setup lang="ts">
/** 幾顆勾選框一組：預設的 slot 是寫出名稱的勾選框 × n。預設由左到右排，放不下時換行；直排的一個一列，列和列之間沒有間距 */

import { computed } from 'vue'

import type { ChecksProps } from '@/types/parts'

/** 屬性 */
const props = defineProps<ChecksProps>()

/** 排法：直排的是靠左的一欄，其餘由左到右、放不下時換行 */
const layout = computed(() =>
  props.column ? 'grid justify-items-start' : 'flex flex-wrap gap-x-item gap-y-line',
)
</script>

<template>
  <div
    :class="['min-w-0', layout]"
    :data-column="column ? '' : undefined"
    data-ui="checks"
    role="group"
  >
    <slot />
  </div>
</template>
