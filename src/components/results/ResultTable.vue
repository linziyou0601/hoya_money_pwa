<script setup lang="ts">
/** 結果的表：鏡頭的表與收據的分錄畫成零件的表，有值的格子是數字、沒有值的是一槓或空著；按了欄名送出排序的事件並補上第幾欄，欄名不能排序的表欄名是字，按了一列送出那一列的事件 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { AmountValue } from '@/types/parts'
import type { ResultTableProps } from '@/types/widgets'

import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseTable from '@/components/base/table/BaseTable.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一張表 */
  table: ResultTableProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出排序或一列的事件 */
  send: [event: AppEvent]
}>()

/** 零件的列：格子的字留空，由格子的插槽畫 */
const rows = computed(() =>
  props.table.rows.map(({ cells, depth, hue, name }) => ({
    cells: cells.map(() => ''),
    depth,
    hue,
    name,
  })),
)

/** 零件的合計 */
const total = computed(() => {
  const { total: sum } = props.table
  return sum && { cells: sum.cells.map(() => ''), name: sum.name }
})

/** 選到的列：沒有時沒有 */
const picked = computed(() => {
  const index = props.table.rows.findIndex((row) => row.selected)
  return index < 0 ? undefined : index
})

/**
 * 一格的數字。
 * @param row 第幾列，合計時沒有
 * @param column 第幾欄
 * @returns 有值時是那一格的數字，換不了的帶著錯誤；沒有值時是空的
 */
function amountsAt(row: number | undefined, column: number): AmountValue[] {
  const cells = row === undefined ? props.table.total?.cells : props.table.rows[row]?.cells
  const cell = cells?.[column]
  if (!cell) return []
  const { decimals, dir, error, kind, unit, value } = cell
  return [{ decimals, dir, error, kind, unit, value }]
}

/**
 * 按了欄名：送出排序的事件，補上第幾欄。
 * @param column 第幾欄
 */
function sort(column: number): void {
  const { on } = props.table
  if (on) emit('send', { ...on.sort, column })
}

/**
 * 按了一列：送出那一列的事件。
 * @param index 第幾列
 */
function pick(index: number): void {
  const row = props.table.rows[index]
  if (row) emit('send', row.on.press)
}
</script>

<template>
  <BaseTable
    :data-key="table.key"
    :dir="table.dir"
    :fixed="table.fixed"
    :head="table.head"
    :name="table.name"
    :rows="rows"
    :picked="picked"
    :sort="table.sort"
    :total="total"
    @pick="pick"
    @sort="sort"
  >
    <template #cells="{ row, column }">
      <BaseAmount v-for="(amount, i) in amountsAt(row, column)" :key="i" v-bind="amount" />
      <template v-if="!table.blank && !amountsAt(row, column).length">-</template>
    </template>
  </BaseTable>
</template>
