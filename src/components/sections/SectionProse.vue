<script setup lang="ts">
/** 文章的一段：一段一般的字；只畫、沒有事件 */

import type { ProseSection } from '@/types/sections'

import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: ProseSection
}>()
</script>

<template>
  <BaseText as="p" :data-key="section.key" data-prose>{{ section.text }}</BaseText>
</template>
