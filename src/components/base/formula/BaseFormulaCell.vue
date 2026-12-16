<script setup lang="ts">
/** 算式的一格：一個參數的一格，凹下去的表面實心的底，至少是框裡的高與寬。內容放在預設的 slot，空的時候用最淡的字寫這一格要填什麼，游標所在的那一格一圈強調色。可以按的是框裡的小按鈕，按了發出 press */

import { computed } from 'vue'

import type { FormulaCellProps } from '@/types/parts'

import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
const props = defineProps<FormulaCellProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了這一格 */
  press: []
}>()

/** 每一格都有的樣子：表面實心的底、按鍵的圓角，高是按鈕的高減一行、寬是按鈕的高減兩行，左右一行的內距，內容放不下時換行 */
const BASE =
  'm-0 box-border inline-flex min-h-[calc(var(--spacing-control)-var(--spacing-line))] min-w-[calc(var(--spacing-control)-var(--spacing-line)*2)] appearance-none flex-wrap items-center gap-line rounded-key border-0 bg-surface-solid px-line py-0'

/** 每一個 class：可以按的與游標所在的各加一組 */
const classes = computed(() => [
  BASE,
  props.press && 'pressable',
  props.active && 'shadow-[inset_0_0_0_var(--ring)_var(--color-accent)]',
])
</script>

<template>
  <component
    :is="press ? 'button' : 'span'"
    :class="classes"
    :data-active="active ? '' : undefined"
    :data-inner="press ? '' : undefined"
    data-ui="slot"
    :type="press ? 'button' : undefined"
    @click="press && emit('press')"
  >
    <!-- 內容 -->
    <slot />
    <!-- 空的時候寫要填什麼 -->
    <BaseText v-if="hint" size="note" tone="faint">{{ hint }}</BaseText>
  </component>
</template>
