<script setup lang="ts">
/** 進度環：一個小的環，走了多少、中間寫幾成，下面是名稱與一行小字，在放它的地方置中。超過的畫滿，走了多少是那一個色系或強調色，有等級時是那一個等級的顏色。大的給滿版的檢視器，不寫名稱的把名稱寫在 aria-label */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Level } from '@/types/lens'
import type { ProgressProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { ringOf } from '@/utils/parts/diagram'

/** 屬性 */
const props = defineProps<ProgressProps>()

/** 整張圖：上下一欄、置中，邊長是大的徽章的一倍半，大的三倍 */
const FIGURE =
  'm-0 grid min-w-0 grid-cols-[minmax(0,1fr)] justify-items-center gap-line justify-self-center text-micro text-dim'

/** 每一種大小的寬 */
const WIDTHS = {
  large: 'w-[calc(var(--spacing-face)*3)]',
  small: 'w-[calc(var(--spacing-face)*1.5)]',
}

/** 每一個等級的顏色 */
const LEVELS: Partial<Record<Level, string>> = {
  critical: 'stroke-critical',
  good: 'stroke-good',
  warning: 'stroke-warning',
}

/** 語系 */
const { t } = useI18n()

/** 走了幾成 */
const percent = computed(() => `${Math.round(props.value * 100)}%`)

/** 走了多少的顏色：等級，再來是色系，都沒有時是強調色 */
const paint = computed(
  () =>
    (props.level && LEVELS[props.level]) ??
    (props.hue ? 'stroke-(color:--color-hue)' : 'stroke-accent'),
)
</script>

<template>
  <figure
    :aria-label="t('parts.chart.value', { name, value: percent })"
    :class="[FIGURE, WIDTHS[large ? 'large' : 'small']]"
    :data-hue="hue"
    data-kind="ring"
    :data-large="large ? '' : undefined"
    :data-level="level"
    data-ui="chart"
    role="img"
  >
    <!-- 環與中間的幾成 -->
    <div class="relative aspect-square w-full flex-none" data-ring>
      <svg aria-hidden="true" class="block size-full" viewBox="0 0 100 100">
        <circle class="fill-none stroke-fill" cx="50" cy="50" data-track r="40" stroke-width="10" />
        <circle
          :class="['fill-none', paint]"
          cx="50"
          cy="50"
          r="40"
          :stroke-dasharray="ringOf(value)"
          stroke-linecap="round"
          stroke-width="10"
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div
        class="absolute inset-0 grid place-content-center justify-items-center text-center"
        data-center
      >
        <b class="text-body-strong text-text tabular-nums">{{ percent }}</b>
      </div>
    </div>
    <!-- 名稱與一行小字 -->
    <figcaption
      v-if="(name && !quiet) || note"
      class="grid max-w-full justify-items-center text-center text-note-strong text-text"
    >
      <span v-if="name && !quiet" class="max-w-full truncate">
        <BaseFractions>{{ name }}</BaseFractions>
      </span>
      <small v-if="note" class="text-micro text-dim">
        <BaseFractions>{{ note }}</BaseFractions>
      </small>
    </figcaption>
  </figure>
</template>
