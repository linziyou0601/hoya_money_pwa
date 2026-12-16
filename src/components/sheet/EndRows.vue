<script setup lang="ts">
/** 從與到：設定的卡，一端一列，左邊徽章，還沒選擇時是加號，名稱上面一行是哪一端與上面的層，右邊往右的箭頭，按了開科目的樹；選了科目的那一端下面一行是數字與幣別兩格，各帶自己的鍵，數字有算式時畫成算式的一格；從那一端徽章下面一個往下的箭頭接到到那一端 */

import type { AppEvent } from '@/types/app'
import type { EndCell, EndRowProps } from '@/types/widgets'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseFormulaCell from '@/components/base/formula/BaseFormulaCell.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'
import BaseSettings from '@/components/base/list/BaseSettings.vue'
import FormulaView from '@/components/formula/FormulaView.vue'

/** 屬性 */
defineProps<{
  /** 從與到兩端 */
  rows: EndRowProps[]
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一列或那一格的事件 */
  send: [event: AppEvent]
}>()

/**
 * 下面一行的每一格：數字與幣別，還沒選科目時沒有。
 * @param row 一端
 * @returns 每一格與它寫的字
 */
function cellsOf(row: EndRowProps): Array<[EndCell, string]> {
  const { amount, unit } = row
  return amount && unit
    ? [
        [amount, amount.text ?? ''],
        [unit, unit.name ?? ''],
      ]
    : []
}
</script>

<template>
  <BaseSettings>
    <!-- 每一端：按了開科目的樹 -->
    <BaseRow
      v-for="(row, i) in rows"
      :key="row.key"
      :badge="row.badge"
      :data-key="row.key"
      :down="i === 0"
      :empty="row.empty"
      go
      :hue="row.hue"
      :icon="row.badge ? undefined : 'ph:plus-circle'"
      :name="row.main"
      :over="row.top"
      :problem="row.problem"
      @press="emit('send', row.on.press)"
    >
      <template v-if="cellsOf(row).length" #foot>
        <template v-for="[cell, text] in cellsOf(row)" :key="cell.field">
          <!-- 有算式的數字：算式的一格，放不下時換行 -->
          <BaseFormulaCell
            v-if="cell.parts"
            :data-key="cell.field"
            press
            @press="emit('send', cell.on.press)"
          >
            <FormulaView :parts="cell.parts" />
          </BaseFormulaCell>
          <!-- 其餘：透明的按鈕 -->
          <BaseButton
            v-else
            :data-key="cell.field"
            kind="ghost"
            :name="text"
            @press="emit('send', cell.on.press)"
          />
        </template>
      </template>
    </BaseRow>
  </BaseSettings>
</template>
