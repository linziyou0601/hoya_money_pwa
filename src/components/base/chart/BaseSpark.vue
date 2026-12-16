<script setup lang="ts">
/** 小走勢：一條細一級的折線與最後一點，畫面上的大小固定，放在清單的列與卡裡，在直排的地方靠左。顏色是那一個色系或強調色；值都一樣時畫在中間，沒有值時是空的 */

import { computed } from 'vue'

import type { SparkProps } from '@/types/parts'

import { sparkOf } from '@/utils/parts/chart'

/** 屬性 */
const props = defineProps<SparkProps>()

/** 線與最後一點，沒有值時沒有 */
const spark = computed(() => sparkOf(props.values))
</script>

<template>
  <svg
    :aria-label="title"
    class="inline h-6 w-20 flex-none justify-self-start overflow-visible align-baseline text-[color:var(--color-hue,var(--color-accent))]"
    :data-hue="hue"
    data-ui="spark"
    role="img"
    viewBox="0 0 80 24"
  >
    <template v-if="spark">
      <!-- 折線 -->
      <polyline
        class="fill-none stroke-current stroke-(length:--stroke-thin) [stroke-linecap:round] [stroke-linejoin:round]"
        :points="spark.points"
        vector-effect="non-scaling-stroke"
      />
      <!-- 最後一點 -->
      <circle class="fill-current" :cx="spark.x" :cy="spark.y" r="2.5" />
    </template>
  </svg>
</template>
