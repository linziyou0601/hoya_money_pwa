<script setup lang="ts">
/** 月份的回放：島嶼一個月一個月重畫的控制。左邊是播放或暫停的按鈕與現在看的月份，右邊一排每一個月一格，一年的第一格前面寫年份。正在看的那一格是選取的底，這個月的字是強調色，一排放不下時在自己裡面橫向捲動。按了播放或暫停發出 play，按了一格發出 pick */

import { useTemplateRef } from 'vue'

import type { MonthsProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { useFade } from '@/composables/useFade'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
defineProps<MonthsProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了播放或暫停 */
  play: []
  /** 按了一格：那一個月的鍵 */
  pick: [key: string]
}>()

/** 一列的樣子：中線對齊，每一格的位置由這一列量起，選取的那一格捲到看得到的地方 */
const BASE = 'relative flex min-w-0 items-center gap-item'

/** 一排：佔剩下的寬，放不下時橫向捲動、捲軸不畫 */
const STRIP =
  'flex min-w-0 flex-[1_1_0] items-center gap-line overflow-x-auto [scrollbar-width:none]'

/** 年份：最小的弱化的字，左邊一條框線隔開前一年，一排的第一個不畫框線、左邊不留內距 */
const YEAR =
  'flex-none border-l-(length:--stroke-hair) border-solid border-line px-line text-micro text-dim tabular-nums first:border-l-0 first:ps-0'

/** 一格：按鈕與輸入框的高的正方形、按鈕的圓角、加粗的註記字、數字等寬，焦點框畫在裡面 */
const MONTH =
  'm-0 size-control flex-none cursor-pointer appearance-none rounded-control border-0 p-0 text-note-strong tabular-nums focus-visible:focus-ring-inset'

// 放不下時橫向捲動：第一次量得到寬時正在看的那一格捲進看得到的範圍
useFade(useTemplateRef<HTMLElement>('strip'))
</script>

<template>
  <div :aria-label="name" :class="BASE" data-ui="months" role="group">
    <!-- 播放或暫停與現在看的月份 -->
    <div class="flex min-w-0 flex-none items-center gap-line" data-head>
      <BaseButton
        :icon="playing ? 'ph:pause' : 'ph:play'"
        icon-only
        :name="playing ? $t('parts.pause') : $t('parts.play')"
        @press="emit('play')"
      />
      <b class="min-w-0 truncate text-body-strong tabular-nums">
        <BaseFractions>{{ label }}</BaseFractions>
      </b>
    </div>
    <!-- 每一個月一格 -->
    <div ref="strip" :class="STRIP" data-strip>
      <template v-for="month in months" :key="month.key">
        <small v-if="month.year" :class="YEAR" data-year>
          <BaseFractions>{{ month.year }}</BaseFractions>
        </small>
        <button
          :aria-current="month.current ? 'date' : undefined"
          :aria-pressed="month.selected ? 'true' : 'false'"
          :class="[
            MONTH,
            month.selected ? 'bg-picked' : 'bg-fill hover:bg-fill-hover active:bg-fill-press',
            month.current ? 'text-accent' : 'text-text',
          ]"
          :data-key="month.key"
          :data-tip="tipOf([month.full ?? month.name])"
          type="button"
          @click="emit('pick', month.key)"
        >
          <BaseFractions>{{ month.name }}</BaseFractions>
        </button>
      </template>
    </div>
  </div>
</template>
