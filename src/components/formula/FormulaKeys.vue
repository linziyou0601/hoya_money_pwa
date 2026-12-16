<script setup lang="ts">
/** 算式與數字鍵盤：上面一張卡是像計算機的兩行，上一行是打了什麼，下一行靠右是算出來的數字與單位、問題或試算的一句；打範本的算式時鍵盤上面多一排參數的籤；按一個鍵送出那一個鍵，開著的時候電腦鍵盤也可以打 */

import { onBeforeUnmount, onMounted } from 'vue'

import type { AppEvent } from '@/types/app'
import type { FormulaPart, PadProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseKeypad from '@/components/base/formula/BaseKeypad.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import SuggestChips from '@/components/fields/SuggestChips.vue'

import FormulaView from './FormulaView.vue'

/** 屬性 */
const props = defineProps<{
  /** 鍵盤 */
  pad: PadProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出按鍵、游標或參數的事件 */
  send: [event: AppEvent]
}>()

/** 電腦鍵盤的鍵照打的：數字、加減乘除、括號與小數點，照打出來的字 */
const DIRECT = /^[0-9.+\-*/()]$/

/** 電腦鍵盤的鍵換成數字鍵盤的鍵：Backspace 退一個字，Delete 清掉，Enter 是等於，x 也是乘 */
const TYPED: Record<string, string> = {
  Backspace: 'back',
  Delete: 'clear',
  Enter: '=',
  '=': '=',
  x: '*',
  X: '*',
}

/** 還沒打的時候：只有游標 */
const CARET: FormulaPart[] = [{ k: 'caret' }]

/** 上面一張卡：上下內距是一行的間距，左右是一段的內距 */
const TYPING = 'grid grid-cols-[minmax(0,1fr)] gap-line px-section py-line'

/** 下一行靠右 */
const END = 'max-w-full justify-self-end'

/**
 * 按了一個鍵：送出那一個鍵。
 * @param key 鍵
 */
function press(key: string): void {
  emit('send', { ...props.pad.on.key, key })
}

/**
 * 按了算式的空白處：游標移到最後面。
 */
function toEnd(): void {
  if (props.pad.on.cursor) emit('send', { ...props.pad.on.cursor, at: Number.POSITIVE_INFINITY })
}

/**
 * 電腦鍵盤打了一個鍵：有修飾鍵或焦點在別的輸入框裡時不接，數字鍵盤沒有的鍵不接。
 * @param event 鍵盤的事件
 */
function typed(event: KeyboardEvent): void {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable]'))
    return
  const key = DIRECT.test(event.key) ? event.key : TYPED[event.key]
  if (!key) return
  event.preventDefault()
  press(key)
}

// 開著的時候聽電腦鍵盤，離開畫面時不再聽
onMounted(() => window.addEventListener('keydown', typed))
onBeforeUnmount(() => window.removeEventListener('keydown', typed))
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item" data-ui="typing-pad">
    <!-- 上面一張卡：打了什麼與算出來的 -->
    <BaseCard :class="TYPING" data-typing>
      <!-- 打了什麼：靠左，放不下時換行；按空白處游標移到最後面 -->
      <FormulaView
        class="max-w-full justify-self-start"
        :hint="$t('widgets.pad.hint')"
        :parts="pad.view.length ? pad.view : CARET"
        :pick="pad.on.cursor"
        @click="toEnd"
        @send="emit('send', $event)"
      />
      <!-- 算不出來的問題 -->
      <BaseText v-if="pad.problem" :class="END" clip size="title" tone="critical">{{
        pad.problem
      }}</BaseText>
      <!-- 算出來的數字與單位：太長時由前面省略 -->
      <span
        v-else-if="pad.value !== undefined"
        :class="[END, 'flex min-w-0 items-baseline gap-line']"
        data-line
      >
        <BaseText class="[direction:rtl]" clip numeric size="figure"
          ><bdo dir="ltr"
            ><BaseFractions>{{ pad.value }}</BaseFractions></bdo
          ></BaseText
        >
        <BaseText v-if="pad.unit" class="flex-none" size="note" tone="dim">{{ pad.unit }}</BaseText>
      </span>
      <!-- 試算的一句 -->
      <BaseText v-else-if="pad.trial" :class="END" size="note" tone="dim">{{ pad.trial }}</BaseText>
    </BaseCard>
    <!-- 參數的籤 -->
    <SuggestChips v-if="pad.vars?.length" :items="pad.vars" @send="emit('send', $event)" />
    <!-- 數字鍵盤 -->
    <BaseKeypad :extra="pad.extra" @press="press" />
  </div>
</template>
