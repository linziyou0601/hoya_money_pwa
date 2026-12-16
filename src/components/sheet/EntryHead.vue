<script setup lang="ts">
/** 表頭：一張面板圓角的卡，由上到下是靠左的總金額、日期與時間兩顆外框的小籤、沒有框的備註與用過的備註的建議。總金額是數字，規則的表頭寫成算式，有事件時可以按，按了開那一筆的數字鍵盤，別的單位與換成的寫在下面一句。按了小籤送出彈出挑選的事件，打字送出修改備註的事件 */

import type { AppEvent } from '@/types/app'
import type { AmountValue } from '@/types/parts'
import type { EntryHeadProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseTotal from '@/components/base/label/BaseTotal.vue'
import NoteField from '@/components/fields/NoteField.vue'
import SuggestChips from '@/components/fields/SuggestChips.vue'
import FormulaView from '@/components/formula/FormulaView.vue'

/** 屬性 */
const props = defineProps<{
  /** 表頭 */
  head: EntryHeadProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出開數字鍵盤、彈出挑選或修改備註的事件 */
  send: [event: AppEvent]
}>()

/**
 * 寫成數字的總金額。
 * @returns 數字，寫成算式或沒有總金額時是沒有
 */
function amountOf(): AmountValue | undefined {
  const { total } = props.head
  return total && 'value' in total ? total : undefined
}

/**
 * 按了總金額：有事件時送出它。
 */
function press(): void {
  if (props.head.on) emit('send', props.head.on.press)
}
</script>

<template>
  <div class="grid min-w-0" data-ui="entry-head">
    <!-- 一張面板圓角的卡 -->
    <BaseCard class="grid grid-cols-[minmax(0,1fr)] gap-item p-section" round="panel">
      <!-- 總金額：靠左，有事件時可以按 -->
      <BaseTotal
        :amount="amountOf()"
        :name="head.name"
        :note="head.sub"
        :press="Boolean(head.on)"
        start
        @press="press"
      >
        <template v-if="head.total && 'parts' in head.total" #body>
          <!-- 寫成算式的總金額 -->
          <FormulaView :parts="head.total.parts" />
        </template>
      </BaseTotal>
      <!-- 日期與時間：外框的小籤，放不下時換行 -->
      <div class="flex flex-wrap gap-line" data-when>
        <!-- 一顆小籤：按了彈出挑選 -->
        <BaseButton
          v-for="chip in head.when"
          :key="chip.key"
          :data-key="chip.key"
          :icon="chip.icon"
          kind="outline"
          :name="chip.name"
          @press="emit('send', chip.on.press)"
        />
      </div>
      <!-- 備註：沒有框 -->
      <NoteField :note="{ ...head.note, bare: true }" @send="emit('send', $event)" />
      <!-- 用過的備註的建議：放不下時橫向捲動 -->
      <SuggestChips
        v-if="head.suggest?.length"
        :items="head.suggest"
        @send="emit('send', $event)"
      />
    </BaseCard>
  </div>
</template>
