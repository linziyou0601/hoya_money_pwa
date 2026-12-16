<script setup lang="ts">
/** 一句話的一段：寫成「名稱：值」的是一欄，名稱在上、值在下；其餘是一句弱化的說明 */

import { computed } from 'vue'

import type { SaySection } from '@/types/sections'

import BaseField from '@/components/base/control/BaseField.vue'
import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: SaySection
}>()

/** 名稱與值之間的符號 */
const COLON = '：'

/** 符號的位置：在最前面或沒有時整句是說明 */
const at = computed(() => props.section.text.indexOf(COLON))
</script>

<template>
  <!-- 名稱與值：名稱寫在欄上 -->
  <BaseField v-if="at > 0" :data-key="section.key" :name="section.text.slice(0, at)">
    <BaseText as="p">{{ section.text.slice(at + 1) }}</BaseText>
  </BaseField>
  <!-- 一句弱化的說明 -->
  <BaseText v-else as="p" :data-key="section.key" size="note" tone="dim">{{
    section.text
  }}</BaseText>
</template>
