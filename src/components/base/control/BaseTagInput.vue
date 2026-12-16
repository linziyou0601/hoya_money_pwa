<script setup lang="ts">
/** 標籤的輸入：一筆交易的標籤，一個框，和輸入框同一種框線與底、一樣高。每一個標籤是框裡的一顆小按鈕，按了發出 remove。後面的輸入打字之後按 Enter 發出 add，打的字是 v-model:query。標籤多的時候換行，太長的省略 */

import { computed } from 'vue'

import type { TagInputProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
withDefaults(defineProps<Omit<TagInputProps, 'query'>>(), { hint: '' })

/** 事件 */
const emit = defineEmits<{
  /** 按了一個標籤：第幾個 */
  remove: [index: number]
  /** 打完字按 Enter：打的標籤，前面的 # 不算 */
  add: [tag: string]
}>()

/** 打的字 */
const query = defineModel<string>('query', { default: '' })

/** 框的樣子：和輸入框一樣高、細框、按鈕的底，裡面的標籤與輸入放不下時換行，裡面的輸入得到鍵盤的焦點時整個框畫焦點框 */
const BASE =
  'box-border flex min-h-control w-full flex-wrap items-center gap-line rounded-control border border-line bg-fill p-[calc(var(--spacing-line)-1px)] has-[>input:focus-visible]:focus-ring'

/** 一個標籤：框裡的小按鈕的高、鍵帽的圓角、選取的列的底、加粗的註記字，後面是移除的叉，焦點框畫在外面 */
const TAG =
  'm-0 box-border inline-flex max-w-full min-h-inner min-w-inner pressable appearance-none items-center gap-line rounded-key border-0 bg-picked py-0 ps-item pe-line text-note-strong whitespace-nowrap text-text'

/** 打字的地方：接在標籤後面、佔剩下的寬，最窄三顆按鈕寬，沒有自己的框 */
const INPUT =
  'm-0 box-border min-h-inner min-w-[calc(3*var(--spacing-control))] flex-[1_1_calc(3*var(--spacing-control))] appearance-none border-0 bg-transparent px-item py-0 text-body text-text outline-none placeholder:text-faint'

/** 打的標籤：前後的空白與前面的 # 都不算 */
const word = computed(() => query.value.trim().replace(/^#/, ''))
</script>

<template>
  <div :aria-label="name" :class="BASE" data-ui="tag-input" role="group">
    <!-- 每一個標籤：按了移除 -->
    <button
      v-for="(tag, i) in tags"
      :key="tag"
      :aria-label="$t('parts.removeTag', { name: tag })"
      :class="TAG"
      data-inner
      data-tag
      type="button"
      @click="emit('remove', i)"
    >
      <span class="min-w-0 truncate">
        <BaseFractions>#{{ tag }}</BaseFractions>
      </span>
      <BaseIcon class="text-dim" name="ph:x" size="small" />
    </button>
    <!-- 打字的地方：按 Enter 新增 -->
    <input
      v-model="query"
      :aria-label="name"
      :class="INPUT"
      data-inner
      :placeholder="hint"
      type="text"
      @keydown.enter="!$event.isComposing && word && emit('add', word)"
    />
  </div>
</template>
