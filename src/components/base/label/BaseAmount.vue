<script setup lang="ts">
/** 數字：金額與數量，千分位、固定的小數位數、數字等寬、不換行，字照所在的地方。方向、交易的種類、負的餘額與算不出來的各有顏色，單位小一級、弱化，隱藏金額時換成點 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { AmountSize, AmountValue, Dir, MoneyKind } from '@/types/parts'

import { MASK_DOTS } from '@/constants/screen'
import { amountText, tipOf } from '@/utils/parts/format'

import BaseFractions from './BaseFractions.vue'

/** 屬性 */
const props = withDefaults(defineProps<AmountValue>(), { decimals: 0 })

/** 每一種大小的字：大的數字給數字卡與資源格，標題字的數字給小的資訊卡 */
const SIZES: Record<AmountSize, string> = { large: 'text-figure', title: 'text-title' }

/** 每一種方向的顏色 */
const DIRS: Record<Dir, string> = { down: 'text-down', up: 'text-up' }

/** 每一種交易的種類的顏色 */
const KINDS: Record<MoneyKind, string> = {
  inflow: 'text-inflow',
  outflow: 'text-outflow',
  transfer: 'text-transfer',
}

/** 所在的地方給的字：淡的小標與圓餅的每一片是加粗的註記字，圓餅的中心是加粗的本文字與字的顏色，這幾處的數字照比例寬 */
const PLACES = [
  '[[data-ui=heading][data-quiet]>&]:text-note-strong [[data-ui=heading][data-quiet]>&]:normal-nums',
  '[[data-ui=chart]_[data-center]>&]:text-body-strong [[data-ui=chart]_[data-center]>&]:normal-nums [[data-ui=chart]_[data-center]>&]:text-text',
  '[[data-ui=chart]_[data-slices]>li>&]:text-note-strong [[data-ui=chart]_[data-slices]>li>&]:normal-nums',
]

/** 語系 */
const { locale, t } = useI18n()

/** 餘額照正負號 */
const balance = computed(() =>
  props.balance && !props.error ? (props.value < 0 ? 'negative' : 'positive') : undefined,
)

/** 數字的字：千分位、固定的小數位數，無限大與 NaN 寫沒有值的字 */
const text = computed(() =>
  Number.isFinite(props.value)
    ? amountText(props.value, locale.value, props.decimals, props.signed)
    : t('parts.empty'),
)

/** 顏色：算不出來的是危急，再來是負的餘額、交易的種類、方向 */
const tone = computed(() => {
  if (props.error) return 'text-critical'
  if (balance.value === 'negative') return 'text-negative'
  if (props.kind) return KINDS[props.kind]
  return props.dir && DIRS[props.dir]
})

/** 數字的 class：大小、顏色與所在的地方給的 */
const classes = computed(() => [
  'tabular-nums whitespace-nowrap',
  props.size && SIZES[props.size],
  tone.value,
  PLACES,
])

/** 單位的 class：小一級、弱化，大的與標題字的數字裡是加粗的註記字 */
const unitClass = computed(() => [
  'ms-line text-dim normal-nums',
  props.size ? 'text-note-strong' : 'text-micro',
])
</script>

<template>
  <span
    :class="classes"
    :data-balance="balance"
    :data-dir="error ? undefined : dir"
    :data-error="error ? '' : undefined"
    :data-kind="error ? undefined : kind"
    :data-size="size"
    :data-tip="error ? tipOf(error.tip) : undefined"
    data-ui="amount"
  >
    <!-- 數字，算不出來時是錯誤的名稱 -->
    <span class="in-data-masked:hidden" data-shown>
      <BaseFractions>{{ error ? error.name : text }}</BaseFractions>
    </span>
    <!-- 隱藏金額時代替數字的點 -->
    <span v-if="!error" class="hidden tracking-caption in-data-masked:inline" data-dots>{{
      MASK_DOTS
    }}</span>
    <!-- 單位 -->
    <small v-if="unit && !error" :class="unitClass">
      <BaseFractions>{{ unit }}</BaseFractions>
    </small>
  </span>
</template>
