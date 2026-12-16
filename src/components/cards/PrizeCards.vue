<script setup lang="ts">
/** 幾張成就卡：排成一片，一張最窄是按鈕的高的三倍，每一列一樣多張；每一張按了送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { PrizeCardProps } from '@/types/widgets'

import PrizeCard from './PrizeCard.vue'

/** 屬性 */
defineProps<{
  /** 每一張 */
  cards: PrizeCardProps[]
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一張的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <div
    class="grid grid-cols-[repeat(auto-fill,minmax(calc(var(--spacing-control)*3),1fr))] gap-item"
    data-ui="prizes"
  >
    <PrizeCard v-for="one in cards" :key="one.key" :card="one" @send="emit('send', $event)" />
  </div>
</template>
