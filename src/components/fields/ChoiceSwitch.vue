<script setup lang="ts">
/** 一組選項：可以選幾個的是寫出名稱的勾選框；排成格子的是格子的切換鈕；個數少、名稱短的是連著的切換鈕；其餘與一律下拉的是下拉的選單。按了一個選項送出它的事件 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { ChoiceOption, ChoicesOptions } from '@/types/widgets'

import BaseCheckbox from '@/components/base/control/BaseCheckbox.vue'
import BaseChecks from '@/components/base/control/BaseChecks.vue'
import BaseSwitches from '@/components/base/control/BaseSwitches.vue'
import BaseSelect from '@/components/base/menu/BaseSelect.vue'

/** 屬性 */
const props = defineProps<
  {
    /** 每一個選項 */
    options: ChoiceOption[]
  } & ChoicesOptions
>()

/** 事件 */
const emit = defineEmits<{
  /** 送出選項的事件 */
  send: [event: AppEvent]
}>()

/** 排成一排的選項的個數上限 */
const ROW_COUNT = 3

/** 排成一排的選項的名稱合起來的字數上限 */
const ROW_CHARS = 12

/** 個數少、名稱短：排得進一排 */
const short = computed(
  () =>
    props.options.length <= ROW_COUNT &&
    props.options.reduce((sum, option) => sum + [...option.name].length, 0) <= ROW_CHARS,
)

/** 畫成下拉的選單 */
const dropped = computed(() => props.drop || (!props.columns && !short.value))

/** 選單的項目 */
const items = computed(() =>
  props.options.map(({ icon, name, selected }) => ({ current: selected, icon, name })),
)

/** 選單上寫的現在的值 */
const current = computed(() => props.options.find((option) => option.selected)?.name ?? '')

/**
 * 按了一個選項：有事件的送出它的事件。
 * @param index 第幾個
 */
function press(index: number): void {
  const event = props.options[index]?.on?.press
  if (event) emit('send', event)
}
</script>

<template>
  <!-- 可以選幾個：一個選項一顆寫出名稱的勾選框 -->
  <BaseChecks v-if="multi" :column="!short">
    <BaseCheckbox
      v-for="(option, i) in options"
      :key="option.key ?? option.name"
      :checked="Boolean(option.selected)"
      label
      :name="option.name"
      @click="press(i)"
    />
  </BaseChecks>
  <!-- 下拉的選單 -->
  <BaseSelect
    v-else-if="dropped"
    :items="items"
    :name="name ?? ''"
    :value="current"
    @pick="press"
  />
  <!-- 切換鈕：排成格子的分開，其餘連著、等寬 -->
  <BaseSwitches
    v-else
    :apart="Boolean(columns)"
    :columns="columns"
    :equal="columns ? equal : true"
    :options="options"
    @pick="press"
  />
</template>
