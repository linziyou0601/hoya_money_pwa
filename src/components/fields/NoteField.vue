<script setup lang="ts">
/** 備註：最少 LINES 行、照內容長高的輸入框，名稱寫在提示裡。打字送出修改的事件，組字的時候不送、組完字送一次 */

import type { AppEvent } from '@/types/app'
import type { NoteFieldProps } from '@/types/widgets'

import BaseInput from '@/components/base/control/BaseInput.vue'

/** 屬性 */
const props = defineProps<{
  /** 備註 */
  note: NoteFieldProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出修改備註的事件 */
  send: [event: AppEvent]
}>()

/** 備註最少的行數 */
const LINES = 2

/**
 * 打字：送出修改的事件，打的字由這裡補上。
 * @param value 打的字
 */
function type(value: string): void {
  emit('send', { ...props.note.on.change, value })
}
</script>

<template>
  <BaseInput
    :bare="note.bare"
    hide-name
    :hint="note.hint"
    :lines="LINES"
    :name="note.name"
    :value="note.value"
    @update:value="type"
  />
</template>
