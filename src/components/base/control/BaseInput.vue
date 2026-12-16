<script setup lang="ts">
/** 輸入框：一個要填寫的值。由上到下是名稱、框、一句最弱的說明或危急的顏色的問題。提示寫在框裡，數字靠右、等寬，多行的最少是給的行數、照內容長高到 MOST 行、再多的在框裡捲，沒有框的字和放它的那一塊的字對齊。值是 v-model:value，離開或按 Enter 時發出 change */

import { computed, onMounted, useTemplateRef, watch } from 'vue'

import type { InputProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = withDefaults(defineProps<Omit<InputProps, 'value'>>(), { hint: '' })

/** 事件 */
const emit = defineEmits<{
  /** 填好了：離開或按 Enter */
  change: [value: string]
}>()

/** 填寫的值 */
const value = defineModel<string>('value', { default: '' })

/** 多行的框最多長到幾行 */
const MOST = 10

/** 每一個框都有的樣子：撐滿、本文字，提示是最淡的字，焦點框畫在外面，停用時淡掉 */
const BOX =
  'm-0 box-border w-full min-w-0 appearance-none rounded-control text-body text-text placeholder:text-faint focus-visible:focus-ring disabled:opacity-(--opacity-away)'

/** 所在的地方：設定的卡裡上下一個項目、左右一段的內距，和上一列之間一條框線 */
const PLACES =
  '[[data-ui=settings]>&]:px-section [[data-ui=settings]>&]:py-item [[data-ui=settings]>*+&]:border-t [[data-ui=settings]>*+&]:border-t-line'

/** 框 */
const field = useTemplateRef<HTMLInputElement | HTMLTextAreaElement>('field')

/** 框的樣子：一般的是按鈕與輸入框的高、細框、按鈕的底，滑過換底，多行的上下留一個項目的內距；沒有框的沒有底、框線與內距。多行的高照內容、右下角沒有拉高的把手，數字靠右、等寬 */
const box = computed(() => [
  BOX,
  props.bare
    ? 'min-h-0 border-0 bg-transparent p-0'
    : [
        'min-h-control border border-line bg-fill px-section hover:bg-fill-hover',
        props.lines ? 'py-item' : 'py-0',
      ],
  props.lines && 'resize-none',
  props.number && 'text-end tabular-nums',
])

/**
 * 多行的框照內容長高：先放回給的行數量內容的高，最高到 MOST 行，一行的高照字的行高；框的高含內距與框線，還沒有畫出來時量不到、不動。
 */
function fit(): void {
  const el = field.value
  if (!(el instanceof HTMLTextAreaElement) || !props.lines) return
  el.style.height = 'auto'
  if (!el.scrollHeight) return
  const line = Number.parseFloat(getComputedStyle(el).lineHeight) || el.clientHeight / props.lines
  const edge = el.offsetHeight - el.clientHeight
  const most = el.clientHeight + (MOST - props.lines) * line
  el.style.height = `${Math.min(el.scrollHeight, most) + edge}px`
}

// 畫出來時把游標移回開頭：寫進框裡的值會把游標移到結尾，很長的值得到焦點時捲到最後面，移回開頭之後和寫在網頁裡的框一樣由開頭顯示；多行的框照內容長高，值換了之後再量一次
onMounted(() => {
  field.value?.setSelectionRange(0, 0)
  fit()
})
watch(value, fit, { flush: 'post' })
</script>

<template>
  <label
    :class="['grid gap-line text-body', PLACES]"
    :data-bare="bare ? '' : undefined"
    data-ui="input"
  >
    <!-- 名稱 -->
    <span v-if="!hideName">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
    <!-- 框：多行的照行數 -->
    <textarea
      v-if="lines"
      ref="field"
      v-model="value"
      :aria-invalid="problem ? 'true' : undefined"
      :aria-label="hideName ? name : undefined"
      :class="box"
      :disabled="disabled"
      :placeholder="hint"
      :rows="lines"
      @change="emit('change', value)"
    />
    <input
      v-else
      ref="field"
      v-model="value"
      :aria-invalid="problem ? 'true' : undefined"
      :aria-label="hideName ? name : undefined"
      :class="box"
      :disabled="disabled"
      :inputmode="number ? 'decimal' : undefined"
      :placeholder="hint"
      type="text"
      @change="emit('change', value)"
    />
    <!-- 問題或說明：問題取代說明 -->
    <p v-if="problem" class="m-0 text-critical">
      <BaseFractions>{{ problem }}</BaseFractions>
    </p>
    <small v-else-if="note" class="text-micro text-faint">
      <BaseFractions>{{ note }}</BaseFractions>
    </small>
  </label>
</template>
