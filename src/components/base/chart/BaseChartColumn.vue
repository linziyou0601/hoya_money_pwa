<script setup lang="ts">
/** 圖的一欄字：刻度欄或末端的字。每一個字的中線在它的位置上，看不見的最長的那一個照同一種畫法撐出這一欄的寬；捲動框左邊的靠右，右邊的靠左。字是金額時隱藏金額時換成點，線的末端的值是那一條線的顏色、加粗，標籤是實心的籤 */

import { computed } from 'vue'

import type { ChartColumnProps } from '@/types/parts'

import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { moneyOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<ChartColumnProps>()

/** 每一種字：線的末端的值是加粗的最小的字、那一條線的顏色，標籤的字照籤，其餘數字等寬 */
const KINDS = {
  end: 'text-micro-strong normal-nums text-[color:var(--color-hue,var(--color-text))]',
  plain: 'tabular-nums',
  tag: '',
}

/** 撐寬的那一個：看不見、沒有高 */
const SIZE = 'invisible block h-0 overflow-hidden whitespace-nowrap'

/** 撐出這一欄的寬的字：字最長的第一個，沒有字時沒有 */
const size = computed(() =>
  props.marks.reduce<(typeof props.marks)[number] | undefined>(
    (a, b) => (a && a.text.length >= b.text.length ? a : b),
    undefined,
  ),
)

/**
 * 一個字的 class：中線對齊位置，靠捲動框的那一邊。
 * @param kind 種類
 * @returns 每一個 class
 */
function markClass(kind: 'end' | 'tag' | undefined): string[] {
  return [
    'absolute translate-y-1/2 whitespace-nowrap',
    props.after ? 'left-0' : 'right-0',
    KINDS[kind ?? 'plain'],
  ]
}
</script>

<template>
  <div :class="['relative h-full', after ? 'text-start' : 'text-end']" data-y>
    <!-- 撐寬的那一個 -->
    <span
      v-if="size"
      :class="[SIZE, KINDS[size.kind ?? 'plain']]"
      :data-end="size.kind === 'end' ? '' : undefined"
      :data-hue="size.hue"
      data-size
      :data-tag="size.kind === 'tag' ? '' : undefined"
    >
      <BaseChip v-if="size.kind === 'tag'" :hue="size.hue" :name="size.text" />
      <BaseFractions v-else>{{ size.money ? moneyOf(size.text) : size.text }}</BaseFractions>
    </span>
    <!-- 每一個字 -->
    <span
      v-for="(mark, i) in marks"
      :key="i"
      :class="markClass(mark.kind)"
      :data-end="mark.kind === 'end' ? '' : undefined"
      :data-hue="mark.hue"
      :data-tag="mark.kind === 'tag' ? '' : undefined"
      :style="{ bottom: `${mark.at}%` }"
    >
      <BaseChip v-if="mark.kind === 'tag'" :hue="mark.hue" :name="mark.text" />
      <BaseFractions v-else>{{ mark.money ? moneyOf(mark.text) : mark.text }}</BaseFractions>
    </span>
  </div>
</template>
