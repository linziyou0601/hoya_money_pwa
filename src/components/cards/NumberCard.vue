<script setup lang="ts">
/** 數字卡：弱化的名稱、大的數字、等級的色點與說明、長條，算不出來時下面一行危急的顏色寫問題；有動作時最下面一顆撐滿的按鈕、整張不能按；放在資訊卡裡的只畫數字、說明與長條 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { NumberCardProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseDot from '@/components/base/label/BaseDot.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import BaseText from '@/components/base/label/BaseText.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一張 */
  card: NumberCardProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出這一張的事件 */
  send: [event: AppEvent]
}>()

/** 放在資訊卡裡的：數字、說明與長條直接排成一欄，靠左 */
const INLINE = 'grid-cols-[minmax(0,1fr)] justify-items-start gap-line'

/** 卡：一段的內距，由上到下靠左一欄 */
const CARD =
  'grid grid-cols-[minmax(0,1fr)] content-start justify-items-start gap-line p-section text-start'

/** 說明：色點與字一排，放不下時換行 */
const NOTE = 'flex min-h-key max-w-full flex-wrap items-center gap-x-item gap-y-line'

/** 數字與說明的字級：小的卡是標題字 */
const size = computed(() => (props.card.compact ? 'title' : 'large'))

/**
 * 按了這一張：沒有動作、有事件的卡送出它的事件。
 */
function press(): void {
  if (!props.card.act && props.card.on) emit('send', props.card.on.press)
}

/**
 * 按了最下面的動作：送出它的事件。
 */
function act(): void {
  if (props.card.act) emit('send', props.card.act.on.press)
}
</script>

<template>
  <div
    :class="['grid min-w-0', card.inline && INLINE]"
    :data-inline="card.inline ? '' : undefined"
    :data-key="card.key"
    data-ui="figure"
  >
    <!-- 卡：放在資訊卡裡的不包卡，名稱寫在資訊卡的標題列 -->
    <component
      :is="card.inline ? 'div' : BaseCard"
      :class="card.inline ? 'contents' : CARD"
      v-bind="card.inline ? {} : { press: !card.act, round: 'panel', selected: card.selected }"
      @press="press"
    >
      <!-- 名稱：有圖示時圖示與名稱一排 -->
      <template v-if="!card.inline">
        <BaseText
          v-if="card.icon"
          class="flex max-w-full items-center gap-line"
          data-head
          size="note"
          tone="dim"
        >
          <BaseIcon :name="card.icon" />
          <span class="min-w-0 truncate">{{ card.name }}</span>
        </BaseText>
        <BaseText v-else class="max-w-full" clip size="note" tone="dim">{{ card.name }}</BaseText>
      </template>
      <!-- 數字：沒有數字時是寫成字的值，都沒有時是一槓 -->
      <BaseAmount v-if="card.amount" v-bind="card.amount" :size="size" />
      <BaseText v-else class="max-w-full" :size="card.compact ? 'title' : 'figure'">{{
        card.value ?? '-'
      }}</BaseText>
      <!-- 說明：等級的色點與弱化的字 -->
      <span v-if="card.note || card.level" :class="NOTE" data-note>
        <BaseDot v-if="card.level" :level="card.level" />
        <BaseText class="whitespace-normal" size="note" tone="dim">{{ card.note ?? '' }}</BaseText>
      </span>
      <!-- 問題：危急的顏色 -->
      <BaseText v-if="card.problem" class="max-w-full" size="note" tone="critical">{{
        card.problem
      }}</BaseText>
      <!-- 長條：撐滿 -->
      <BaseMeter v-if="card.meter" class="w-full" :title="card.name" v-bind="card.meter" />
      <!-- 動作：最下面撐滿的一顆 -->
      <BaseButton
        v-if="card.act && !card.inline"
        class="justify-self-stretch"
        :kind="card.act.kind"
        :name="card.act.name"
        wide
        @press="act"
      />
    </component>
  </div>
</template>
