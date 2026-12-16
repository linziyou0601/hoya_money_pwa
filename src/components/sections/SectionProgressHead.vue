<script setup lang="ts">
/** 進展最上面那一張的一段：左邊是時代的字與長條，右邊是財務自由的進度環，只畫、沒有事件 */

import type { ProgressHeadSection } from '@/types/sections'

import ProgressHead from '@/components/cards/ProgressHead.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ProgressHeadSection
}>()
</script>

<template>
  <ProgressHead :data-key="section.key" :head="section.head" />
</template>
