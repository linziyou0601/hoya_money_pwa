<script setup lang="ts">
/** 一樣東西的詳細：由上到下是它在島上的樣子與名稱、一個大的數字、幾列，間距和一塊裡的段相同。樣子修掉透明的邊、放大的成就卡的徽章那麼大，和名稱、說明置中在同一條中線；單獨放時左右留一個項目的內距給清單，放在一塊裡時用一塊的內距；每一列按了送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { DetailCardProps } from '@/types/widgets'

import BaseText from '@/components/base/label/BaseText.vue'
import BaseTotal from '@/components/base/label/BaseTotal.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import ListRow from '@/components/rows/ListRow.vue'
import SceneArt from '@/components/scene/SceneArt.vue'

/** 屬性 */
defineProps<{
  /** 這一樣 */
  card: DetailCardProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一列的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <div
    class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-section p-item [:is([data-ui=panel],[data-body])>&]:px-0"
    :data-key="card.key"
    data-ui="detail"
  >
    <!-- 樣子：縮圖在上，名稱與說明在下，整塊置中 -->
    <div class="flex min-w-0 flex-col items-center gap-section text-center" data-ui="art">
      <SceneArt :art="card.art" :name="card.name" size="var(--spacing-prize-large)" trim />
      <span class="grid min-w-0 justify-items-center gap-line">
        <BaseText clip size="title">{{ card.name }}</BaseText>
        <BaseText v-if="card.note" clip size="note" tone="dim">{{ card.note }}</BaseText>
      </span>
    </div>
    <!-- 大的數字 -->
    <BaseTotal v-if="card.total" :amount="card.total.amount" :name="card.total.name" />
    <!-- 幾列 -->
    <BaseList>
      <ListRow v-for="row in card.rows" :key="row.key" :row="row" @send="emit('send', $event)" />
    </BaseList>
  </div>
</template>
