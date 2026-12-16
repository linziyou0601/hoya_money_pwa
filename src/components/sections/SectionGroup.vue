<script setup lang="ts">
/** 一段：上面是收合列，按了送出收合的事件，展開時底下是清單、分開的清單、成就卡、資訊卡的格子、推導圖、設定的卡或表單的幾欄；淡的小標的那一段不能收合。第一次畫出來時不進場，之後展開的那一段由 0 長到自己的高 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { BoardSection, CardsSection, GroupSection, ListSection } from '@/types/sections'

import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseFold from '@/components/base/list/BaseFold.vue'
import BaseGroup from '@/components/base/list/BaseGroup.vue'
import BaseHeading from '@/components/base/list/BaseHeading.vue'
import BaseSettings from '@/components/base/list/BaseSettings.vue'
import PageContent from '@/components/blocks/PageContent.vue'
import PrizeCards from '@/components/cards/PrizeCards.vue'
import HowFlow from '@/components/flows/HowFlow.vue'
import SortableList from '@/components/rows/SortableList.vue'

import SectionBoard from './SectionBoard.vue'
import SectionCards from './SectionCards.vue'
import SectionList from './SectionList.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: GroupSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出收合與底下每一樣的事件 */
  send: [event: AppEvent]
}>()

/** 展開的那一段進場：由 0 長到自己的高並淡入，長的時候裁掉超出的 */
const ENTER = 'animate-grow-in overflow-clip'

/** 底下畫哪一種：表單的幾欄只在收合列展開時有，其餘照設定、成就卡、資訊卡、推導圖、分開的清單、能排的清單、清單的順序；收合的那一段沒有 */
const under = computed(() => {
  const { board, cards, fields, flow, heading, open, prizes, reorder, settings } = props.section
  if (!heading && !open) return undefined
  if (!heading && fields) return 'fields'
  if (settings) return 'settings'
  if (prizes) return 'prizes'
  if (board) return 'board'
  if (flow) return 'flow'
  if (cards) return 'cards'
  return reorder ? 'sortable' : 'list'
})

/** 底下的成就卡 */
const prizes = computed(() => props.section.prizes ?? [])

/** 底下的資訊卡排成的格子 */
const board = computed((): BoardSection => ({
  cards: props.section.board ?? [],
  key: `${props.section.key}.board`,
  ui: 'board',
}))

/** 底下的分開的清單 */
const cards = computed((): CardsSection => ({
  key: `${props.section.key}.cards`,
  rows: props.section.cards ?? [],
  ui: 'cards',
}))

/** 底下的列 */
const rows = computed(() => props.section.rows ?? [])

/** 底下的清單 */
const list = computed((): ListSection => ({
  key: `${props.section.key}.list`,
  rows: rows.value,
  ui: 'list',
}))

/**
 * 按了收合列：送出收合的事件。
 */
function fold(): void {
  if (props.section.on) emit('send', props.section.on.press)
}

/**
 * 轉送底下每一樣的事件。
 * @param event 事件
 */
function send(event: AppEvent): void {
  emit('send', event)
}
</script>

<template>
  <BaseGroup :data-key="section.key">
    <!-- 淡的小標，靠右的合計 -->
    <BaseHeading v-if="section.heading" :name="section.name" quiet>
      <BaseAmount v-if="section.total" v-bind="section.total" />
    </BaseHeading>
    <!-- 收合列，靠右的合計 -->
    <BaseFold
      v-else
      :count="section.count"
      :name="section.name"
      :open="section.open"
      @update:open="fold"
    >
      <template v-if="section.total" #total>
        <BaseAmount v-bind="section.total" />
      </template>
    </BaseFold>
    <!-- 底下的東西：小標的那一段一直在，收合列的那一段展開時才有 -->
    <Transition :enter-active-class="ENTER">
      <div v-if="under === 'fields'" data-fields>
        <PageContent :content="{ body: section.fields ?? [] }" @send="send" />
      </div>
      <BaseSettings v-else-if="under === 'settings'">
        <PageContent :content="{ body: section.settings ?? [] }" part="rows" @send="send" />
      </BaseSettings>
      <PrizeCards v-else-if="under === 'prizes'" :cards="prizes" @send="send" />
      <SectionBoard v-else-if="under === 'board'" :section="board" @send="send" />
      <HowFlow v-else-if="under === 'flow' && section.flow" :flow="section.flow" @send="send" />
      <SectionCards v-else-if="under === 'cards'" :section="cards" @send="send" />
      <SortableList
        v-else-if="under === 'sortable' && section.reorder"
        :reorder="section.reorder"
        :rows="rows"
        @send="send"
      />
      <SectionList v-else-if="under === 'list'" :section="list" @send="send" />
    </Transition>
  </BaseGroup>
</template>
