<script setup lang="ts">
/** 時間軸的一段：一條刻度線，每一件事是一艘船與名稱，只畫、沒有事件 */

import type { TimelineSection } from '@/types/sections'

import BaseTimeline from '@/components/base/chart/BaseTimeline.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: TimelineSection
}>()
</script>

<template>
  <BaseTimeline :data-key="section.key" v-bind="section.timeline" />
</template>
