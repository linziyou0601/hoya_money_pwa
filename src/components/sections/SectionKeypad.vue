<script setup lang="ts">
/** 算式與數字鍵盤的一段：上面是打了什麼與算出來的數字，下面是鍵盤；按了一個鍵送出那一個鍵的事件 */

import type { AppEvent } from '@/types/app'
import type { KeypadSection } from '@/types/sections'

import FormulaKeys from '@/components/formula/FormulaKeys.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: KeypadSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出按鍵、游標或參數的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <FormulaKeys :data-key="section.key" :pad="section.pad" @send="emit('send', $event)" />
</template>
