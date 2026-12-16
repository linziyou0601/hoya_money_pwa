<script setup lang="ts">
/** 成就卡：像互動的頭框，一張可以按的卡，由上到下置中是一格襯著 3D 的徽章的底窗、加粗的名稱、弱化的說明與長條；分級的在底窗右下角貼一塊 Lv 的牌，達成的底窗一圈黃色的框與柔光，還沒開啟的淡掉。放大的一張沒有卡與底窗，徽章大、名稱是標題字；按了送出卡的事件 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { PrizeCardProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import SceneThumb from '@/components/scene/SceneThumb.vue'

/** 屬性 */
const props = defineProps<{
  /** 這一張 */
  card: PrizeCardProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出這一張的事件 */
  send: [event: AppEvent]
}>()

/** 一般的卡：上下一段、左右一個項目的內距，由上到下置中一欄 */
const CARD =
  'relative grid grid-cols-[minmax(0,1fr)] content-start justify-items-center gap-line px-item py-section text-center'

/** 放大的一張：由上到下置中一欄 */
const LARGE = 'grid-cols-[minmax(0,1fr)] justify-items-center gap-line text-center'

/** 3D 的徽章：徽章、色系與名稱 */
const badge = computed(() => ({
  ...props.card.badge,
  hue: props.card.hue,
  name: props.card.name,
}))

/**
 * 按了這一張：送出它的事件。
 */
function press(): void {
  emit('send', props.card.on.press)
}
</script>

<template>
  <div
    :class="['grid min-w-0', card.large && LARGE]"
    :data-away="card.large && card.away ? '' : undefined"
    :data-key="card.key"
    :data-large="card.large ? '' : undefined"
    data-ui="prize"
  >
    <!-- 放大的一張：大的徽章、Lv 的牌、名稱、數字與長條，沒有卡的底 -->
    <template v-if="card.large">
      <span class="grid size-prize-large place-items-center" data-art>
        <SceneThumb :badge="badge" :name="card.name" size="var(--spacing-prize-large)" />
      </span>
      <BaseChip
        v-if="card.count !== undefined"
        data-level
        hue="yellow"
        :name="$t('widgets.prize.plate', { n: card.count })"
        plate
      />
      <BaseText size="title" :tone="card.away ? 'dim' : undefined">{{ card.name }}</BaseText>
      <BaseText numeric size="note" tone="dim">{{ card.note }}</BaseText>
      <BaseMeter v-if="card.meter" class="w-full" :title="card.name" v-bind="card.meter" />
    </template>
    <!-- 一般的卡：底窗、名稱、說明與長條 -->
    <BaseCard v-else :away="card.away" :class="CARD" press round="panel" @press="press">
      <span class="relative grid" data-frame>
        <BaseCard class="grid size-prize place-items-center" :done="card.done" well>
          <SceneThumb :badge="badge" :name="card.name" size="var(--spacing-prize)" />
        </BaseCard>
        <BaseChip
          v-if="card.count !== undefined"
          class="absolute right-0 bottom-0"
          data-level
          hue="yellow"
          :name="$t('widgets.prize.plate', { n: card.count })"
          plate
        />
      </span>
      <BaseText class="max-w-full" clip size="note" strong>{{ card.name }}</BaseText>
      <BaseText class="max-w-full" clip numeric size="micro" tone="dim">{{ card.note }}</BaseText>
      <BaseMeter v-if="card.meter" class="w-full" :title="card.name" v-bind="card.meter" />
    </BaseCard>
  </div>
</template>
