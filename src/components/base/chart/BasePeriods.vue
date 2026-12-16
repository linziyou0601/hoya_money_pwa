<script setup lang="ts">
/** 期間條：一排等寬的欄，每一欄由上到下是值、以中線為基線上下長的短直條、期間的名稱與一行小字。值與直條照正負是增加或減少的顏色，直條的高照值的絕對值的平方根，最大的那一欄是一半的高，最小也看得見；選取的那一欄有底，滑過的那一欄有底、直條變亮；放不下時橫向捲動 */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { PeriodsProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { ratiosOf } from '@/utils/parts/diagram'
import { amountText, shortText, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<PeriodsProps>()

/** 小的資訊卡裡：撐滿卡的高 */
const IN_CARD = {
  col: '[[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:min-h-0 [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:grid-rows-[auto_minmax(0,1fr)_auto] [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:py-line',
  figure:
    '[[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:h-full [[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:min-h-0 [[data-ui=card][data-info]:not([data-size=full])>[data-view]>&]:grid-rows-[minmax(0,1fr)]',
  fill: '[[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:h-full [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:min-h-0',
  track:
    '[[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:h-auto [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart][data-kind=periods]_&]:min-h-0',
}

/** 捲動框：橫向捲動、細的捲軸，小的資訊卡裡不畫捲軸 */
const SCROLL =
  'grid min-w-0 content-start gap-y-item overflow-x-auto @container [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin] [touch-action:pan-x_pan-y] [[data-ui=card][data-info]:not([data-size=full])_[data-ui=chart]_&]:[scrollbar-width:none]'

/** 一排欄：一欄最窄是它的字的寬 */
const COLS = 'grid grid-cols-[repeat(var(--slots),minmax(max-content,1fr))]'

/** 一欄：字置中，按鈕的圓角，選取的那一欄有底、其餘滑過時有底 */
const COL = {
  picked: 'relative grid justify-items-center rounded-control bg-fill p-item text-center',
  plain:
    'relative grid justify-items-center rounded-control p-item text-center hover:bg-fill data-hover:bg-fill',
}

/** 每一種方向的顏色：值的字與直條 */
const DIRS = {
  down: { bar: 'bg-down', value: 'text-down' },
  up: { bar: 'bg-up', value: 'text-up' },
}

/** 直條的軌道：高十六格，中間一條基線，相鄰的欄連成一條 */
const TRACK =
  'relative -mx-item h-16 justify-self-stretch before:absolute before:inset-x-0 before:top-1/2 before:border-t-(length:--stroke-hair) before:border-t-line'

/** 直條：寬四格、鍵帽的圓角，由中線往上或往下長，最矮是長條的粗；滑過那一欄時變亮 */
const BAR =
  'absolute left-1/2 h-[max(var(--spacing-bar),var(--size)*50%)] w-4 -translate-x-1/2 rounded-key transition-[filter] [[data-col]:is(:hover,[data-hover])_&]:[filter:var(--filter-lit)]'

/** 語系 */
const { locale } = useI18n()

/** 每一欄的直條的高：值的絕對值的平方根，最大的那一欄是 1 */
const sizes = computed(() => ratiosOf(props.items.map((it) => it.value)).map(Math.sqrt))
</script>

<template>
  <figure
    :aria-label="title"
    :class="['chart-figure', IN_CARD.figure]"
    data-kind="periods"
    data-ui="chart"
    role="img"
    :style="{ '--slots': items.length }"
  >
    <div :class="[SCROLL, IN_CARD.fill]" data-scroll>
      <div :class="[COLS, IN_CARD.fill]" data-cols>
        <div
          v-for="(item, i) in items"
          :key="i"
          :class="[item.selected ? COL.picked : COL.plain, IN_CARD.col]"
          data-col
          :data-dir="item.value < 0 ? 'down' : 'up'"
          :data-picked="item.selected ? '' : undefined"
          :data-tip="tipOf([item.name, amountText(item.value, locale), item.note])"
        >
          <span
            :class="[
              'text-body-strong whitespace-nowrap tabular-nums',
              DIRS[item.value < 0 ? 'down' : 'up'].value,
            ]"
            data-value
          >
            <BaseFractions>{{ shortText(item.value, locale, true) }}</BaseFractions>
          </span>
          <span :class="[TRACK, IN_CARD.track]" data-track>
            <i
              :class="[
                BAR,
                DIRS[item.value < 0 ? 'down' : 'up'].bar,
                item.value < 0 ? 'top-1/2' : 'bottom-1/2',
              ]"
              :data-below="item.value < 0 ? '' : undefined"
              :style="{ '--size': sizes[i] }"
            />
          </span>
          <span class="text-body-strong whitespace-nowrap text-text" data-period>
            <BaseFractions>{{ item.name }}</BaseFractions>
          </span>
          <small v-if="item.note" class="text-micro whitespace-nowrap tabular-nums">
            <BaseFractions>{{ item.note }}</BaseFractions>
          </small>
        </div>
      </div>
    </div>
  </figure>
</template>
