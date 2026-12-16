<script setup lang="ts">
/** 提醒框的一段：等級、圖示、名稱與說明照這一段；只畫、沒有事件 */

import type { CalloutSection } from '@/types/sections'

import BaseCallout from '@/components/base/menu/BaseCallout.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: CalloutSection
}>()
</script>

<template>
  <BaseCallout
    :data-key="section.key"
    :icon="section.icon"
    :level="section.level"
    :name="section.name"
    :note="section.note"
  />
</template>
