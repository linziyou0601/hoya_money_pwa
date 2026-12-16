<script setup lang="ts">
/** 標籤：標在一列右邊的小牌子。玻璃上是半透明的色系底、淺色的字，海圖紙上是實心的色系底、紙色的字，沒有色系時是強調色。名稱太長時省略，筆數、大的、牌、建議與買賣各是一個屬性，可以按的是一顆按鈕，按了發出 press */

import { computed } from 'vue'

import type { ChipProps, TradeSide } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import { tipOf } from '@/utils/parts/format'

import BaseFractions from './BaseFractions.vue'

/** 屬性 */
const props = defineProps<ChipProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了 */
  press: []
}>()

/** 每一個標籤都有的樣子 */
const BASE = 'box-border inline-flex max-w-full items-center gap-line px-item whitespace-nowrap'

/** 可以按的：按鈕的外觀、字置中，滑過時一圈和字同色的細框，按下是選取的底，選取是強調色，焦點框畫在外面 */
const PRESS =
  'm-0 pressable appearance-none justify-center border-0 hover:shadow-[inset_0_0_0_1px_currentColor] active:bg-[var(--color-hue-picked,var(--color-picked))] aria-pressed:bg-accent aria-pressed:text-accent-ink'

/** 買賣的底：買賣的顏色當作色系 */
const TRADES: Record<TradeSide, string> = {
  buy: '[--color-hue:var(--color-buy)]',
  sell: '[--color-hue:var(--color-sell)]',
}

/** 所在的地方給的排法：清單的列的小字裡可以縮、最窄放得下幾個字，收合列裡照自己的寬，圖上的籤照名稱的寬，導覽的項目的筆數疊在圖示的右上角 */
const PLACES = [
  '[[data-ui=row]_[data-minor]>&]:flex-[0_1_auto] [[data-ui=row]_[data-minor]>&]:min-w-[calc(var(--chars,2)*var(--spacing)*3+2*var(--spacing-item))] [[data-ui=row]_[data-minor]>&]:max-w-[calc(var(--spacing-control)*4)]',
  '[[data-ui=fold]>&]:flex-none',
  '[[data-ui=chart]_[data-y]>[data-tag]>&]:max-w-none [[data-ui=chart]_[data-pin]>&]:max-w-none',
  '[[data-ui=nav-item]>[data-icon]>&]:absolute [[data-ui=nav-item]>[data-icon]>&]:top-[calc(var(--spacing-line)/-2)] [[data-ui=nav-item]>[data-icon]>&]:left-[calc(100%-var(--spacing-line))] [[data-ui=nav-item]>[data-icon]>&]:max-w-none [[data-ui=nav-item]>[data-icon]>&]:min-h-[calc(var(--spacing)*4)] [[data-ui=nav-item]>[data-icon]>&]:min-w-[calc(var(--spacing)*4)] [[data-ui=nav-item]>[data-icon]>&]:px-line',
]

/** 按鈕裡的筆數：疊在按鈕的右上角，小一點 */
const ON_BUTTON =
  '[[data-ui=button]>&]:absolute [[data-ui=button]>&]:top-[calc(var(--spacing-line)/-2)] [[data-ui=button]>&]:right-[calc(var(--spacing-line)/-2)] [[data-ui=button]>&]:max-w-none [[data-ui=button]>&]:min-h-[calc(var(--spacing)*4)] [[data-ui=button]>&]:min-w-[calc(var(--spacing)*4)] [[data-ui=button]>&]:px-line'

/** 底：建議的透明，筆數是實心的色系或強調色，其餘是標籤的底，牌多一層亮的漸層 */
const back = computed(() => {
  const { count, plate, suggest } = props
  if (suggest) return 'bg-transparent'
  const fill = count
    ? 'bg-[var(--color-hue,var(--color-accent))]'
    : 'bg-[var(--color-hue-chip,var(--color-chip))]'
  return plate
    ? [fill, 'bg-[linear-gradient(to_bottom,var(--color-fill-hover),transparent)]']
    : fill
})

/** 字的顏色：建議的是字的顏色，筆數是表面的底色或強調色上的字，其餘是標籤上的字 */
const color = computed(() => {
  const { count, hue, suggest } = props
  if (suggest) return 'text-text'
  if (count) return hue ? 'text-surface-solid' : 'text-accent-ink'
  return 'text-on-chip'
})

/** 大小與形狀：每一個屬性只有一個 class，最窄、最矮、圓角、字與框線各取一種 */
const shape = computed(() => {
  const { count, large, plate, press, suggest } = props
  return [
    count ? 'min-w-key justify-center' : press && 'min-w-inner',
    large || press ? 'min-h-inner' : 'min-h-key',
    count
      ? 'rounded-pill'
      : plate
        ? 'rounded-[var(--radius-control)_0]'
        : large
          ? 'rounded-control'
          : 'rounded-key',
    suggest ? 'text-note' : large && !plate ? 'text-body-strong' : 'text-micro-strong',
    count && !suggest && 'tabular-nums',
    suggest
      ? 'shadow-[inset_0_0_0_1px_var(--color-line)] aria-pressed:shadow-none'
      : plate && 'shadow-[inset_0_0_0_var(--stroke-hair)_var(--tone-yellow)]',
    count && ON_BUTTON,
  ]
})

/** 後面的小字：建議的是弱化的最小的字、選取時和標籤的字同色，其餘小一號 */
const tailClass = computed(() =>
  props.suggest
    ? ['text-micro', props.press && props.pressed ? 'text-inherit' : 'text-dim']
    : '[font-size:smaller]',
)
</script>

<template>
  <component
    :is="press ? 'button' : 'span'"
    :aria-pressed="press && pressed !== undefined ? String(pressed) : undefined"
    :class="[BASE, back, color, shape, trade && TRADES[trade], press && PRESS, PLACES]"
    :data-count="count ? '' : undefined"
    :data-hue="hue"
    :data-inner="press ? '' : undefined"
    :data-large="large ? '' : undefined"
    :data-plate="plate ? '' : undefined"
    :data-suggest="suggest ? '' : undefined"
    :data-tip="tip && tipOf(tip)"
    :data-trade="trade"
    data-ui="chip"
    :type="press ? 'button' : undefined"
    @click="press && emit('press')"
  >
    <!-- 圖示：實心、小的 -->
    <BaseIcon v-if="icon" :name="icon" size="small" variant="fill" />
    <!-- 名稱：太長時省略 -->
    <span class="min-w-0 overflow-hidden text-ellipsis">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
    <!-- 後面的小字 -->
    <small v-if="tail !== undefined" :class="tailClass">
      <BaseFractions>{{ tail }}</BaseFractions>
    </small>
  </component>
</template>
