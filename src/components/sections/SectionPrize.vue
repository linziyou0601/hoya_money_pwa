<script setup lang="ts">
/** 一張成就卡的一段：襯著 3D 的徽章的卡；按了卡送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { PrizeSection } from '@/types/sections'

import PrizeCard from '@/components/cards/PrizeCard.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: PrizeSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出卡的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <PrizeCard :card="section.card" :data-key="section.key" @send="emit('send', $event)" />
</template>
