<script setup lang="ts">
/** 算式：每一段排成一列，放不下時換行；只有游標時後面寫弱化的提示 */

import type { CursorEvent } from '@/types/app'
import type { FormulaPart } from '@/types/widgets'

import BaseText from '@/components/base/label/BaseText.vue'
import { isBlank } from '@/utils/widgets/formula'

import FormulaBits from './FormulaBits.vue'

/** 屬性 */
const props = defineProps<{
  /** 每一段 */
  parts: FormulaPart[]
  /** 按了一格送出的游標的事件，位置由畫的地方補上；沒有時不能點 */
  pick?: CursorEvent
  /** 只有游標時的提示 */
  hint?: string
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出游標的事件 */
  send: [event: CursorEvent]
}>()

/**
 * 寫提示：有提示、而且只有游標或什麼都沒有。
 * @returns 寫提示
 */
function hinted(): boolean {
  return Boolean(props.hint) && isBlank(props.parts)
}
</script>

<template>
  <span class="inline-flex min-w-0 flex-wrap items-center gap-line" data-ui="formula">
    <!-- 每一段 -->
    <FormulaBits :parts="parts" :pick="pick" @send="emit('send', $event)" />
    <!-- 只有游標時的提示 -->
    <BaseText v-if="hinted()" size="note" tone="faint">{{ hint }}</BaseText>
  </span>
</template>
