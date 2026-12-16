<script setup lang="ts">
/** 標籤的挑選：上面是選了的標籤與輸入，下面是用過的標籤，一顆一個、後面是用過幾次，排滿換行，最高四行、多時在裡面捲動。打字送出關鍵字，按 Enter 送出加上打的那一個，按一個選了的標籤送出少了它的每一個 */

import type { AppEvent } from '@/types/app'
import type { SuggestItem, TagPickerProps } from '@/types/widgets'

import BaseScroller from '@/components/base/container/BaseScroller.vue'
import BaseTagInput from '@/components/base/control/BaseTagInput.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import SuggestChips from '@/components/fields/SuggestChips.vue'

/** 屬性 */
const props = defineProps<{
  /** 標籤的挑選 */
  picker: TagPickerProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出關鍵字或選了之後的每一個標籤 */
  send: [event: AppEvent]
}>()

/**
 * 用過的標籤：後面的小字是用過幾次。
 * @returns 每一顆
 */
function suggestions(): SuggestItem[] {
  return props.picker.suggestions.map((item) => ({ ...item, tail: item.count }))
}

/**
 * 打字：送出關鍵字。
 * @param value 打的字
 */
function type(value: string): void {
  emit('send', { ...props.picker.on.query, value })
}

/**
 * 按 Enter：還沒選的標籤送出加上它的每一個。
 * @param tag 打的標籤
 */
function add(tag: string): void {
  const { on, tags } = props.picker
  if (!tags.includes(tag)) emit('send', { ...on.change, value: [...tags, tag] })
}

/**
 * 按了一個選了的標籤：送出少了它的每一個。
 * @param index 第幾個
 */
function remove(index: number): void {
  const { on, tags } = props.picker
  emit('send', { ...on.change, value: tags.filter((_, k) => k !== index) })
}
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item" data-ui="tag-picker">
    <!-- 選了的標籤與輸入 -->
    <BaseTagInput
      :hint="picker.hint"
      :name="$t('widgets.tags.name')"
      :query="picker.query"
      :tags="picker.tags"
      @add="add"
      @remove="remove"
      @update:query="type"
    />
    <!-- 用過的標籤：最高四行 -->
    <BaseScroller v-if="picker.suggestions.length" :name="$t('widgets.tags.used')" :rows="4">
      <!-- 一顆一個，排滿換行 -->
      <SuggestChips :items="suggestions()" wrap @send="emit('send', $event)" />
    </BaseScroller>
    <!-- 沒有用過的標籤 -->
    <BaseText v-else as="p" size="note" tone="dim">{{
      picker.query ? $t('widgets.tags.none') : $t('widgets.tags.empty')
    }}</BaseText>
  </div>
</template>
