<script setup lang="ts">
/** 資源格：一排，一格最窄是按鈕的高的四倍半，放不下時換行。每一格是一張可以按的卡，左邊弱化的圖示，右邊由上到下是弱化的名稱、加粗的數字與一行變動，變動照增加與減少上色；滑過時提示，按了送出那一格的事件 */

import type { AppEvent } from '@/types/app'
import type { ResourceTileProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<{
  /** 每一格 */
  tiles: ResourceTileProps[]
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一格的事件 */
  send: [event: AppEvent]
}>()

/** 一格的卡：上下一個項目、左右一段的內距，左邊一欄圖示，右邊三行 */
const CARD =
  "grid grid-cols-[var(--spacing-icon)_minmax(0,1fr)] [grid-template-areas:'icon_name'_'icon_value'_'icon_delta'] items-center gap-x-item px-section py-item text-start"

/**
 * 按了一格：送出它的事件。
 * @param index 第幾格
 */
function press(index: number): void {
  const tile = props.tiles[index]
  if (tile) emit('send', tile.on.press)
}
</script>

<template>
  <div
    class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,calc(var(--spacing-control)*4.5)),1fr))] gap-line"
    data-ui="resources"
  >
    <div
      v-for="(tile, i) in tiles"
      :key="tile.key"
      class="grid min-w-0"
      :data-key="tile.key"
      :data-tip="tipOf(tile.tip)"
      data-ui="resource"
    >
      <BaseCard :class="CARD" press @press="press(i)">
        <BaseText class="mt-line flex self-start [grid-area:icon]" tone="dim">
          <BaseIcon :name="tile.icon" variant="fill" />
        </BaseText>
        <BaseText class="[grid-area:name]" clip size="note" tone="dim">{{ tile.name }}</BaseText>
        <BaseText class="whitespace-nowrap [grid-area:value]" strong>
          <BaseAmount v-bind="tile.amount" />
        </BaseText>
        <BaseText
          v-if="tile.delta"
          class="[grid-area:delta]"
          clip
          numeric
          size="note"
          :tone="tile.delta.dir ?? 'dim'"
          >{{ tile.delta.text }}</BaseText
        >
      </BaseCard>
    </div>
  </div>
</template>
