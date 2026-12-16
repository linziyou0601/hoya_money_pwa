<script setup lang="ts">
/** 設定的列排成一張卡：打開挑選的列、選項、加減、滑桿與有預覽的選項各是卡裡的一列，其餘照段的畫法；列和列之間一條框線 */

import type { AppEvent } from '@/types/app'
import type { CardSection } from '@/types/sections'

import BaseSettings from '@/components/base/list/BaseSettings.vue'
import PageContent from '@/components/blocks/PageContent.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: CardSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出每一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseSettings :data-key="section.key">
    <PageContent :content="{ body: section.rows }" part="rows" @send="emit('send', $event)" />
  </BaseSettings>
</template>
