<script setup lang="ts">
/** 幾張數字卡：並排，一張最窄是按鈕的高的六倍，手機上一張一列，放不下時換行；每一張按了送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { NumberCardProps } from '@/types/widgets'

import NumberCard from './NumberCard.vue'

/** 屬性 */
defineProps<{
  /** 每一張 */
  cards: NumberCardProps[]
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一張的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <div
    class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,calc(var(--spacing-control)*6)),1fr))] gap-item"
    data-ui="figures"
  >
    <NumberCard
      v-for="(one, i) in cards"
      :key="one.key ?? i"
      :card="one"
      @send="emit('send', $event)"
    />
  </div>
</template>
