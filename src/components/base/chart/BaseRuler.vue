<script setup lang="ts">
/** 偏離尺：一列一項，色塊與名稱、一條軌道、列尾寫「現在 / 目標」。每一列以自己的目標為零，所有列共用一把尺；軌道上是容許的區間、目標的中線與現在的點。現在在區間外的那一列，點的邊與列尾的字是注意的顏色 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { RulerProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { rulerOf } from '@/utils/parts/diagram'
import { shareText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<RulerProps>()

/** 一列：撐滿四欄、按鈕與輸入框的高，框線另外加在高的外面，列和列之間一條框線 */
const ROW =
  'col-span-full box-content grid min-h-control grid-cols-subgrid items-center border-t-(length:--stroke-hair) border-t-line first:border-t-0'

/** 現在的點：空心，邊是那一個色系，在區間外時是注意的顏色 */
const NOW = {
  inside:
    'absolute top-1/2 size-dot -translate-1/2 rounded-[50%] border-(length:--stroke-line) border-[color:var(--color-hue,var(--color-text))] bg-surface-solid',
  outside:
    'absolute top-1/2 size-dot -translate-1/2 rounded-[50%] border-(length:--stroke-line) border-warning bg-surface-solid',
}

/** 語系 */
const { t } = useI18n()

/** 每一列的位置 */
const rows = computed(() => rulerOf(props.items))
</script>

<template>
  <figure :aria-label="title" class="chart-figure" data-kind="ruler" data-ui="chart" role="img">
    <ol
      class="grid grid-cols-[auto_minmax(0,max-content)_minmax(calc(var(--spacing-control)*3),1fr)_auto] gap-x-item"
    >
      <li
        v-for="(item, i) in items"
        :key="i"
        :class="ROW"
        :data-hue="item.hue"
        :data-outside="rows[i]?.outside ? '' : undefined"
        :data-tip="
          tipOf([
            item.name,
            t('parts.chart.now', { value: shareText(item.now) }),
            t('parts.chart.target', {
              high: shareText(item.high),
              low: shareText(item.low),
              target: shareText(item.target),
            }),
          ])
        "
      >
        <i class="size-dot rounded-swatch bg-(--color-hue,var(--color-dim))" data-swatch />
        <span class="min-w-0 truncate text-note text-text">
          <BaseFractions>{{ item.name }}</BaseFractions>
        </span>
        <span class="relative h-dot rounded-pill bg-fill" data-track>
          <i
            class="absolute inset-y-0 rounded-pill border-(length:--stroke-hair) border-[color:var(--color-hue,var(--color-dim))] bg-[var(--color-hue-wash,var(--color-fill))]"
            data-range
            :style="{ left: `${rows[i]?.low}%`, right: `calc(100% - ${rows[i]?.high}%)` }"
          />
          <i
            class="absolute -inset-y-line left-1/2 border-l-(length:--stroke-thin) border-l-text"
            data-target
          />
          <i
            :class="rows[i]?.outside ? NOW.outside : NOW.inside"
            data-now
            :style="{ left: `${rows[i]?.now}%` }"
          />
        </span>
        <small
          :class="[
            'text-micro whitespace-nowrap tabular-nums',
            rows[i]?.outside ? 'text-warning' : 'text-dim',
          ]"
        >
          <BaseFractions>{{ `${shareText(item.now)} / ${shareText(item.target)}` }}</BaseFractions>
        </small>
      </li>
    </ol>
  </figure>
</template>
