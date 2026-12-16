<script setup lang="ts">
/** 任務追蹤：一塊捲動的面板，標題是圖示與名稱，下面是到期的、任務、燈號與釘選各一段，都沒有時一句空的狀態；按了送出每一段的事件 */

import type { AppEvent } from '@/types/app'
import type { TrackerProps } from '@/types/page'

import BasePanel from '@/components/base/container/BasePanel.vue'

import PageContent from './PageContent.vue'

/** 屬性 */
defineProps<{
  /** 這一塊 */
  tracker: TrackerProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出入帳、打開進展的詳細與收合一段的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BasePanel :data-key="tracker.key" :icon="tracker.icon" :name="tracker.name" scroll>
    <PageContent :content="tracker" @send="emit('send', $event)" />
  </BasePanel>
</template>
