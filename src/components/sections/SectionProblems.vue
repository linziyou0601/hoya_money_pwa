<script setup lang="ts">
/** 整筆的問題的一段：紅色系淡底的卡，一句一行，只畫、沒有事件 */

import type { ProblemsSection } from '@/types/sections'

import ProblemBox from '@/components/fields/ProblemBox.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ProblemsSection
}>()
</script>

<template>
  <ProblemBox :data-key="section.key" :lines="section.lines" />
</template>
