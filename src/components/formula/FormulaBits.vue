<script setup lang="ts">
/** 算式的每一段：參數、科目、鏡頭與名稱是大的標籤，數字與運算子是加粗的等寬字，函式的每一個參數是一格，格裡的段照同樣的畫法；可以點的算式按了一格送出游標移到那一格的結尾 */

import type { CursorEvent } from '@/types/app'
import type { IconId } from '@/types/parts'
import type { FormulaPart } from '@/types/widgets'

import BaseCaret from '@/components/base/formula/BaseCaret.vue'
import BaseFormulaCall from '@/components/base/formula/BaseFormulaCall.vue'
import BaseFormulaCell from '@/components/base/formula/BaseFormulaCell.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import { isBlank } from '@/utils/widgets/formula'

/** 屬性 */
const props = defineProps<{
  /** 每一段 */
  parts: FormulaPart[]
  /** 按了一格送出的游標的事件，位置由這裡補上；沒有時不能點 */
  pick?: CursorEvent
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出游標的事件 */
  send: [event: CursorEvent]
}>()

/** 名稱的圖示：照名稱的鍵，沒有的是編號 */
const REF_ICONS: Record<string, IconId> = { days: 'ph:calendar' }

/**
 * 按了一格：送出游標移到那一格的結尾。
 * @param end 那一格的結尾
 */
function press(end: number): void {
  if (props.pick) emit('send', { ...props.pick, at: end })
}
</script>

<template>
  <template v-for="(part, i) in parts" :key="i">
    <!-- 游標 -->
    <BaseCaret v-if="part.k === 'caret'" />
    <!-- 參數：天藍色、井字號 -->
    <BaseChip v-else-if="part.k === 'var'" hue="sky" icon="ph:hash" large :name="part.name" />
    <!-- 名稱：照鍵的圖示 -->
    <BaseChip
      v-else-if="part.k === 'ref'"
      :icon="REF_ICONS[part.id] ?? 'ph:list-numbers'"
      large
      :name="part.name"
    />
    <!-- 科目 -->
    <BaseChip v-else-if="part.k === 'node'" icon="ph:tree-structure" large :name="part.name" />
    <!-- 鏡頭 -->
    <BaseChip v-else-if="part.k === 'lens'" icon="ph:binoculars" large :name="part.name" />
    <!-- 函式：每一個參數一格，格裡的段照同樣的畫法，空的格寫要填什麼 -->
    <BaseFormulaCall v-else-if="part.k === 'call'" :name="part.name">
      <BaseFormulaCell
        v-for="(arg, j) in part.args"
        :key="j"
        :active="arg.active"
        :hint="isBlank(arg.parts) ? arg.hint : null"
        :press="Boolean(pick)"
        @click.stop
        @press="press(arg.end)"
      >
        <FormulaBits :parts="arg.parts" :pick="pick" @send="emit('send', $event)" />
      </BaseFormulaCell>
    </BaseFormulaCall>
    <!-- 數字與運算子：加粗的等寬字 -->
    <BaseText v-else numeric strong>{{ part.text }}</BaseText>
  </template>
</template>
