<script setup lang="ts">
/** 期間的挑選：一排建議的籤，預設的期間與自訂，放不下時橫向捲動；自訂時多一排起與訖的按鈕，按了開月曆；最下面一句弱化的字寫出起訖。按了送出那一個的事件 */

import { useI18n } from 'vue-i18n'

import type { AppEvent } from '@/types/app'
import type { ChoiceOption, SpanCustom, SpanPickerProps } from '@/types/widgets'

import BaseText from '@/components/base/label/BaseText.vue'
import ChoiceSwitch from '@/components/fields/ChoiceSwitch.vue'
import SuggestChips from '@/components/fields/SuggestChips.vue'

/** 屬性 */
defineProps<{
  /** 期間的挑選 */
  picker: SpanPickerProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出那一段期間或開月曆的事件 */
  send: [event: AppEvent]
}>()

/** 語系 */
const { t } = useI18n()

/**
 * 起與訖的按鈕：名稱與日子。
 * @param custom 自訂的起訖
 * @returns 起與訖的選項
 */
function ends(custom: SpanCustom): ChoiceOption[] {
  return [custom.since, custom.until].map((end) => ({
    name: t('widgets.span.end', { name: end.name, value: end.value }),
    on: end.on,
  }))
}
</script>

<template>
  <div data-ui="span-picker">
    <!-- 預設的期間與自訂 -->
    <SuggestChips :items="picker.options" @send="emit('send', $event)" />
    <!-- 自訂的起訖：按了開月曆 -->
    <ChoiceSwitch
      v-if="picker.custom"
      :columns="2"
      equal
      :options="ends(picker.custom)"
      @send="emit('send', $event)"
    />
    <!-- 寫出起訖 -->
    <BaseText as="p" size="note" tone="dim">{{ picker.text }}</BaseText>
  </div>
</template>
