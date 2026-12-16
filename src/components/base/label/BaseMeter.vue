<script setup lang="ts">
/** 長條：0 到 1 的一個量，寬是所在的地方的寬，超過 1 的畫滿，填滿的部分是燈號的等級、色系或強調色 */

import { computed } from 'vue'

import type { Level } from '@/types/lens'
import type { MeterProps } from '@/types/parts'

/** 屬性 */
const props = defineProps<MeterProps>()

/** 每一個燈號的等級的顏色，沒有等級的照色系 */
const LEVELS: Partial<Record<Level, string>> = {
  critical: 'bg-critical',
  good: 'bg-good',
  serious: 'bg-serious',
  warning: 'bg-warning',
}

/** 所在的地方給的排法：清單的列裡上下各隔一行、最後一條下面貼齊，數字卡與成就卡裡撐滿 */
const PLACES = [
  '[[data-ui=row]_[data-lines]>&]:my-line [[data-ui=row]_[data-lines]>&:last-child]:mb-0',
  '[[data-ui=figure]>[data-ui=card]>&]:w-full [[data-ui=prize]>[data-ui=card]>&]:w-full [[data-ui=prize][data-large]>&]:w-full',
]

/** 畫出來的量：0 到 1 */
const fill = computed(() => Math.min(1, Math.max(0, props.value)))

/** 填滿的部分的顏色 */
const paint = computed(
  () => (props.level && LEVELS[props.level]) ?? 'bg-[var(--color-hue,var(--color-accent))]',
)
</script>

<template>
  <span
    :aria-label="title"
    aria-valuemax="1"
    aria-valuemin="0"
    :aria-valuenow="value"
    :class="['block h-bar overflow-hidden rounded-bar bg-fill-press', PLACES]"
    :data-hue="hue"
    :data-level="level"
    data-ui="meter"
    role="meter"
    :style="{ '--value': fill }"
  >
    <i :class="['block h-full w-[calc(var(--value)*100%)] rounded-[inherit]', paint]" />
  </span>
</template>
