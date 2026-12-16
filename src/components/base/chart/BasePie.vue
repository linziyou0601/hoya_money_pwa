<script setup lang="ts">
/** 圓餅：一個環，每一片照大小由大到小、由上面順時針排，片和片之間一條縫；超過六片時前五片照畫，其餘併成一片「其他」，提示寫出併進去的每一片。中間是合計與它的名稱；旁邊的圖例一列一片：色點、名稱、佔幾成、值。放不下時圖例換到下面，環置中。負的值當成零 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { PieProps } from '@/types/parts'

import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseDot from '@/components/base/label/BaseDot.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { pieOf } from '@/utils/parts/diagram'
import { amountText, shareText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<PieProps>()

/** 最多幾片 */
const MOST = 6

/** 整張圖：放得下時左邊是環、右邊是圖例，放不下時換行、置中 */
const FIGURE =
  'm-0 flex min-w-0 flex-wrap items-center justify-center gap-panel text-micro text-dim'

/** 環：邊長是大的徽章的兩倍半，小的資訊卡裡最大是卡的高 */
const RING =
  'relative aspect-square w-[calc(var(--spacing-face)*2.5)] flex-none [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=pie]_&]:w-[min(calc(var(--spacing-face)*2.5),100cqh)]'

/** 圖例的一列：色點、名稱、佔幾成與值，列和列之間一條框線 */
const SLICE =
  'grid min-h-key grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-item border-t-(length:--stroke-hair) border-t-line py-line text-note text-text first:border-t-0'

/** 語系 */
const { locale, t } = useI18n()

/** 合計與每一片 */
const pie = computed(() => pieOf(props.slices, MOST))

/** 每一片的名稱：併成的那一片是「其他」 */
const names = computed(() =>
  pie.value.slices.map((s) => (s.rest ? t('parts.chart.other') : s.name)),
)

/**
 * 一片佔幾成：到小數一位，合計是零時寫沒有值的字。
 * @param share 佔的比例
 * @returns 字
 */
function shareOf(share: number): string {
  return pie.value.total ? shareText(share) : t('parts.empty')
}

/**
 * 併成的那一片的提示：「其他」與併進去的每一片的名稱與值。
 * @param index 第幾片
 * @returns 每一行，那一片沒有併進去的時是空的
 */
function restOf(index: number): string[] {
  const rest = pie.value.slices[index]?.rest ?? []
  return rest.length
    ? [
        names.value[index] ?? '',
        ...rest.map((x) => `${x.name} ${amountText(x.value, locale.value)}`),
      ]
    : []
}

/**
 * 一片的提示：名稱、值與佔幾成；併成的那一片寫出併進去的每一片與佔幾成。
 * @param index 第幾片
 * @returns data-tip 的值
 */
function sliceTip(index: number): string {
  const slice = pie.value.slices[index]
  if (!slice) return tipOf([])
  const share = shareOf(slice.share)
  return slice.rest
    ? tipOf([...restOf(index), share])
    : tipOf([slice.name, amountText(slice.value, locale.value), share])
}
</script>

<template>
  <figure :aria-label="title" :class="FIGURE" data-kind="pie" data-ui="chart" role="img">
    <!-- 環與中間的合計 -->
    <div :class="RING" data-ring>
      <svg aria-hidden="true" class="block size-full" viewBox="0 0 100 100">
        <circle class="fill-none stroke-fill" cx="50" cy="50" data-track r="40" stroke-width="14" />
        <g transform="rotate(-90 50 50)">
          <circle
            v-for="(slice, i) in pie.slices"
            :key="i"
            class="fill-none stroke-(color:--color-hue,var(--color-dim))"
            cx="50"
            cy="50"
            :data-hue="slice.hue"
            :data-tip="sliceTip(i)"
            r="40"
            :stroke-dasharray="slice.dash"
            :stroke-dashoffset="slice.offset"
            stroke-width="14"
          />
        </g>
      </svg>
      <div
        class="absolute inset-0 grid place-content-center justify-items-center text-center"
        data-center
      >
        <BaseAmount :value="pie.total" />
        <small class="text-micro text-dim">
          <BaseFractions>{{ totalName ?? t('parts.sum') }}</BaseFractions>
        </small>
      </div>
    </div>
    <!-- 每一片的圖例 -->
    <ul class="grid min-w-0 flex-[1_1_calc(var(--spacing-face)*3)]" data-slices>
      <li
        v-for="(slice, i) in pie.slices"
        :key="i"
        :class="SLICE"
        :data-tip="slice.rest ? tipOf(restOf(i)) : undefined"
      >
        <BaseDot :hue="slice.hue ?? 'ink'" />
        <span class="truncate">
          <BaseFractions>{{ names[i] }}</BaseFractions>
        </span>
        <small class="text-note text-dim tabular-nums">
          <BaseFractions>{{ shareOf(slice.share) }}</BaseFractions>
        </small>
        <BaseAmount :value="slice.value" />
      </li>
    </ul>
  </figure>
</template>
