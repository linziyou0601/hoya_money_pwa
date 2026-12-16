<script setup lang="ts">
/** 翻頁的一排：三欄和標題列同一種排法，左右對稱，左邊一直有往前、右邊一直有往後的透明按鈕，走到頭的那一邊停用；中間是寫第幾頁的弱化的字，下面是這一頁的步驟點，走到的那幾個是強調色。按了往前發出 prev，按了往後發出 next */

import type { PagerProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
withDefaults(defineProps<PagerProps>(), { step: 0, steps: 0 })

/** 事件 */
const emit = defineEmits<{
  /** 按了往前 */
  prev: []
  /** 按了往後 */
  next: []
}>()

/** 三欄：兩邊至少一顆按鈕寬、平分剩下的寬，中間的字在正中間 */
const BASE = 'bar-columns'

/** 一個步驟點：圓點，走到的是強調色，還沒走到的是框線的顏色 */
const DOT = 'inline-block size-dot flex-none rounded-pill'
</script>

<template>
  <nav :class="BASE" data-ui="pager">
    <!-- 往前：靠左 -->
    <span class="flex justify-start">
      <BaseButton
        :disabled="prevOff"
        icon="ph:caret-left"
        kind="ghost"
        :name="prev"
        @press="emit('prev')"
      />
    </span>
    <!-- 第幾頁與下面的步驟點 -->
    <span class="grid min-w-0 justify-items-center gap-line">
      <BaseText numeric size="note" tone="dim">{{ at }}</BaseText>
      <span v-if="steps" aria-hidden="true" class="flex items-center gap-line" data-steps>
        <i
          v-for="n in steps"
          :key="n"
          :class="[DOT, n <= step ? 'bg-accent' : 'bg-line']"
          :data-done="n <= step ? '' : undefined"
        />
      </span>
    </span>
    <!-- 往後：靠右 -->
    <span class="flex justify-end">
      <BaseButton
        :disabled="nextOff"
        icon="ph:caret-right"
        kind="ghost"
        :name="next"
        @press="emit('next')"
      />
    </span>
  </nav>
</template>
