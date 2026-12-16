<script setup lang="ts">
/** 選單：按了更多這種按鈕時出現的一排動作，一項一列，每一項是圖示、名稱與靠右的鍵帽，名稱太長時省略。危險的動作的字是危急的顏色，項目之間可以有分隔線，目前的那一項是選取的列的底。選了一項發出 pick */

import type { MenuItem, MenuProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseKey from '@/components/base/label/BaseKey.vue'

/** 屬性 */
defineProps<MenuProps>()

/** 事件 */
const emit = defineEmits<{
  /** 選了一項：在項目裡的第幾個，分隔線也算 */
  pick: [index: number]
}>()

/** 每一張選單都有的樣子：面板的材質、按鈕的圓角，最寬是提示最寬的寬、最窄是它的四分之三，彈出的選單收起時不畫 */
const BASE =
  'box-border grid min-w-[calc(var(--container-tip)*0.75)] max-w-tip rounded-control border border-line bg-surface p-line shadow-panel [backdrop-filter:var(--blur-panel)] [&[popover]:not(:popover-open)]:hidden'

/** 所在的地方：彈出的一層裡由那一層當它的框，選單不帶框、底、模糊與陰影，滿寬，每一項的圖示和那一層的名稱對齊 */
const PLACES =
  '[[data-ui=pop]_[data-body]>&]:-mx-item [[data-ui=pop]_[data-body]>&]:max-w-none [[data-ui=pop]_[data-body]>&]:border-0 [[data-ui=pop]_[data-body]>&]:bg-transparent [[data-ui=pop]_[data-body]>&]:p-0 [[data-ui=pop]_[data-body]>&]:shadow-none [[data-ui=pop]_[data-body]>&]:[backdrop-filter:none]'

/** 每一項都有的樣子：按鈕與輸入框的高，圖示一欄、名稱、鍵帽，滑過與按下換底，焦點框畫在裡面，停用時淡掉 */
const ITEM =
  'm-0 box-border grid min-h-control cursor-pointer appearance-none grid-cols-[var(--spacing-icon)_minmax(0,1fr)_auto] items-center gap-item rounded-key border-0 px-item py-0 text-start text-body hover:bg-fill-hover focus-visible:focus-ring-inset active:bg-fill-press disabled:cursor-default disabled:opacity-(--opacity-away)'

/**
 * 一項的 class：危險的字是危急的顏色，目前的那一項是選取的列的底。
 * @param item 一項
 * @returns 每一個 class
 */
function itemClass(item: MenuItem): string[] {
  return [
    ITEM,
    item.kind === 'danger' ? 'text-critical' : 'text-text',
    item.current ? 'bg-picked' : 'bg-transparent',
  ]
}
</script>

<template>
  <div :aria-label="name" :class="[BASE, PLACES]" data-ui="menu" role="menu">
    <template v-for="(item, i) in items" :key="i">
      <!-- 分隔線 -->
      <hr v-if="item === '-'" class="my-line border-line" />
      <!-- 一項：圖示、名稱、鍵帽，沒有圖示的留一個圖示的寬 -->
      <button
        v-else
        :aria-current="item.current ? 'page' : undefined"
        :class="itemClass(item)"
        :data-kind="item.kind"
        :disabled="item.disabled"
        role="menuitem"
        type="button"
        @click="emit('pick', i)"
      >
        <BaseIcon
          v-if="item.icon"
          :class="item.kind === 'danger' ? 'text-critical' : 'text-dim'"
          :name="item.icon"
        />
        <i v-else />
        <span class="truncate">
          <BaseFractions>{{ item.name }}</BaseFractions>
        </span>
        <BaseKey v-if="item.shortcut">{{ item.shortcut }}</BaseKey>
      </button>
    </template>
  </div>
</template>
