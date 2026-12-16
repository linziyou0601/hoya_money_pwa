<script setup lang="ts">
/** 總數：一塊裡最重要的那一個數字，上面弱化的名稱、大的數字、下面弱化的說明。預設整塊置中，靠左的貼齊左緣，可以按的是一顆透明的按鈕，按了發出 press */

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { TotalProps } from '@/types/parts'

import BaseAmount from './BaseAmount.vue'
import BaseText from './BaseText.vue'

/** 屬性 */
const props = defineProps<TotalProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了 */
  press: []
}>()

/** 可以按的：透明的按鈕、字的顏色、按鈕的圓角、游標與畫在外面的焦點框 */
const PRESS =
  'm-0 pressable appearance-none rounded-control border-0 bg-transparent p-0 text-text [font:inherit]'

/** 語系 */
const { t } = useI18n()

/** 大的數字的屬性 */
const figure = computed(() => props.amount && { ...props.amount, size: 'large' as const })

/** 說明的每一行 */
const notes = computed(() => [props.note ?? []].flat())

/** 排法：置中的名稱與數字之間一行，靠左的是細縫 */
const classes = computed(() => [
  'grid min-w-0',
  props.start
    ? 'justify-items-start gap-hair text-start'
    : 'justify-items-center gap-line text-center',
  props.press && PRESS,
])
</script>

<template>
  <component
    :is="press ? 'button' : 'div'"
    :class="classes"
    :data-start="start ? '' : undefined"
    data-ui="total"
    :type="press ? 'button' : undefined"
    @click="press && emit('press')"
  >
    <!-- 名稱 -->
    <BaseText size="note" tone="dim">{{ name }}</BaseText>
    <!-- 大的數字，沒有數字時是 body 的 slot 或寫成字的值 -->
    <BaseAmount v-if="figure" v-bind="figure" />
    <slot v-else-if="$slots.body" name="body" />
    <BaseText v-else clip size="figure">{{ value ?? t('parts.empty') }}</BaseText>
    <!-- 說明，一行一句 -->
    <BaseText v-for="(line, i) in notes" :key="i" size="note" tone="dim">{{ line }}</BaseText>
  </component>
</template>
