<script setup lang="ts">
/** 輸入框的一段：名稱、框與一句說明或問題；打字時送出修改的事件，打的字由這裡補上，組字的時候不送、組完字送一次；打完才送的一格，打字當中只記在這裡，按 Enter 或離開這一格時送一次，按 Esc 收回打的字、回到原本的值 */

import { ref, watch } from 'vue'

import type { AppEvent } from '@/types/app'
import type { InputSection } from '@/types/sections'

import BaseInput from '@/components/base/control/BaseInput.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: InputSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出修改的事件 */
  send: [event: AppEvent]
}>()

/** 打完才送的一格裡打的字 */
const typing = ref(props.section.value)

/**
 * 打字：送出修改的事件，打的字由這裡補上；打完才送的一格只記下來。
 * @param value 打的字
 */
function type(value: string): void {
  if (props.section.commit) typing.value = value
  else emit('send', { ...props.section.on.change, value })
}

/**
 * 打完了：打完才送的一格送出一次修改的事件。
 */
function commit(): void {
  if (props.section.commit) emit('send', { ...props.section.on.change, value: typing.value })
}

/**
 * 按了 Esc：打完才送的一格收回打的字，回到原本的值；組字當中的 Esc 交給輸入法。
 * @param event 鍵盤的事件
 */
function cancel(event: KeyboardEvent): void {
  if (!event.isComposing) typing.value = props.section.value
}

// 外面換了值時，打完才送的一格照著換
watch(
  () => props.section.value,
  (value) => {
    typing.value = value
  },
)
</script>

<template>
  <BaseInput
    :data-key="section.key"
    :disabled="section.disabled"
    :hide-name="section.hideName"
    :hint="section.hint"
    :lines="section.lines"
    :name="section.name"
    :note="section.note"
    :number="section.number"
    :problem="section.problem"
    :value="section.commit ? typing : section.value"
    @change="commit"
    @keydown.esc="cancel"
    @update:value="type"
  />
</template>
