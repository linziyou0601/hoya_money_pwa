<script setup lang="ts">
/** 清單的列：元件的純函式算出的一列畫成零件的列。第一行靠右是數字或字，最後一行靠右是標籤或字，有問題時最下面一行寫問題；按了送出屬性裡的事件，沒有事件的列不能按 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { ListRowProps } from '@/types/widgets'

import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一列 */
  row: ListRowProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出這一列的事件 */
  send: [event: AppEvent]
}>()

/** 右邊的每一顆動作 */
const acts = computed(() => (props.row.act === undefined ? [] : [props.row.act].flat()))

/** 數字下面的標籤：名稱、色系與提示 */
const chips = computed(() => (props.row.chips?.length ? props.row.chips : undefined))

/**
 * 按了右邊的一顆動作：送出它的事件。
 * @param index 第幾顆
 */
function act(index: number): void {
  const one = acts.value[index]
  if (one) emit('send', one.on.press)
}

/**
 * 按了這一列：有事件的列送出它的事件。
 */
function press(): void {
  if (props.row.on) emit('send', props.row.on.press)
}

/**
 * 按了收合的箭頭：送出收合或展開的事件。
 */
function twist(): void {
  if (props.row.twist) emit('send', props.row.twist.on.press)
}
</script>

<template>
  <BaseRow
    :act="row.act"
    :away="row.away"
    :badge="row.badge"
    :data-key="row.key"
    :data-parent="row.parent === undefined ? undefined : (row.parent ?? '')"
    :depth="row.depth"
    :drag="row.drag"
    :ghost="row.ghost"
    :hue="row.hue"
    :icon="row.icon"
    :level="row.level"
    :meter="row.meter"
    :name="row.name"
    :note="row.note"
    :problem="row.problem"
    :selected="row.selected"
    :still="!row.on"
    :tail="row.amount ? undefined : row.value"
    :tail-chips="chips"
    :tail-note="chips ? undefined : row.minor"
    :twist="row.twist && { open: row.twist.open }"
    @act="act"
    @press="press"
    @update:twist="twist"
  >
    <template v-if="row.amount" #tail>
      <BaseAmount v-bind="row.amount" />
    </template>
  </BaseRow>
</template>
