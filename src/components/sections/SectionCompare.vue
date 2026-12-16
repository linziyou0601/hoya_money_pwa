<script setup lang="ts">
/** 對照的表的一段：欄名是字、不能排序，每一格是字，只畫、沒有事件 */

import type { CompareSection } from '@/types/sections'

import BaseTable from '@/components/base/table/BaseTable.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: CompareSection
}>()
</script>

<template>
  <BaseTable
    :data-key="section.key"
    fixed
    :head="section.head"
    :name="section.name"
    :rows="section.rows"
  />
</template>
